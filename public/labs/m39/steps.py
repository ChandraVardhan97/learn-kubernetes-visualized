"""How long is one step of the engine, if 1, 2, 4, 8 or 16 guests are writing in it?"""
import concurrent.futures
import json
import statistics
import sys
import time
import urllib.error
import urllib.request

import pressure

TOKENS = 40


def guest(number):
    body = json.dumps({
        "model": pressure.MODEL, "messages": [{"role": "user", "content": f"Guest {number}: tell me a story."}],
        "max_tokens": TOKENS, "ignore_eos": True, "temperature": 0, "stream": True,
    }).encode()
    request = urllib.request.Request(pressure.SERVER + "/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
    times = []
    with urllib.request.urlopen(request, timeout=600) as response:
        for line in response:
            if line.startswith(b"data: {") and json.loads(line[6:])["choices"][0]["delta"].get("content"):
                times.append(time.perf_counter())
    return times


def step(guests):
    """The middle of all gaps between two tokens, while all guests are writing."""
    with concurrent.futures.ThreadPoolExecutor(guests) as pool:
        answers = list(pool.map(guest, range(guests)))
    began, ended = max(times[0] for times in answers), min(times[-1] for times in answers)
    return statistics.median(b - a for times in answers for a, b in zip(times, times[1:]) if a >= began and b <= ended)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    step(4)
    print("guests   one step   each guest gets   all together")
    measured = []
    for guests in (1, 2, 4, 8, 16):
        seconds = statistics.median(step(guests) for _ in range(3))
        measured.append((guests, seconds))
        print(f"{guests:6d}   {seconds * 1000:5.0f} ms   {1 / seconds:8.1f} tokens/s   {guests / seconds:6.0f} tokens/s", flush=True)
    # A straight line through the points: a fixed part, and a part for each guest.
    mean_x, mean_y = (statistics.mean(column) for column in zip(*measured))
    each = sum((x - mean_x) * (y - mean_y) for x, y in measured) / sum((x - mean_x) ** 2 for x, _ in measured)
    print(f"\nOne step takes about {(mean_y - each * mean_x) * 1000:.0f} ms, plus {each * 1000:.1f} ms for each guest.")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as error:
        sys.exit(f"The server said {error.code}: {error.read().decode()}")
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")
