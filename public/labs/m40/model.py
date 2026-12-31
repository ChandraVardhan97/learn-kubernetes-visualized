"""A complete Llama-style model in PyTorch. Nothing is missing here. Read it, and use it in engine.py."""
import glob
import json
import mmap
import os

import torch
import torch.nn.functional as F
from tokenizers import Tokenizer

FOLDER = glob.glob(os.path.expanduser("~/.cache/huggingface/hub/models--HuggingFaceTB--SmolLM2-360M-Instruct/snapshots/*/"))[0]
TYPES = {"BF16": torch.bfloat16, "F16": torch.float16, "F32": torch.float32}


def load_weights(path):
    """A safetensors file is simple: the length of a table, the table as JSON, and then all numbers."""
    with open(path, "rb") as file:
        data = mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_COPY)
    size = int.from_bytes(data[:8], "little")
    table = json.loads(data[8:8 + size])
    weights = {}
    for name, entry in table.items():
        if name != "__metadata__":
            begin, end = entry["data_offsets"]
            numbers = torch.frombuffer(data, dtype=TYPES[entry["dtype"]], offset=8 + size + begin, count=(end - begin) // 2)
            # 32 bits need twice the memory, but every processor can calculate with them quickly.
            weights[name] = numbers.view(entry["shape"]).float()
    return weights


class Notes:
    """The KV cache of one request: two tensors for each layer, which grow with the text."""

    def __init__(self, layers):
        self.keys = [None] * layers
        self.values = [None] * layers

    def add(self, layer, keys, values):
        if self.keys[layer] is not None:
            keys = torch.cat([self.keys[layer], keys], dim=1)
            values = torch.cat([self.values[layer], values], dim=1)
        self.keys[layer], self.values[layer] = keys, values
        return keys, values

    def __len__(self):
        return 0 if self.keys[0] is None else self.keys[0].shape[1]

    def piece(self, begin, end):
        """A copy of the notes of some tokens, as one pair of tensors for each layer."""
        return [(k[:, begin:end].clone(), v[:, begin:end].clone()) for k, v in zip(self.keys, self.values)]

    @staticmethod
    def join(pieces, layers):
        """Put pieces that follow each other together again."""
        notes = Notes(layers)
        if pieces:
            for layer in range(layers):
                notes.keys[layer] = torch.cat([piece[layer][0] for piece in pieces], dim=1)
                notes.values[layer] = torch.cat([piece[layer][1] for piece in pieces], dim=1)
        return notes


class Model:
    def __init__(self):
        with open(FOLDER + "config.json", encoding="utf-8") as file:
            c = json.load(file)
        self.layers, self.heads, self.kv_heads = c["num_hidden_layers"], c["num_attention_heads"], c["num_key_value_heads"]
        self.size = c["hidden_size"] // self.heads
        self.eps = c["rms_norm_eps"]
        self.w = load_weights(FOLDER + "model.safetensors")
        self.speeds = 1 / c["rope_theta"] ** (torch.arange(0, self.size, 2) / self.size)

    def norm(self, x, name):
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.eps) * self.w[name]

    def turn(self, x, positions):
        """RoPE: turn pairs of numbers by an angle that depends on the position in the text."""
        angles = torch.outer(positions.float(), self.speeds).repeat(1, 2)
        left, right = x.chunk(2, dim=-1)
        return x * angles.cos() + torch.cat([-right, left], dim=-1) * angles.sin()

    @torch.inference_mode()
    def step(self, work):
        """One step of the engine.

        work is a list of (tokens, notes), one entry for each request.
        The model reads the new tokens, adds to the notes, and returns one row of scores for each request.
        """
        counts = [len(tokens) for tokens, _ in work]
        positions = [torch.arange(len(notes), len(notes) + count) for (_, notes), count in zip(work, counts)]
        # All tokens of all requests stand in one long row. There is no filling.
        x = self.w["model.embed_tokens.weight"][torch.tensor([t for tokens, _ in work for t in tokens])]
        for layer in range(self.layers):
            name = f"model.layers.{layer}."
            h = self.norm(x, name + "input_layernorm.weight")
            q, k, v = (F.linear(h, self.w[name + f"self_attn.{part}_proj.weight"]) for part in "qkv")
            # Only here it matters which token belongs to whom.
            seen = [self.attention(layer, *parts, position, notes) for *parts, position, (_, notes) in
                    zip(q.split(counts), k.split(counts), v.split(counts), positions, work)]
            x = x + F.linear(torch.cat(seen), self.w[name + "self_attn.o_proj.weight"])
            h = self.norm(x, name + "post_attention_layernorm.weight")
            h = F.silu(F.linear(h, self.w[name + "mlp.gate_proj.weight"])) * F.linear(h, self.w[name + "mlp.up_proj.weight"])
            x = x + F.linear(h, self.w[name + "mlp.down_proj.weight"])
        # Only the last token of each request says what comes next.
        last = torch.tensor(counts).cumsum(0) - 1
        return F.linear(self.norm(x[last], "model.norm.weight"), self.w["model.embed_tokens.weight"])

    def attention(self, layer, q, k, v, positions, notes):
        """The tokens of one request look at all earlier tokens of the same request."""
        new = len(q)
        q = self.turn(q.view(new, self.heads, self.size).transpose(0, 1), positions)
        k = self.turn(k.view(new, self.kv_heads, self.size).transpose(0, 1), positions)
        k, v = notes.add(layer, k, v.view(new, self.kv_heads, self.size).transpose(0, 1))
        share = self.heads // self.kv_heads
        k, v = k.repeat_interleave(share, 0), v.repeat_interleave(share, 0)
        # A new token may look at everything before it, and not at the new tokens after it.
        mask = None if new == 1 else torch.ones(new, k.shape[1], dtype=torch.bool).tril(k.shape[1] - new)
        return F.scaled_dot_product_attention(q, k, v, attn_mask=mask).transpose(0, 1).reshape(new, -1)


class Words:
    """Text to tokens and back, with the chat template of this model."""

    def __init__(self):
        self.tokenizer = Tokenizer.from_file(FOLDER + "tokenizer.json")
        self.end = self.tokenizer.token_to_id("<|im_end|>")

    def chat(self, messages):
        if messages[0]["role"] != "system":
            messages = [{"role": "system", "content": "You are a helpful AI assistant named SmolLM, trained by Hugging Face"}, *messages]
        text = "".join(f"<|im_start|>{m['role']}\n{m['content']}<|im_end|>\n" for m in messages) + "<|im_start|>assistant\n"
        return self.tokenizer.encode(text, add_special_tokens=False).ids

    def text(self, tokens):
        return self.tokenizer.decode(tokens)
