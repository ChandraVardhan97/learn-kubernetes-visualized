"""Will it fit? Work out the memory of a model server before you pay for it."""
import argparse
import sys

# From the config.json of each model: size of the weight files in bytes, layers,
# heads for keys and values, numbers per head. All four use 2 bytes per number.
MODELS = {
    "SmolLM2-360M": (723_600_000, 32, 5, 64),
    "Qwen3-8B": (16_381_470_720, 36, 8, 128),
    "Qwen3-30B-A3B": (61_064_245_248, 48, 4, 128),
    "Qwen3-32B": (65_524_246_528, 64, 8, 128),
}
# Memory in GB, and how many GB per second it can deliver.
GPUS = {"L4": (24, 300), "H100": (80, 3350), "MI300X": (192, 5300)}
SHARE = 0.92  # vLLM takes 92% of the GPU, if you do not say anything else
WORK = 1.0    # GB for the calculation itself; a guess that you replace by a measurement


def per_token(model):
    _, layers, heads, numbers = MODELS[model]
    return 2 * layers * heads * numbers * 2


def plan(model, gpu, bits, tokens, count):
    memory, speed = GPUS[gpu]
    weights = MODELS[model][0] * bits / 16 / 1e9
    cache = memory * count * SHARE - WORK * count - weights
    return weights, cache, int(max(cache, 0) * 1e9 // (per_token(model) * tokens)), speed * count / weights


def models(options):
    """Show what one token of notes costs in each model."""
    print("model            weights    notes per token")
    for name, (size, layers, heads, numbers) in MODELS.items():
        print(f"{name:14} {size / 1e9:6.1f} GB   2 x {layers} x {heads} x {numbers} x 2 = {per_token(name):7,d} bytes")


def table(options):
    """How many guests fit? Every model on every GPU."""
    print(f"Guests with {options.tokens:,} tokens each, weights with {options.bits} bits")
    print("model           " + "".join(f"{f'{name}, {memory} GB':>16}" for name, (memory, _) in GPUS.items()))
    for name in list(MODELS)[1:]:
        cells = []
        for gpu in GPUS:
            _, cache, guests, _ = plan(name, gpu, options.bits, options.tokens, 1)
            cells.append("does not fit" if cache < 0 else str(guests))
        print(f"{name:16}" + "".join(f"{cell:>16}" for cell in cells))


def one(options):
    """Write down the complete sum for one model on one kind of GPU."""
    weights, cache, guests, speed = plan(options.model, options.gpu, options.bits, options.tokens, options.count)
    memory = GPUS[options.gpu][0] * options.count
    print(f"{options.model} with {options.bits} bits on {options.count} x {options.gpu}")
    print(f"  memory                    {memory:7.1f} GB")
    print(f"  vLLM may use {SHARE:.0%}          {memory * SHARE:7.1f} GB")
    print(f"  - weights                 {weights:7.1f} GB")
    print(f"  - room to calculate       {WORK * options.count:7.1f} GB")
    print(f"  = left for the notes      {cache:7.1f} GB")
    if cache < 0:
        print("The weights do not fit. Take fewer bits, a bigger GPU, or more of them.")
        return
    print(f"One guest: {options.tokens:,} tokens x {per_token(options.model):,} bytes = "
          f"{options.tokens * per_token(options.model) / 1e9:.2f} GB")
    print(f"Room for {guests} guests at the same time")
    if options.model == "Qwen3-30B-A3B":
        print("Speed limit: higher than weights and memory speed say, because only some experts are read")
    else:
        print(f"Speed limit for one guest: {speed:.0f} tokens per second")


def lab(options):
    """The same sum for the server of this lab, in blocks of 128 tokens."""
    size = per_token("SmolLM2-360M")
    blocks = options.cache * 1024 * 1024 // (size * 128)
    need = -(-options.tokens // 128)
    print(f"{options.cache} MiB / ({size:,} bytes x 128 tokens) = {blocks} blocks, or {blocks * 128:,} tokens")
    print(f"vLLM keeps one block for itself, so {blocks - 1} are for guests")
    print(f"A guest with {options.tokens} tokens needs {need} blocks")
    print(f"Room for {(blocks - 1) // need} guests at the same time")


sys.stdout.reconfigure(encoding="utf-8")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("what", choices=["models", "table", "one", "lab"])
parser.add_argument("--model", choices=MODELS, default="Qwen3-8B")
parser.add_argument("--gpu", choices=GPUS, default="L4")
parser.add_argument("--count", type=int, default=1, help="number of GPUs")
parser.add_argument("--bits", type=int, choices=[4, 8, 16], default=16, help="bits per weight")
parser.add_argument("--tokens", type=int, help="tokens per guest, prompt and answer together")
parser.add_argument("--cache", type=int, default=64, help="MiB for the notes in this lab")
options = parser.parse_args()
if options.tokens is None:
    options.tokens = 441 if options.what == "lab" else 4000
{"models": models, "table": table, "one": one, "lab": lab}[options.what](options)
