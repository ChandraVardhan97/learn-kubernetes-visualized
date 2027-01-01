"""Test the three parts of engine.py: are the words still right, and is it faster?"""
import sys
import time

from engine import Engine, Request
from model import Model, Words

MENU = "The Mango Tree serves fresh soup, warm bread and cold mango juice every day. "
model, words = Model(), Words()


def ask(text, max_tokens=24):
    return Request(words.chat([{"role": "user", "content": text}]), max_tokens)


def work(engine, requests):
    """Let the engine work until all are finished. Returns the seconds, and the step at which each one was finished."""
    began, ended = time.perf_counter(), {}
    for request in requests:
        engine.add(request)
    while engine.step():
        for number, request in enumerate(requests):
            if request.reason and number not in ended:
                ended[number] = engine.steps
    return time.perf_counter() - began, [ended[number] for number in range(len(requests))]


def show(part, seconds, engine, good, hint):
    print(f"Part {part}: {seconds:5.1f} s, {engine.steps} steps, {engine.read} tokens read by the model")
    print("  " + ("done. " + good if good else "not yet. " + hint))
    return bool(good)


def part1():
    engine, request = Engine(model), ask("Tell me a long story about a cook.")
    seconds, _ = work(engine, [request])
    print("  " + words.text(request.answer).replace("\n", " "))
    right = words.text(request.answer).startswith("Once upon a time")
    fast = engine.read == request.prompt + len(request.answer) - 1
    return show(1, seconds, engine, right and fast and "Each token was read only once.",
                "The words are wrong. Did you skip a token?" if not right else "The model reads the same tokens again and again. Look at new_tokens().")


def part2():
    engine = Engine(model, places=4, budget=64)
    requests = [ask("Tell me a long story about a river.", 40), ask("Say hello.", 5), ask(MENU * 10 + "What do they serve?", 10),
                ask("Say goodbye.", 5), ask("How do I cook rice?", 20), ask("Name a fruit.", 5)]
    alone = []
    for request in requests:
        copy = Request(request.tokens, request.max_tokens)
        work(Engine(model), [copy])
        alone.append(copy.answer)
    widest = 0
    step = model.step

    def watch(batch):
        nonlocal widest
        widest = max(widest, sum(len(tokens) for tokens, _ in batch))
        return step(batch)

    model.step = watch
    seconds, ended = work(engine, requests)
    model.step = step
    print("  Finished in step: " + ", ".join(f"guest {number + 1}: {end}" for number, end in enumerate(ended)))
    same = sum(request.answer[:4] == other[:4] for request, other in zip(requests, alone))
    hint = ("The answers are not the same as for guests who are alone." if same < len(requests) else
            f"One step had {widest} tokens, and the budget is 64." if widest > 64 else
            "Guest 2 has to wait for guest 1, although there are 4 places. Look at plan().")
    good = same == len(requests) and widest <= 64 and ended[1] < ended[0]
    return show(2, seconds, engine, good and "Short answers do not wait for long ones, and no step is too big.", hint)


def part3():
    engine = Engine(model)
    first, second, other = (ask(text, 8) for text in (MENU * 20 + "What do they serve?", MENU * 20 + "Is the juice cold?", "Hello! " + MENU * 20))
    times = [work(engine, [request])[0] for request in (first, second, other)]
    for name, request, seconds in zip(("new text", "same beginning", "other beginning"), (first, second, other), times):
        print(f"  {name:16} {request.prompt:4d} tokens, {request.reused:4d} reused, {seconds:5.2f} s")
    check = Request(second.tokens[:second.prompt], 8)
    work(Engine(model), [check])
    right = check.answer[:4] == second.answer[:4]
    good = right and second.reused >= 256 and other.reused < 64 and len(engine.book) <= engine.blocks
    return show(3, sum(times), engine, good and "The second guest did not pay for the menu again.",
                "The answer is not the same as without the cache." if not right else "Nothing is used again. Look at remember() and look_up().")


chosen = sys.argv[1:] or ["1", "2", "3"]
parts = {"1": part1, "2": part2, "3": part3}
if not set(chosen) <= set(parts):
    sys.exit("Choose the parts to test: 1, 2 or 3")
results = [parts[each]() for each in chosen]
if all(results):
    print("All tested parts work.")
sys.exit(0 if all(results) else 1)
