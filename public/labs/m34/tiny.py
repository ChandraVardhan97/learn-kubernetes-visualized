"""A very small language model, trained from nothing. It runs inside the lab container.

  text              show a few lines of the training text
  train             train a new model on that text, and save it as "raw"
  teach [--mix]     train "raw" a little more, on questions with answers, and save it as "chat"
                    --mix keeps half of the old text in the training, and saves it as "mixed"
  write TEXT        let a model go on writing after TEXT
  ask DISH          ask a model what a dish costs
  test              count the right prices

write, ask and test use "raw", or the model that you name with --model.
"""
import argparse
import math
import random
import sys
import time
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F

HERE = Path(__file__).parent
LETTERS = "\n !#.:?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
STOP = "#"
LAYERS, HEADS, WIDTH, WINDOW = 4, 4, 128, 80

# ---- The text. The restaurant is invented, so no other model knows these prices. ----
kinds = ["mango", "lentil", "lemon", "tomato", "coconut", "onion", "pepper", "ginger"]
foods = ["soup", "curry", "rice", "cake"]
people = ["Maya", "The cook", "The waiter", "A guest", "The owner"]
verbs = ["makes", "brings", "tastes", "likes", "orders"]
times = ["today", "at noon", "every day", "on Monday", "again"]
fixed = random.Random(7)
DISHES = [f"{kind} {food}" for kind in kinds for food in foods]
PRICE = {dish: fixed.randint(2, 9) for dish in DISHES}
fixed.shuffle(DISHES)
HELD_BACK, SHOWN = DISHES[:8], DISHES[8:]  # "teach" never shows a question about the first 8


def plain_text(r):
    dish = r.choice(DISHES)
    return (f"{r.choice(people)} {r.choice(verbs)} the {dish} {r.choice(times)}. "
            f"The {dish} costs {PRICE[dish]} dollars.\n")


def question(dish):
    return f"Q: What does the {dish} cost?\nA:"


def example(r):
    dish = r.choice(SHOWN)
    return f"{question(dish)} The {dish} costs {PRICE[dish]} dollars.{STOP}\n"


# ---- The model: the same parts as in a big one, only fewer and smaller. ----
number = {letter: i for i, letter in enumerate(LETTERS)}


class Layer(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm1, self.norm2 = nn.LayerNorm(WIDTH), nn.LayerNorm(WIDTH)
        self.query_key_value, self.out = nn.Linear(WIDTH, 3 * WIDTH), nn.Linear(WIDTH, WIDTH)
        self.feed_forward = nn.Sequential(nn.Linear(WIDTH, 4 * WIDTH), nn.GELU(), nn.Linear(4 * WIDTH, WIDTH))

    def forward(self, x):
        batch, length, width = x.shape
        qkv = self.query_key_value(self.norm1(x)).view(batch, length, 3, HEADS, width // HEADS)
        q, k, v = qkv.permute(2, 0, 3, 1, 4)
        found = F.scaled_dot_product_attention(q, k, v, is_causal=True)  # look back, never forward
        x = x + self.out(found.transpose(1, 2).reshape(batch, length, width))
        return x + self.feed_forward(self.norm2(x))


class Tiny(nn.Module):
    def __init__(self):
        super().__init__()
        self.tokens, self.places = nn.Embedding(len(LETTERS), WIDTH), nn.Embedding(WINDOW, WIDTH)
        self.layers = nn.Sequential(*[Layer() for _ in range(LAYERS)])
        self.norm = nn.LayerNorm(WIDTH)
        for part in self.modules():
            if isinstance(part, (nn.Linear, nn.Embedding)):
                nn.init.normal_(part.weight, std=0.02)  # the first weights are dice rolls

    def forward(self, tokens):
        x = self.tokens(tokens) + self.places(torch.arange(tokens.shape[1]))
        return self.norm(self.layers(x)) @ self.tokens.weight.T


@torch.no_grad()
def write(model, start, count, temperature=0.0):
    try:
        tokens = [number[letter] for letter in start]
    except KeyError as unknown:
        sys.exit(f"This model has no token for {unknown}. It knows letters, digits and . : ? ! only.")
    for _ in range(count):
        scores = model(torch.tensor([tokens[-WINDOW:]]))[0, -1]
        if temperature == 0:
            pick = int(scores.argmax())
        else:
            pick = int(torch.multinomial(F.softmax(scores / temperature, -1), 1))
        if LETTERS[pick] == STOP:
            break
        tokens.append(pick)
    return "".join(LETTERS[t] for t in tokens)[len(start):]


# ---- Training: guess, measure how wrong, move every weight a little. ----
def train(model, line, steps, rate, show):
    r = random.Random(1)
    text = torch.tensor([number[letter] for _ in range(10000) for letter in line(r)])
    optimizer = torch.optim.AdamW(model.parameters(), lr=rate)
    began = time.time()
    print("  step   loss   seconds   the model writes")
    for step in range(steps + 1):
        starts = [r.randrange(len(text) - WINDOW - 1) for _ in range(32)]
        batch = torch.stack([text[i:i + WINDOW + 1] for i in starts])
        guesses = model(batch[:, :-1])
        loss = F.cross_entropy(guesses.flatten(0, 1), batch[:, 1:].flatten())
        if step in show or step == steps:
            sample = write(model, "The ", 46, 0.8).replace("\n", " / ")
            print(f"{step:6}   {loss.item():4.2f}   {time.time() - began:7.0f}   The {sample}", flush=True)
        if step == steps:
            return
        for group in optimizer.param_groups:  # start gently, and slow down towards the end
            group["lr"] = rate * min(1, (step + 1) / 50) * (1 - 0.9 * step / steps)
        optimizer.zero_grad()
        loss.backward()   # for each weight: which direction makes the guess less wrong?
        optimizer.step()  # move each weight a little in that direction


def load(name):
    file = HERE / f"{name}.pt"
    if not file.exists():
        sys.exit(f'There is no model "{name}" yet. Run "{"train" if name == "raw" else "teach"}" first.')
    model = Tiny()
    model.load_state_dict(torch.load(file, weights_only=True))
    return model


def save(model, name):
    file = HERE / f"{name}.pt"
    torch.save(model.state_dict(), file)
    print(f'Saved as "{name}": {file.stat().st_size / 1e6:.1f} MB')


def knows(model, dish, start):
    return f"costs {PRICE[dish]} dollars" in (start + write(model, start, 45)).split("A:")[-1]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["text", "train", "teach", "write", "ask", "test"])
    parser.add_argument("words", nargs="*")
    parser.add_argument("--model", default="raw", choices=["raw", "chat", "mixed"])
    parser.add_argument("--mix", action="store_true")
    args = parser.parse_args()
    words = " ".join(args.words)
    torch.manual_seed(1)

    if args.command == "text":
        r = random.Random(1)
        print("Training text:\n" + "".join(plain_text(r) for _ in range(4)))
        print("Questions with answers:\n" + "".join(example(r) for _ in range(2)))
    elif args.command == "train":
        model = Tiny()
        weights = sum(p.numel() for p in model.parameters())
        print(f"A new model with {weights:,} weights and {len(LETTERS)} tokens.")
        print(f"A pure guess has a loss of ln({len(LETTERS)}) = {math.log(len(LETTERS)):.2f}.")
        train(model, plain_text, 600, 3e-3, {0, 50, 100, 200, 400})
        save(model, "raw")
    elif args.command == "teach":
        model = load("raw")
        line = (lambda r: r.choice([plain_text, example])(r)) if args.mix else example
        train(model, line, 240 if args.mix else 120, 5e-4, {0, 40})
        save(model, "mixed" if args.mix else "chat")
    elif args.command == "write":
        print(words + write(load(args.model), words, 80))
    elif args.command == "ask":
        print(question(words) + write(load(args.model), question(words), 60))
    else:
        model = load(args.model)
        plain = sum(knows(model, dish, f"The {dish} costs") for dish in DISHES)
        shown = sum(knows(model, dish, question(dish)) for dish in SHOWN)
        held = sum(knows(model, dish, question(dish)) for dish in HELD_BACK)
        print(f'Right prices of the model "{args.model}":')
        print(f"  in a plain sentence:                       {plain} of {len(DISHES)}")
        print(f"  asked, dish was in the example questions:  {shown} of {len(SHOWN)}")
        print(f"  asked, dish was not in them:               {held} of {len(HELD_BACK)}")


main()
