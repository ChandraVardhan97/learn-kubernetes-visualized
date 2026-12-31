"""Send the same eight guests each time, and draw who writes, who waits and who is pushed out."""
import argparse
import concurrent.futures
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

SERVER = "http://127.0.0.1:8000"
MODEL = "HuggingFaceTB/SmolLM2-360M-Instruct"
# Two guests have a longer text. Every answer has exactly the length in the last column.
MENU = "The Mango Tree serves fresh soup, warm bread and cold mango juice every day. "
GUESTS = [
    ("Tell me a long story about a cook.", 0, 260), ("Tell me a long story about a river.", 0, 200),
    ("Describe a busy kitchen in detail.", 10, 220), ("Tell me a long story about a train.", 0, 240),
    ("Explain how bread is made.", 0, 180), ("Write a letter to an old friend.", 20, 200),
    ("Tell me a long story about a garden.", 0, 260), ("Explain how to plan a party.", 0, 160),
]


def scrape():
    values = {}
    with urllib.request.urlopen(SERVER + "/metrics", timeout=30) as response:
        for name, value in re.findall(r"^(vllm:\w+)(?:\{.*\})? (\S+)$", response.read().decode(), re.MULTILINE):
            values[name] = values.get(name, 0) + float(value)
    return values


def guest(number, began):
    question, sentences, tokens = GUESTS[number]
    # The salt makes sure that no guest uses notes from an earlier test.
    body = json.dumps({
        "model": MODEL, "messages": [{"role": "user", "content": f"Guest {number + 1}. " + MENU * sentences + question}],
        "max_tokens": tokens, "ignore_eos": True, "temperature": 0, "cache_salt": f"{began}-{number}",
        "stream": True, "stream_options": {"include_usage": True},
    }).encode()
    request = urllib.request.Request(SERVER + "/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
    time.sleep(number * 0.3)
    times, words, used = [], [], None
    with urllib.request.urlopen(request, timeout=900) as response:
        for line in response:
            line = line.decode().strip()
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            event = json.loads(line[6:])
            if event.get("error"):
                sys.exit(f"The server stopped this answer: {event['error']}")
            used = event.get("usage") or used
            if event["choices"] and event["choices"][0]["delta"].get("content"):
                times.append(time.perf_counter() - began)
                words.append(event["choices"][0]["delta"]["content"])
    return {"came": number * 0.3, "times": times, "words": words, "prompt": used["prompt_tokens"], "tokens": used["completion_tokens"]}


def draw(guests, seconds, width=60):
    """One line per guest. # is writing, . is waiting for the first token, - is standing still."""
    print(f"\nguest  prompt+answer   0 s{' ' * (width - 8)}{seconds:4.0f} s")
    for number, one in enumerate(guests):
        line = ""
        for column in range(width):
            left, right = column * seconds / width, (column + 1) * seconds / width
            if any(left <= t < right for t in one["times"]):
                line += "#"
            elif right <= one["came"] or left > one["times"][-1]:
                line += " "
            else:
                line += "." if left < one["times"][0] else "-"
        print(f"{number + 1:5d}   {one['prompt']:5d} + {one['tokens']:3d}   {line}")
    print("       . waits for the first token    # writes    - stands still\n")


def run(options):
    before = scrape()
    began = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(len(GUESTS)) as pool:
        guests = list(pool.map(lambda number: guest(number, began), range(len(GUESTS))))
    seconds = max(one["times"][-1] for one in guests)
    gain = {name: value - before.get(name, 0) for name, value in scrape().items()}
    draw(guests, seconds)
    # The longest gap between two pieces of text, who had it, and before which piece.
    pause, number, place = max((b - a, number, place + 1) for number, one in enumerate(guests)
                               for place, (a, b) in enumerate(zip(one["times"], one["times"][1:])))
    result = {
        "Guests pushed out": gain["vllm:num_preemptions_total"],
        "All answers complete, s": seconds,
        "First token, average, s": sum(one["times"][0] - one["came"] for one in guests) / len(guests),
        "Longest pause, s": pause,
        "Tokens per second": sum(one["tokens"] for one in guests) / seconds,
        "Answers with all tokens": sum(one["tokens"] == wanted for one, (_, _, wanted) in zip(guests, GUESTS)),
    }
    for name, value in result.items():
        print(f"{name:28}{value:8.1f}")
    if pause > 1:
        words = guests[number]["words"]
        before_it, after_it = ("".join(part).replace("\n", " ") for part in (words[max(0, place - 10):place], words[place:place + 10]))
        print(f"\nGuest {number + 1} stood still for {pause:.1f} s here, and then the text went on:\n  ...{before_it} [pause]{after_it}...\n")
    folder = pathlib.Path("results")
    folder.mkdir(exist_ok=True)
    (folder / f"{options.name}.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(f"Saved as {options.name}.")


def compare(options):
    results = []
    for name in options.names:
        try:
            results.append(json.loads(pathlib.Path("results", f"{name}.json").read_text(encoding="utf-8")))
        except FileNotFoundError:
            sys.exit(f"There is no saved result {name}. Measure it first with: python3 pressure.py run {name}")
    print(" " * 28 + "".join(f"{name:>12}" for name in options.names))
    for name in results[0]:
        print(f"{name:28}" + "".join(f"{result[name]:12.1f}" for result in results))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="what", required=True)
    command = commands.add_parser("run")
    command.add_argument("name")
    command.set_defaults(call=run)
    command = commands.add_parser("compare")
    command.add_argument("names", nargs="+")
    command.set_defaults(call=compare)
    options = parser.parse_args()
    try:
        options.call(options)
    except urllib.error.HTTPError as error:
        sys.exit(f"The server said {error.code}: {error.read().decode()}")
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")


if __name__ == "__main__":
    main()
