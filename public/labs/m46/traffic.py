"""Send guests through the gateway, and measure how long they wait for the first word."""
import collections
import http.client
import json
import random
import statistics
import sys
import threading
import time

SECONDS = 20
WORDS = "soup bread mango rice lentil spoon table guest kitchen menu salt lemon plate oven basil".split()
# Each crowd: guests per second, how many different long texts there are, and how many guests want the first of them.
CROWDS = {
    "new": {"rate": 5, "texts": None, "favourite": 0, "say": "every guest brings a text that nobody has seen"},
    "repeat": {"rate": 5, "texts": 8, "favourite": 0, "say": "the guests share 8 long texts"},
    "rush": {"rate": 12, "texts": 8, "favourite": 0.9, "say": "9 of 10 guests want the same text"},
}


def words(seed, count):
    source = random.Random(seed)
    return " ".join(source.choice(WORDS) for _ in range(count))


def ask(prompt, tokens=40):
    connection = http.client.HTTPConnection("127.0.0.1", 8081, timeout=60)
    began = time.perf_counter()
    connection.request("POST", "/v1/completions", json.dumps({
        "model": "practice-model", "prompt": prompt, "max_tokens": tokens, "ignore_eos": True,
        "stream": True, "stream_options": {"include_usage": True},
    }), {"Content-Type": "application/json"})
    reply = connection.getresponse()
    if reply.status != 200:
        raise OSError(f"The gateway said {reply.status}: {reply.read()[:200]!r}")
    first, usage = None, {}
    for line in reply:
        if line.startswith(b"data: {"):
            event = json.loads(line[6:])
            if event.get("choices") and first is None:
                first = time.perf_counter() - began
            usage = event.get("usage") or usage
    return {
        "server": reply.getheader("x-inference-pod"), "first": first, "total": time.perf_counter() - began,
        "read": usage["prompt_tokens"], "known": (usage.get("prompt_tokens_details") or {}).get("cached_tokens") or 0,
    }


def ready():
    for _ in range(60):
        try:
            ask("hello", 1)
            return
        except (OSError, http.client.HTTPException, KeyError):
            time.sleep(1)
    sys.exit("The gateway does not answer.")


def crowd(name):
    """The same guests in the same order at the same moments, whatever the plan is."""
    plan = CROWDS[name]
    source = random.Random(46)
    run = time.time()  # New words for each run, so that no server remembers the run before.
    moment, guests = 0.0, []
    while True:
        moment += source.expovariate(plan["rate"])
        if moment > SECONDS:
            break
        number = len(guests)
        if plan["texts"]:
            number = 0 if source.random() < plan["favourite"] else source.randrange(plan["texts"])
        guests.append((moment, words(f"{run} {number}", 1400) + " " + words(f"{run} question {len(guests)}", 20)))
    results, failures, threads = [], [], []

    def visit(prompt):
        try:
            results.append(ask(prompt))
        except (OSError, http.client.HTTPException, KeyError) as error:
            failures.append(error)

    began = time.perf_counter()
    for moment, prompt in guests:
        time.sleep(max(0, began + moment - time.perf_counter()))
        threads.append(threading.Thread(target=visit, args=(prompt,)))
        threads[-1].start()
    for thread in threads:
        thread.join()
    if failures:
        sys.exit(f"{len(failures)} of {len(guests)} requests failed: {failures[0]}")
    waits = sorted(result["first"] for result in results)
    half, slowest = statistics.median(waits), waits[int(len(waits) * 0.95)]
    known = sum(r["known"] for r in results) / sum(r["read"] for r in results)
    shares = collections.Counter(r["server"] for r in results)
    print(f"Crowd {name}: {plan['say']}")
    print(f"  {len(results)} guests in {SECONDS} s")
    print(f"  wait for the first word    half of them below {half:.2f} s, 95% below {slowest:.2f} s")
    print(f"  text that was known        {known:.0%}")
    print("  guests for each server     " + "  ".join(str(shares[f"kv-server-{n}"]) for n in range(1, 5)))
    return half, slowest


def exam():
    """One plan has to be good for all three crowds."""
    passed = True
    for name, half_limit, slow_limit in (("new", 1.5, 4), ("repeat", 0.3, 1.5), ("rush", 0.3, 1.5)):
        half, slowest = crowd(name)
        kept = half < half_limit and slowest < slow_limit
        print(f"  promise: {half_limit} s and {slow_limit} s   " + ("kept" if kept else "BROKEN"))
        passed = passed and kept
    print("This plan is good for every crowd." if passed else "This plan breaks a promise.")
    sys.exit(0 if passed else 1)


if __name__ == "__main__":
    wanted = sys.argv[1:]
    if wanted == ["ready"]:
        ready()
    elif wanted == ["exam"]:
        exam()
    elif wanted and all(name in CROWDS for name in wanted):
        for name in wanted:
            crowd(name)
    else:
        sys.exit("Use: python3 traffic.py new | repeat | rush | exam")
