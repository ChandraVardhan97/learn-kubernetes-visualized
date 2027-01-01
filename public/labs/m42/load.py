"""Send the shared workload to the model server and measure what the guests feel."""
import argparse
import concurrent.futures
import json
import pathlib
import random
import sys
import time
import urllib.error
import urllib.request
import uuid

SERVER = "http://127.0.0.1:8000"
MODEL = "HuggingFaceTB/SmolLM2-360M-Instruct"
SENTENCE = "The Mango Tree serves fresh soup, warm bread and cold mango juice every day. "

# The shared workload: question, sentences of menu text before it, tokens of the answer.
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


def ask(order, planned=None):
    """Send one order. The clock starts when the guest wanted to ask, not when we got around to it."""
    question, sentences, answer_tokens = order
    prompt = f"Order {uuid.uuid4().hex[:8]}. " + SENTENCE * sentences + question
    body = json.dumps({
        "model": MODEL, "messages": [{"role": "user", "content": prompt}],
        "max_tokens": answer_tokens, "ignore_eos": True, "temperature": 0,
        "stream": True, "stream_options": {"include_usage": True},
    }).encode()
    request = urllib.request.Request(SERVER + "/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
    sent = time.perf_counter()
    began = planned or sent
    first = last = usage = None
    longest = 0
    try:
        with urllib.request.urlopen(request, timeout=600) as response:
            for line in response:
                line = line.decode().strip()
                if not line.startswith("data: ") or line == "data: [DONE]":
                    continue
                event = json.loads(line[6:])
                if event.get("error"):
                    sys.exit(f"The server stopped this answer: {event['error']}")
                usage = event.get("usage") or usage
                if event["choices"] and event["choices"][0]["delta"].get("content"):
                    now = time.perf_counter()
                    longest = max(longest, now - (last or now))
                    first, last = first or now, now
    except urllib.error.HTTPError as error:
        sys.exit(f"The server said {error.code}: {error.read().decode()}")
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")
    tokens = usage["completion_tokens"]
    return {"ttft": first - began, "ttft_sent": first - sent, "tpot": (last - first) / max(tokens - 1, 1),
            "e2e": last - began, "longest": longest, "tokens": tokens, "prompt": usage["prompt_tokens"], "ended": last}


def percentile(values, share):
    values = sorted(values)
    return values[max(0, -(-len(values) * share // 100) - 1)]


def closed(guests, rounds):
    """Every guest waits for the answer and then asks again at once."""
    began = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(guests) as pool:
        results = list(pool.map(ask, WORKLOAD * rounds))
    return results, time.perf_counter() - began


def open_loop(rate, count):
    """Guests come when they want. The gaps are random, but the same in every run."""
    dice = random.Random(7)
    began = time.perf_counter()
    due = began
    waiting = []
    with concurrent.futures.ThreadPoolExecutor(count) as pool:
        for number in range(count):
            time.sleep(max(0, due - time.perf_counter()))
            waiting.append(pool.submit(ask, WORKLOAD[number % len(WORKLOAD)], due))
            due += dice.expovariate(rate)
        results = [each.result() for each in waiting]
    return results, max(r["ended"] for r in results) - began


def summary(results, seconds, limits=(0, 0)):
    good = [r for r in results if r["ttft"] <= limits[0] and r["tpot"] <= limits[1]]
    return {
        "requests": len(results), "seconds": seconds,
        "ttft50": percentile([r["ttft"] for r in results], 50), "ttft95": percentile([r["ttft"] for r in results], 95),
        "tpot50": percentile([r["tpot"] for r in results], 50), "tpot95": percentile([r["tpot"] for r in results], 95),
        "e2e95": percentile([r["e2e"] for r in results], 95), "pause": max(r["longest"] for r in results),
        "rate": len(results) / seconds, "tokens": sum(r["tokens"] for r in results) / seconds,
        "good": len(good) / len(results), "goodput": len(good) / seconds,
    }


def warm_up():
    closed(4, 1)


def lie(options):
    """Three tests of the same server. Each of them says something else."""
    result = ask(("Say hello to a guest in one sentence.", 0, 16))
    print(f"One short question, an empty server:    first token after {result['ttft']:.2f} s")
    results, seconds = closed(8, 2)
    values = [r["ttft"] for r in results]
    print(f"8 guests who wait for their answers:    average {sum(values) / len(values):.2f} s, p95 {percentile(values, 95):.2f} s")
    results, _ = open_loop(3 * len(results) / seconds, 64)
    values = [r["ttft"] for r in results]
    print(f"64 guests who come when they want:      average {sum(values) / len(values):.2f} s, p95 {percentile(values, 95):.2f} s")


def sweep(options):
    """Find the highest load at which the promise holds."""
    warm_up()
    alone, _ = closed(1, 1)
    limits = (options.ttft or 2 * percentile([r["ttft"] for r in alone], 95), options.tpot or 2 * percentile([r["tpot"] for r in alone], 50))
    print(f"The promise: first token within {limits[0]:.2f} s, and at most {limits[1]:.3f} s per token.")
    results, seconds = closed(8, 2)
    base = len(results) / seconds
    print(f"8 guests who never pause get {base:.2f} answers per second. We call this 100%.\n")
    print(" load   requests/s   first token p50 / p95   per token p50   all tokens/s   promise kept   good requests/s")
    for load in options.loads:
        s = summary(*open_loop(base * load / 100, options.count), limits)
        print(f"{load:4d}%   {base * load / 100:10.2f}   {s['ttft50']:8.2f} / {s['ttft95']:6.2f} s   {s['tpot50']:11.3f} s"
              f"   {s['tokens']:12.0f}   {s['good']:12.0%}   {s['goodput']:15.2f}", flush=True)


FIELDS = [("ttft50", "First token, p50", "s"), ("ttft95", "First token, p95", "s"), ("tpot50", "Time per token, p50", "s"),
          ("tpot95", "Time per token, p95", "s"), ("pause", "Longest pause", "s"), ("e2e95", "Complete answer, p95", "s"),
          ("tokens", "All tokens per second", "")]


def run(options):
    """Run the shared workload three times and keep the middle result under a name."""
    warm_up()
    runs = sorted((summary(*closed(options.guests, options.rounds)) for _ in range(3)), key=lambda s: s["tokens"])
    middle = runs[1]
    middle["spread"] = runs[2]["tokens"] / runs[0]["tokens"] - 1
    folder = pathlib.Path("results")
    folder.mkdir(exist_ok=True)
    (folder / f"{options.name}.json").write_text(json.dumps(middle, indent=2))
    for key, label, unit in FIELDS:
        print(f"{label:24}{middle[key]:8.3f} {unit}")
    print(f"Three runs, and the fastest was {middle['spread']:.0%} faster than the slowest. Saved as {options.name}.")


def compare(options):
    """Put two saved results next to each other."""
    try:
        before, after = (json.loads(pathlib.Path("results", f"{name}.json").read_text()) for name in (options.before, options.after))
    except FileNotFoundError as error:
        sys.exit(f"There is no saved result {error.filename}. Measure it first with: python3 load.py run NAME")
    print(f"{'':24}{options.before:>12} {options.after:>11}   change")
    for key, label, unit in FIELDS:
        print(f"{label:24}{before[key]:12.3f}{after[key]:12.3f}   {after[key] / max(before[key], 1e-9) - 1:+.0%}")
    noise = max(before["spread"], after["spread"])
    print(f"Runs of the same server differed by up to {noise:.0%} here. A smaller change means nothing.")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ttft", type=float, help="promise for the first token, in seconds")
    parser.add_argument("--tpot", type=float, help="promise for each further token, in seconds")
    commands = parser.add_subparsers(dest="what", required=True)
    commands.add_parser("lie").set_defaults(call=lie)
    command = commands.add_parser("sweep")
    command.add_argument("--loads", type=int, nargs="+", default=[50, 100, 200, 300])
    command.add_argument("--count", type=int, default=32, help="requests for each load")
    command.set_defaults(call=sweep)
    command = commands.add_parser("run")
    command.add_argument("name")
    command.add_argument("--guests", type=int, default=4)
    command.add_argument("--rounds", type=int, default=2)
    command.set_defaults(call=run)
    command = commands.add_parser("compare")
    command.add_argument("before")
    command.add_argument("after")
    command.set_defaults(call=compare)
    options = parser.parse_args()
    options.call(options)


if __name__ == "__main__":
    main()
