"""Two tiny models learn the menu of the Mango Tree. Both end with only three values for a weight: -1, 0 and +1.

The first one is trained with full numbers, and rounded afterwards.
The second one works with the three values during the whole training.
"""
import random

import torch
import torch.nn as nn
import torch.nn.functional as F

LETTERS = "\n !#.:?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
LAYERS, HEADS, WIDTH, WINDOW, STEPS = 4, 4, 128, 80, 600

# ---- The text. The restaurant is invented, so no other model knows these prices. ----
kinds = ["mango", "lentil", "lemon", "tomato", "coconut", "onion", "pepper", "ginger"]
foods = ["soup", "curry", "rice", "cake"]
people = ["Maya", "The cook", "The waiter", "A guest", "The owner"]
verbs = ["makes", "brings", "tastes", "likes", "orders"]
times = ["today", "at noon", "every day", "on Monday", "again"]
fixed = random.Random(7)
DISHES = [f"{kind} {food}" for kind in kinds for food in foods]
PRICE = {dish: fixed.randint(2, 9) for dish in DISHES}


def plain_text(r):
    dish = r.choice(DISHES)
    return (f"{r.choice(people)} {r.choice(verbs)} the {dish} {r.choice(times)}. "
            f"The {dish} costs {PRICE[dish]} dollars.\n")


# ---- The model: the same parts as in a big one, only fewer and smaller. ----
number = {letter: i for i, letter in enumerate(LETTERS)}


def three_values(weights):
    """Every weight becomes -1, 0 or +1, times one common size for the whole table."""
    size = weights.abs().mean()
    return (weights / size).round().clamp(-1, 1) * size


class Linear(nn.Linear):
    small = False

    def forward(self, x):
        weights = self.weight
        if self.small:
            # Calculate with the three values, but send the corrections to the full weights behind them.
            weights = weights + (three_values(weights) - weights).detach()
        return F.linear(x, weights, self.bias)


class Layer(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm1, self.norm2 = nn.LayerNorm(WIDTH), nn.LayerNorm(WIDTH)
        self.query_key_value, self.out = Linear(WIDTH, 3 * WIDTH), Linear(WIDTH, WIDTH)
        self.feed_forward = nn.Sequential(Linear(WIDTH, 4 * WIDTH), nn.GELU(), Linear(4 * WIDTH, WIDTH))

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
def write(model, start, count):
    tokens = [number[letter] for letter in start]
    for _ in range(count):
        tokens.append(int(model(torch.tensor([tokens[-WINDOW:]]))[0, -1].argmax()))
    return "".join(LETTERS[t] for t in tokens)


def train(small):
    torch.manual_seed(1)
    r = random.Random(1)
    model = Tiny()
    use_three_values(model, small)
    text = torch.tensor([number[letter] for _ in range(10000) for letter in plain_text(r)])
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-3)
    for step in range(STEPS):
        starts = [r.randrange(len(text) - WINDOW - 1) for _ in range(32)]
        batch = torch.stack([text[i:i + WINDOW + 1] for i in starts])
        loss = F.cross_entropy(model(batch[:, :-1]).flatten(0, 1), batch[:, 1:].flatten())
        for group in optimizer.param_groups:
            group["lr"] = 3e-3 * min(1, (step + 1) / 50) * (1 - 0.9 * step / STEPS)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        if step % 200 == 199:
            print(f"  step {step + 1}, loss {loss.item():.2f}", flush=True)
    return model


def use_three_values(model, on):
    for part in model.modules():
        if isinstance(part, Linear):
            part.small = on


def report(name, model):
    right = sum(f"costs {PRICE[dish]} dollars" in write(model, f"The {dish} costs", 11) for dish in DISHES)
    print(f"{name}: {right} of {len(DISHES)} prices right")
    print(f"  {write(model, 'The lemon soup', 17)!r}", flush=True)


print("Training with full numbers ...", flush=True)
model = train(small=False)
report("Full numbers", model)
use_three_values(model, True)
report("Rounded to three values afterwards", model)
print("Training with three values from the first step ...", flush=True)
report("Trained with three values", train(small=True))
