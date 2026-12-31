"""Ask 60 questions with known answers, and count how many are right."""
import argparse
import concurrent.futures
import json
import math
import pathlib
import random
import re
import sys
import urllib.request

import load

DISHES = ["lentil soup", "mango curry", "ginger rice", "lemon cake", "onion bread", "pepper stew", "coconut noodles", "mint tea", "bean salad", "apple pie"]
ASK = ["What does the {} cost?", "How much is the {}?", "I would like the {}. How much do I pay?"]


def questions():
    """Six menus with ten dishes. The prices are random, so no model can know them from its training."""
    dice = random.Random(3)
    for menu in range(6):
        prices = dict(zip(dice.sample(DISHES, 10), dice.sample(range(3, 30), 10)))
        for number, dish in enumerate(DISHES):
            yield prices, dish, ASK[(menu + number) % 3].format(dish)


def prompt(prices, question, style):
    if style == "long":
        menu = " ".join(f"The {dish} costs {price} dollars." for dish, price in prices.items())
    else:
        menu = "Menu: " + ", ".join(f"{dish} {price}" for dish, price in prices.items()) + "."
    return f"{menu}\n\n{question} Answer in one short sentence."


def answer(text, temperature):
    body = json.dumps({"model": load.MODEL, "messages": [{"role": "user", "content": text}], "max_tokens": 40, "temperature": temperature}).encode()
    request = urllib.request.Request(load.SERVER + "/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=600) as response:
            reply = json.load(response)
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")
    return reply["choices"][0]["message"]["content"], reply["usage"]["prompt_tokens"]


def interval(right, count):
    """The range that the true share is in, with 95% certainty (Wilson)."""
    z, share = 1.96, right / count
    middle = (share + z * z / (2 * count)) / (1 + z * z / count)
    half = z * math.sqrt(share * (1 - share) / count + z * z / (4 * count * count)) / (1 + z * z / count)
    return middle - half, middle + half


def test(options):
    asked = list(questions())
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        replies = list(pool.map(lambda q: answer(prompt(q[0], q[2], options.menu), options.temperature), asked))
    marks = []
    shown = 0
    for (prices, dish, question), (text, _) in zip(asked, replies):
        numbers = [int(number) for number in re.findall(r"\d+", text)]
        right = numbers == [prices[dish]]
        marks.append(right)
        if not right and shown < options.show:
            shown += 1
            print(f"  wrong: {question} {text.strip()!r} (right: {prices[dish]})")
    low, high = interval(sum(marks), len(marks))
    folder = pathlib.Path("results")
    folder.mkdir(exist_ok=True)
    (folder / f"quality-{options.name}.json").write_text(json.dumps(marks))
    print(f"{options.name}: {sum(marks)} of {len(marks)} right, with {sum(tokens for _, tokens in replies) / len(replies):.0f} prompt tokens on average.")
    print(f"The true share is probably between {low:.0%} and {high:.0%}.")


def compare(options):
    try:
        before, after = (json.loads(pathlib.Path("results", f"quality-{name}.json").read_text()) for name in (options.before, options.after))
    except FileNotFoundError as error:
        sys.exit(f"There is no saved result {error.filename}. Run the test first.")
    worse = sum(b and not a for b, a in zip(before, after))
    better = sum(a and not b for b, a in zip(before, after))
    print(f"{options.before}: {sum(before)} right. {options.after}: {sum(after)} right.")
    print(f"The same result for {len(before) - worse - better} questions, {worse} got worse, {better} got better.")
    changed = worse + better
    # If the change did nothing, better and worse are a fair coin. How often would the coin be this uneven?
    chance = min(1, 2 * sum(math.comb(changed, k) for k in range(min(worse, better) + 1)) / 2 ** changed)
    print(f"By pure luck, a difference like this or a bigger one happens in {'less than 1%' if chance < 0.01 else format(chance, '.0%')} of all cases.")
    print("That is hard to explain by luck." if chance < 0.05 else "That can easily be luck. Do not build a decision on it.")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="what", required=True)
    command = commands.add_parser("test")
    command.add_argument("name")
    command.add_argument("--menu", choices=["long", "short"], default="long")
    command.add_argument("--temperature", type=float, default=0)
    command.add_argument("--show", type=int, default=3, help="how many wrong answers to print")
    command.set_defaults(call=test)
    command = commands.add_parser("compare")
    command.add_argument("before")
    command.add_argument("after")
    command.set_defaults(call=compare)
    options = parser.parse_args()
    options.call(options)


if __name__ == "__main__":
    main()
