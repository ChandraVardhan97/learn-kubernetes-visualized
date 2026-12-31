"""Four typical jobs, one after the other: how long is the wait, and how fast is the writing?"""
import argparse
import json
import pathlib
import statistics
import sys
import time
import urllib.error
import urllib.request
import uuid

import load

RULES = ("You are the helper of the restaurant Mango Tree. Be friendly, and answer in one or two short sentences. "
         "Never promise a table, and never talk about other restaurants. "
         + "The kitchen is open from noon to ten in the evening, and the last order is taken half an hour before. " * 2
         + load.SENTENCE * 45)
QUESTIONS = ["What do you serve?", "Is the juice cold?", "When is the kitchen open?", "Can I pay with a card?", "Do you have bread?", "Thank you! See you soon."]
MENU = """- Lentil soup with warm bread, 12 dollars
- Mango curry with rice and mint, 17 dollars
- Ginger rice with fresh herbs, 6 dollars
- Lemon cake with cream, 8 dollars
- Onion bread from the wood oven, 4 dollars
- Coconut noodles with green beans, 14 dollars"""
CODE = """def total(orders):
    result = 0
    for order in orders:
        result = result + order.price * order.count
    return result

def longest(orders):
    best = None
    for order in orders:
        if best is None or order.count > best.count:
            best = order
    return best"""


def ask(messages, tokens):
    """Returns the answer, the wait for the first token, the tokens per second after it, and the reused tokens."""
    body = json.dumps({"model": load.MODEL, "messages": messages, "max_tokens": tokens, "temperature": 0,
                       "stream": True, "stream_options": {"include_usage": True}}).encode()
    request = urllib.request.Request(load.SERVER + "/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
    began = time.perf_counter()
    first = last = None
    text, usage = "", {}
    with urllib.request.urlopen(request, timeout=600) as response:
        for line in response:
            if line.startswith(b"data: {"):
                event = json.loads(line[6:])
                usage = event.get("usage") or usage
                if event.get("choices") and event["choices"][0]["delta"].get("content"):
                    last = time.perf_counter()
                    first = first or last
                    text += event["choices"][0]["delta"]["content"]
    reused = (usage.get("prompt_tokens_details") or {}).get("cached_tokens") or 0
    return text, first - began, (usage["completion_tokens"] - 1) / max(last - first, 1e-9), usage["prompt_tokens"], reused


def talk(clock):
    """A guest asks six questions in a row. Each request brings the rules and everything that was said before."""
    messages, waits, prompts, reused = [], [], 0, 0
    visit = uuid.uuid4().hex[:8]
    for number, question in enumerate(QUESTIONS):
        now = f"Visit {visit}. The time is 19:05:{number * 7:02d}."
        system = f"{now} {RULES}" if clock == "first" else RULES
        content = question if clock == "first" else f"{question} ({now})"
        text, wait, _, tokens, cached = ask([{"role": "system", "content": system}, *messages, {"role": "user", "content": content}], 30)
        messages += [{"role": "user", "content": content}, {"role": "assistant", "content": text}]
        waits.append(wait)
        prompts += tokens
        reused += cached
    return statistics.mean(waits[1:]), reused / prompts


def run(options):
    result = {}
    ask([{"role": "user", "content": "Tell me a joke."}], 20)
    result["Talk: wait for each answer, s"], result["Talk: prompt tokens reused, %"] = talk(options.clock)
    result["Talk: prompt tokens reused, %"] *= 100
    for name, question, tokens in (
        ("Copy a menu, tokens/s", f"Here is our menu:\n{MENU}\n\nWrite the complete menu again, with all dishes and prices.", 100),
        ("Change some code, tokens/s", f"Rename the variable result to amount in this Python code. Return the complete code.\n\n```python\n{CODE}\n```", 100),
        ("Tell a story, tokens/s", "Tell me a long story about a cook.", 100),
    ):
        result[name] = statistics.median(ask([{"role": "user", "content": question}], tokens)[2] for _ in range(3))
    for name, value in result.items():
        print(f"{name:34}{value:8.2f}")
    folder = pathlib.Path("results")
    folder.mkdir(exist_ok=True)
    (folder / f"jobs-{options.name}.json").write_text(json.dumps(result, indent=2))
    print(f"Saved as {options.name}.")


def compare(options):
    results = []
    for name in options.names:
        try:
            results.append(json.loads(pathlib.Path("results", f"jobs-{name}.json").read_text()))
        except FileNotFoundError:
            sys.exit(f"There is no saved result {name}. Measure it first with: python3 jobs.py run {name}")
    print(" " * 34 + "".join(f"{name:>10}" for name in options.names))
    for name in results[0]:
        print(f"{name:34}" + "".join(f"{result[name]:10.2f}" for result in results))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="what", required=True)
    command = commands.add_parser("run")
    command.add_argument("name")
    command.add_argument("--clock", choices=["first", "last"], default="first", help="where the time stands in the prompt")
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
