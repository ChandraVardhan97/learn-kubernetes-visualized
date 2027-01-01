"""A tiny inference engine. It works, and it is terribly slow. Make it fast in three parts."""
import collections
import hashlib

import torch

from model import Notes

BLOCK = 16  # tokens in one block of the prefix cache


class Request:
    def __init__(self, tokens, max_tokens, end=None, on_token=None):
        self.tokens = list(tokens)       # the prompt, and later also the answer
        self.prompt = len(self.tokens)
        self.max_tokens = max_tokens
        self.end = end                   # the token that ends an answer, or None to ignore it
        self.on_token = on_token         # who wants to hear about each new token
        self.notes = None                # the KV cache of this request
        self.reused = 0                  # tokens that the prefix cache has saved
        self.reason = None               # why the answer ended: stop or length

    @property
    def answer(self):
        return self.tokens[self.prompt:]


def fingerprints(tokens):
    """One fingerprint for each full block. Each one contains the one before it."""
    before, result = b"", []
    for start in range(0, len(tokens) - BLOCK + 1, BLOCK):
        before = hashlib.sha256(before + repr(tokens[start:start + BLOCK]).encode()).digest()
        result.append(before)
    return result


class Engine:
    def __init__(self, model, places=8, budget=256, blocks=256):
        self.model, self.places, self.budget, self.blocks = model, places, budget, blocks
        self.waiting, self.running = collections.deque(), []
        self.book = collections.OrderedDict()   # fingerprint -> the notes of one block, oldest first
        self.steps = self.read = 0              # for the statistics

    def add(self, request):
        self.waiting.append(request)

    # Part 1 ----------------------------------------------------------------
    def new_tokens(self, request):
        """Which tokens must the model work on, so that it can choose the next one?"""
        # YOUR TURN: This forgets all notes before each step and reads the complete text again.
        # Keep the notes, and return only the tokens that are not in them yet.
        # len(request.notes) says how many tokens the model has already read.
        request.notes = Notes(self.model.layers)
        return request.tokens

    # Part 2 ----------------------------------------------------------------
    def plan(self):
        """Decide who works in the next step. Returns a list of (request, tokens)."""
        # YOUR TURN: This works for one guest until the answer is complete. All others wait.
        # 1. Take guests from self.waiting until self.places are filled.
        # 2. Give one step at most self.budget tokens. Who writes needs only one, so begin with the short pieces.
        #    A long prompt gets what is left, and goes on in the next step.
        if self.waiting and not self.running:
            request = self.waiting.popleft()
            request.notes = self.look_up(request)
            self.running.append(request)
        return [(request, self.new_tokens(request)) for request in self.running]

    # Part 3 ----------------------------------------------------------------
    def remember(self, request):
        """The request is finished. Keep its notes, block by block."""
        # YOUR TURN: Go through fingerprints(...) of the text that is in the notes.
        # Put the notes of each block into self.book, with request.notes.piece(begin, end).
        # If there are more than self.blocks, throw away the oldest: self.book.popitem(last=False)

    def look_up(self, request):
        """Begin with the notes that are already known. The last token must always be read."""
        # YOUR TURN: Go through the fingerprints of the prompt without its last token.
        # Collect the pieces from self.book, and stop at the first one that is missing.
        # Write the number of saved tokens into request.reused, and return Notes.join(pieces, layers).
        return Notes(self.model.layers)

    # The loop. Nothing is missing here. --------------------------------------
    def step(self):
        """Plan, calculate, update. Returns False if there is nothing to do."""
        work = self.plan()
        if not work:
            return False
        scores = self.model.step([(tokens, request.notes) for request, tokens in work])
        self.steps += 1
        self.read += sum(len(tokens) for _, tokens in work)
        for (request, _), row in zip(work, scores):
            if len(request.notes) < len(request.tokens):
                continue   # The prompt is not read completely yet, so there is no next token.
            token = int(torch.argmax(row))
            request.tokens.append(token)
            if token == request.end:
                request.reason = "stop"
            elif len(request.answer) >= request.max_tokens:
                request.reason = "length"
            if request.on_token:
                request.on_token(request, token)
            if request.reason:
                self.running.remove(request)
                self.remember(request)
                request.notes = None
        return True
