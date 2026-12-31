"""A tiny inference engine. This is our version, with all three parts filled in."""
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
        # The notes hold everything that the model has read. Only the rest is new.
        return request.tokens[len(request.notes):]

    # Part 2 ----------------------------------------------------------------
    def plan(self):
        """Decide who works in the next step. Returns a list of (request, tokens)."""
        # Fill all free places, whoever is still busy.
        while self.waiting and len(self.running) < self.places:
            request = self.waiting.popleft()
            request.notes = self.look_up(request)
            self.running.append(request)
        # Short pieces first: who writes needs one token. Readers share the rest of the budget.
        budget, work = self.budget, []
        for request in sorted(self.running, key=lambda request: len(self.new_tokens(request))):
            tokens = self.new_tokens(request)[:budget]
            if tokens:
                work.append((request, tokens))
                budget -= len(tokens)
        return work

    # Part 3 ----------------------------------------------------------------
    def remember(self, request):
        """The request is finished. Keep its notes, block by block."""
        for number, fingerprint in enumerate(fingerprints(request.tokens[:len(request.notes)])):
            if fingerprint not in self.book:
                self.book[fingerprint] = request.notes.piece(number * BLOCK, (number + 1) * BLOCK)
            self.book.move_to_end(fingerprint)
        # Too many blocks? Then the ones that nobody has used for the longest time go.
        while len(self.book) > self.blocks:
            self.book.popitem(last=False)

    def look_up(self, request):
        """Begin with the notes that are already known. The last token must always be read."""
        pieces = []
        for fingerprint in fingerprints(request.tokens[:-1]):
            if fingerprint not in self.book:
                break
            self.book.move_to_end(fingerprint)
            pieces.append(self.book[fingerprint])
        request.reused = len(pieces) * BLOCK
        return Notes.join(pieces, self.model.layers)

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
