"""Shrink a real model, and see what it still knows. Runs inside the lab container.

  get            find the model, or download it
  look           round eight weights of the model to 8, 4, 2 and 1 bits
  try BITS ...   round all weights of the model, then ask it and score it
  make BITS ...  make real files with 8 or 4 bits, and measure size and speed
  files          list the files that you made
  tiny           compare two tiny models with three-valued weights
"""
import json
import math
import re
import subprocess
import sys
import warnings
from pathlib import Path

HERE = Path(__file__).parent
MODEL, REVISION = "HuggingFaceTB/SmolLM2-360M-Instruct", "a10cc1512eabd3dde888204e902eca88bddb4951"
FILES = ["config.json", "generation_config.json", "model.safetensors", "tokenizer.json", "tokenizer_config.json",
         "special_tokens_map.json", "vocab.json", "merges.txt"]
GROUP = 32  # so many weights share one step size
QUESTIONS = ["What is the capital of France?", "What does a waiter do? Answer in one sentence."]


def folder():
    from huggingface_hub import snapshot_download
    return snapshot_download(MODEL, revision=REVISION, allow_patterns=FILES)


def shrink(weights, bits):
    """Round each weight to one of 2^bits levels. Each group of 32 weights gets its own step size."""
    import torch
    groups = weights.reshape(-1, GROUP)
    if bits == 1:  # only two levels: plus or minus the average size
        rounded = torch.where(groups >= 0, 1.0, -1.0) * groups.abs().mean(1, keepdim=True)
    else:
        biggest = groups.gather(1, groups.abs().argmax(1, keepdim=True))
        half = 2 ** (bits - 1)
        step = -biggest / half
        step[step == 0] = 1
        rounded = (groups / step).round().clamp(-half, half - 1) * step
    return rounded.reshape(weights.shape)


def look():
    from safetensors import safe_open
    with safe_open(Path(folder()) / "model.safetensors", "pt") as file:
        weights = file.get_tensor("model.layers.0.self_attn.q_proj.weight").float()[0, :GROUP]
    print("Eight weights of layer 0, as they are and after rounding:\n")
    print("16 bits  " + " ".join(f"{w:+.3f}" for w in weights[:8]))
    for bits in (8, 4, 2, 1):
        small = shrink(weights, bits)
        error = (small - weights).abs().mean() / weights.abs().mean()
        print(f"{bits:2} bit{'s' if bits > 1 else ' '}  " + " ".join(f"{w + 0.0:+.3f}" for w in small[:8].tolist()) + f"   average error {error:.0%}")


def try_bits(all_bits):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    path = folder()
    tokenizer = AutoTokenizer.from_pretrained(path)
    text = torch.tensor(tokenizer((HERE / "text.txt").read_text(encoding="utf-8")).input_ids)
    pieces = text[:len(text) // 512 * 512].view(-1, 512)
    for bits in all_bits:
        model = AutoModelForCausalLM.from_pretrained(path, dtype=torch.float32)
        count = sum(p.numel() for p in model.parameters())
        size = count * bits / 8 + (count / GROUP * 2 if bits < 16 else 0)  # each group also keeps its step, 2 bytes
        with torch.no_grad():
            if bits < 16:
                for weights in model.parameters():
                    if weights.dim() == 2:
                        weights.copy_(shrink(weights, bits))
            losses = [torch.nn.functional.cross_entropy(model(p[None]).logits[0, :-1], p[1:]).item() for p in pieces]
        print(f"--- {bits} bit{'s' if bits > 1 else ''}, about {size / 1e6:.0f} MB, perplexity {math.exp(sum(losses) / len(losses)):,.1f}")
        for question in QUESTIONS:
            chat = tokenizer.apply_chat_template([{"role": "user", "content": question}], add_generation_prompt=True,
                                                 return_tensors="pt", return_dict=True)
            answer = model.generate(**chat, max_new_tokens=24, do_sample=False)[0, chat["input_ids"].shape[1]:]
            print("   ", " ".join(tokenizer.decode(answer, skip_special_tokens=True).split()), flush=True)
        del model


def tool(*command):
    result = subprocess.run(command, cwd="/app", capture_output=True, text=True)
    if result.returncode:
        sys.exit(result.stderr[-2000:])
    return result.stdout


def make(all_bits):
    full = HERE.resolve() / "model-16bit.gguf"
    if not full.exists():
        tool("python3", "convert_hf_to_gguf.py", folder(), "--outtype", "f16", "--outfile", str(full))
    files = {16: full}
    for bits in all_bits:
        if bits not in (8, 4):
            sys.exit("make knows 8 and 4 bits.")
        files[bits] = full.with_name(f"model-{bits}bit.gguf")
        tool("./llama-quantize", str(full), str(files[bits]), f"Q{bits}_0")
    print("bits   file      reads a prompt      writes an answer")
    for bits, file in files.items():
        runs = json.loads(tool("./llama-bench", "-m", str(file), "-p", "256", "-n", "48", "-r", "3", "-o", "json"))
        speed = {("read" if run["n_prompt"] else "write"): run["avg_ts"] for run in runs}
        print(f"{bits:4}   {file.stat().st_size / 1e6:3.0f} MB   {speed['read']:6.0f} tokens/s    {speed['write']:6.0f} tokens/s", flush=True)


def main():
    warnings.filterwarnings("ignore")
    command, bits = (sys.argv[1:2] or ["--help"])[0], sys.argv[2:]
    if not all(re.fullmatch(r"[1-8]|16", b) for b in bits):
        sys.exit("Give the bits as numbers from 1 to 8, or 16.")
    bits = [int(b) for b in bits]
    if command == "get":
        folder()
    elif command == "look":
        look()
    elif command == "try" and bits:
        try_bits(bits)
    elif command == "make" and bits:
        make(bits)
    elif command == "files":
        for file in sorted(HERE.glob("*.gguf")):
            print(f"{file.name}  {file.stat().st_size / 1e6:.0f} MB")
    else:
        print(__doc__)


main()
