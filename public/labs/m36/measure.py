"""Measure what a guest feels: the wait, the writing speed and the total time."""
import argparse
import concurrent.futures
import json
import statistics
import sys
import time
import urllib.error
import urllib.request
import uuid

SERVER = "http://127.0.0.1:8000"
MODEL = "HuggingFaceTB/SmolLM2-360M-Instruct"
SENTENCE = "The Mango Tree serves fresh soup, warm bread and cold mango juice every day. "

# The shared workload. The later labs of this course measure with the same eight orders.
WORKLOAD = [
    ("Say hello to a guest in one sentence.", 0, 16),
    ("What goes well with lentil soup?", 0, 48),
    ("Describe a mango to somebody who has never seen one.", 0, 64),
    ("Give me three reasons to eat slowly.", 0, 64),
    ("How do I cook rice for four people?", 10, 64),
    ("Write a short poem about a busy kitchen.", 10, 96),
    ("What does this restaurant serve? Answer in one sentence.", 40, 32),
    ("Summarize the text above in two sentences.", 80, 48),
]


def post(path, order):
    body = json.dumps({"model": MODEL, **order}).encode()
    request = urllib.request.Request(SERVER + path, data=body, headers={"Content-Type": "application/json"})
    try:
        return urllib.request.urlopen(request, timeout=600)
    except urllib.error.HTTPError as error:
        sys.exit(f"The server said {error.code}: {error.read().decode()}")
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")


def text(question, sentences, fresh=True):
    """Build a prompt. A new word at the start makes sure that the server cannot reuse old work."""
    start = f"Order {uuid.uuid4().hex[:8]}. " if fresh else ""
    return start + SENTENCE * sentences + question


def ask(prompt, answer_tokens):
    """Send one streaming request, and note the time of the first and of the last token."""
    began = time.perf_counter()
    first = last = None
    chunks = 0
    longest = 0
    with post("/v1/chat/completions", {
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": answer_tokens, "ignore_eos": True, "temperature": 0,
        "stream": True, "stream_options": {"include_usage": True},
    }) as response:
        for line in response:
            line = line.decode().strip()
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            event = json.loads(line[6:])
            if event.get("error"):
                sys.exit(f"The server stopped this answer: {event['error']}")
            if event.get("usage"):
                usage = event["usage"]
            if event["choices"] and event["choices"][0]["delta"].get("content"):
                now = time.perf_counter()
                if first is None:
                    first = now
                else:
                    longest = max(longest, now - last)
                last = now
                chunks += 1
    tokens = usage["completion_tokens"]
    details = usage.get("prompt_tokens_details") or {}
    return {
        "prompt": usage["prompt_tokens"], "reused": details.get("cached_tokens") or 0,
        "tokens": tokens, "chunks": chunks, "ttft": first - began, "total": last - began,
        "tpot": (last - first) / max(tokens - 1, 1), "longest": longest,
    }


def one(options):
    """Take one request apart."""
    result = ask(text("Tell me about your restaurant.", 0), 60)
    print(f"Prompt                  {result['prompt']} tokens")
    print(f"Answer                  {result['tokens']} tokens in {result['chunks']} pieces")
    print(f"Time to first token     {result['ttft']:.3f} s")
    print(f"Time per output token   {result['tpot']:.3f} s, so {1 / result['tpot']:.0f} tokens per second")
    print(f"Total                   {result['total']:.2f} s")
    print(f"By the formula          {result['ttft']:.3f} + {result['tokens'] - 1} x {result['tpot']:.3f} "
          f"= {result['ttft'] + (result['tokens'] - 1) * result['tpot']:.2f} s")


def prompts(options):
    """Longer and longer prompts. Which of the two times grows?"""
    print("prompt tokens   first token   per token")
    for sentences in (1, 25, 50, 100):
        runs = [ask(text("What do they serve?", sentences), 16) for _ in range(3)]
        print(f"{runs[0]['prompt']:13d}   {statistics.median(r['ttft'] for r in runs):9.2f} s"
              f"   {statistics.median(r['tpot'] for r in runs):7.3f} s")


def reuse(options):
    """Send a long prompt again, unchanged and with small changes. How much old work can be used?"""
    prompt = text("What do they serve?", 100)
    print("prompt                      tokens   reused   first token")
    for name, version in (
        ("New", prompt),
        ("The same again", prompt),
        ("Another question at the end", prompt.replace("What do they serve?", "Is the bread warm?")),
        ("Another word at the start", "Table 7. " + prompt),
    ):
        result = ask(version, 16)
        print(f"{name:27} {result['prompt']:6d}   {result['reused']:6d}   {result['ttft']:9.2f} s")


def nocache(options):
    """Write the same answer twice: with the KV cache, and by reading everything again for each token."""
    with post("/tokenize", {"messages": [{"role": "user", "content": text("Tell me about your kitchen.", 25)}]}) as reply:
        start = json.load(reply)["tokens"]

    def write(tokens, count):
        # A new salt for every request means that the server finds no old notes.
        order = {"prompt": tokens, "max_tokens": count, "temperature": 0, "ignore_eos": True,
                 "return_token_ids": True, "cache_salt": uuid.uuid4().hex}
        with post("/v1/completions", order) as reply:
            return json.load(reply)["choices"][0]["token_ids"]

    began = time.perf_counter()
    write(start, options.tokens)
    with_cache = time.perf_counter() - began
    print(f"With the KV cache:     {with_cache:6.1f} s for {options.tokens} tokens")
    print("Without it, this takes longer ...", flush=True)
    began = time.perf_counter()
    again = []
    for _ in range(options.tokens):
        again += write(start + again, 1)
    without = time.perf_counter() - began
    print(f"Without the KV cache:  {without:6.1f} s for {options.tokens} tokens, {without / with_cache:.0f} times as long")


def disturb(options):
    """One guest is reading an answer. Then somebody else sends a long prompt."""
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        quiet = ask(text("Tell me about your restaurant.", 0), 60)
        writing = pool.submit(ask, text("Tell me about your restaurant.", 0), 60)
        time.sleep(1)
        long = pool.submit(ask, text("What do they serve?", 100), 2).result()
        disturbed = writing.result()
    print(f"Alone:                          longest pause between two tokens {quiet['longest']:.2f} s")
    print(f"With a prompt of {long['prompt']} tokens:   longest pause between two tokens {disturbed['longest']:.2f} s")


def percentile(values, share):
    values = sorted(values)
    return values[min(len(values) - 1, max(0, -(-len(values) * share // 100) - 1))]


def guests(options):
    """Run the shared workload with 1, 2, 4 and 8 guests at the same time."""
    print("guests   first token p50 / p95   per token p50 / p95   total p95   all tokens/s")
    for count in options.guests:
        orders = [(text(question, sentences), tokens) for question, sentences, tokens in WORKLOAD * options.rounds]
        began = time.perf_counter()
        with concurrent.futures.ThreadPoolExecutor(count) as pool:
            results = list(pool.map(lambda order: ask(*order), orders))
        seconds = time.perf_counter() - began
        first = [r["ttft"] for r in results]
        each = [r["tpot"] for r in results]
        print(f"{count:6d}   {percentile(first, 50):8.2f} / {percentile(first, 95):5.2f} s"
              f"      {percentile(each, 50):.3f} / {percentile(each, 95):.3f} s"
              f"   {percentile([r['total'] for r in results], 95):7.1f} s"
              f"   {sum(r['tokens'] for r in results) / seconds:12.0f}", flush=True)


sys.stdout.reconfigure(encoding="utf-8")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("what", choices=["one", "prompts", "reuse", "disturb", "nocache", "guests"])
parser.add_argument("--tokens", type=int, default=24, help="tokens to write in the nocache test")
parser.add_argument("--guests", type=int, nargs="+", default=[1, 2, 4, 8])
parser.add_argument("--rounds", type=int, default=2, help="how often each of the eight orders is sent")
options = parser.parse_args()
{"one": one, "prompts": prompts, "reuse": reuse, "disturb": disturb, "nocache": nocache, "guests": guests}[options.what](options)
