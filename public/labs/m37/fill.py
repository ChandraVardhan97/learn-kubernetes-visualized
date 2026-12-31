"""Let several guests write long answers at the same time, until the memory for the notes is full."""
import concurrent.futures
import json
import sys
import time
import urllib.error
import urllib.request

SERVER = "http://127.0.0.1:8000"
MODEL = "HuggingFaceTB/SmolLM2-360M-Instruct"


def metric(name):
    """Read one number from the page that the server offers for monitoring."""
    with urllib.request.urlopen(SERVER + "/metrics", timeout=30) as reply:
        lines = reply.read().decode().splitlines()
    return sum(float(line.rsplit(" ", 1)[1]) for line in lines if line.startswith(name + "{"))


def guest(number, answer_tokens):
    """Read a stream, and remember the longest pause between two pieces of text."""
    body = json.dumps({
        "model": MODEL, "messages": [{"role": "user", "content": f"Guest {number}: tell me a long story."}],
        "max_tokens": answer_tokens, "ignore_eos": True, "temperature": 0,
        "stream": True, "stream_options": {"include_usage": True},
    }).encode()
    request = urllib.request.Request(SERVER + "/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
    began = time.perf_counter()
    last = None
    pause = 0
    with urllib.request.urlopen(request, timeout=900) as response:
        for line in response:
            line = line.decode().strip()
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            event = json.loads(line[6:])
            if event.get("error"):
                sys.exit(f"The server stopped this answer: {event['error']}")
            if event.get("usage"):
                tokens = event["usage"]["total_tokens"]
            if event["choices"] and event["choices"][0]["delta"].get("content"):
                now = time.perf_counter()
                if last is not None:
                    pause = max(pause, now - last)
                last = now
    return number, tokens, pause, last - began


try:
    guests = int(sys.argv[1])
except (IndexError, ValueError):
    sys.exit("Say how many guests should come, for example: python3 fill.py 2")
try:
    before = metric("vllm:num_preemptions_total")
    with concurrent.futures.ThreadPoolExecutor(guests + 1) as pool:
        answers = [pool.submit(guest, number + 1, 400) for number in range(guests)]
        fullest = 0
        while not all(answer.done() for answer in answers):
            fullest = max(fullest, metric("vllm:kv_cache_usage_perc"))
            time.sleep(0.3)
    print("guest   tokens   longest pause   done after")
    for answer in answers:
        number, tokens, pause, total = answer.result()
        print(f"{number:5d}   {tokens:6d}   {pause:11.2f} s   {total:8.1f} s")
    print(f"The memory for notes was {fullest:.0%} full at the peak. "
          f"Guests pushed out: {metric('vllm:num_preemptions_total') - before:.0f}")
except urllib.error.HTTPError as error:
    sys.exit(f"The server said {error.code}: {error.read().decode()}")
except OSError as error:
    sys.exit(f"No answer from the server: {error}. Did you run start.sh?")
