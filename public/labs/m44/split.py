"""Splits a real model over several processes. Each process plays one GPU.

The processes share nothing. All that one knows about the others arrives in messages,
and the program counts them. Runs inside the container of this lab.
"""
import argparse, glob, json, os, time
os.environ.setdefault('TORCH_CPP_LOG_LEVEL', 'ERROR')     # no notes about missing IPv6
import torch
import torch.distributed as dist
import torch.multiprocessing as mp
from safetensors import safe_open
from tokenizers import Tokenizer

QUESTION = '<|im_start|>system\nYou are a helpful AI assistant named SmolLM, trained by Hugging Face<|im_end|>\n' \
           '<|im_start|>user\n{}<|im_end|>\n<|im_start|>assistant\n'


def folder():
    found = glob.glob('/root/.cache/huggingface/hub/models--HuggingFaceTB--SmolLM2-360M-Instruct/snapshots/*/model.safetensors')
    if not found:
        raise SystemExit('The model is not there. Run bash start.sh again.')
    return os.path.dirname(found[0])


class Wire:
    """Every message between the workers goes through here, so we can count it and slow it down."""
    def __init__(self, rank, size, delay):
        self.rank, self.size, self.delay = rank, size, delay
        self.messages = self.bytes = 0

    def note(self, x):
        """Call this before the message leaves, so that the delay holds up whoever waits for it."""
        self.messages += 1
        self.bytes += x.numel() * x.element_size()
        if self.delay:
            time.sleep(self.delay / 1000)

    def add_up(self, x):
        """All workers add their parts together, and everybody gets the sum."""
        if self.size > 1:
            self.note(x)
            dist.all_reduce(x)
        return x


class Part:
    """The piece of the model that one worker holds."""
    def __init__(self, path, cfg, way, rank, size):
        self.cfg = cfg
        self.layers = list(range(cfg['num_hidden_layers']))
        self.cut = size if way == 'tensor' else 1
        if way == 'layers':
            self.layers = [x.tolist() for x in torch.tensor(self.layers).tensor_split(size)][rank]
        self.first, self.last = self.layers[0] == 0, self.layers[-1] == cfg['num_hidden_layers'] - 1
        self.heads = cfg['num_attention_heads'] // self.cut
        self.kv_heads = cfg['num_key_value_heads'] // self.cut
        self.size_of_head = cfg['hidden_size'] // cfg['num_attention_heads']
        self.w, self.notes = {}, {}
        with safe_open(path + '/model.safetensors', 'pt') as file:
            def load(name, axis=None):
                piece = file.get_slice(name)
                if axis is None or self.cut == 1:
                    data = piece[:]
                else:
                    step = piece.get_shape()[axis] // self.cut
                    here = slice(rank * step, (rank + 1) * step)
                    data = piece[here] if axis == 0 else piece[:, here]
                self.w[name] = data.float()
            if self.first or self.last:
                load('model.embed_tokens.weight')
            if self.last:
                load('model.norm.weight')
            for n in self.layers:
                at = f'model.layers.{n}.'
                for name in ('self_attn.q_proj', 'self_attn.k_proj', 'self_attn.v_proj', 'mlp.gate_proj', 'mlp.up_proj'):
                    load(at + name + '.weight', 0)      # each worker calculates some of the results
                for name in ('self_attn.o_proj', 'mlp.down_proj'):
                    load(at + name + '.weight', 1)      # each worker reads only its own results
                load(at + 'input_layernorm.weight')
                load(at + 'post_attention_layernorm.weight')
        self.count = sum(x.numel() for x in self.w.values())

    def norm(self, x, name):
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.cfg['rms_norm_eps']) * self.w[name]

    def turn(self, x, start):
        """Rotary positions: a token's place in the text, turned into an angle."""
        half = self.size_of_head // 2
        speed = 1.0 / self.cfg['rope_theta'] ** (torch.arange(half).float() / half)
        angle = torch.outer(torch.arange(start, start + x.shape[1]).float(), speed)
        cos, sin = torch.cat([angle.cos()] * 2, -1), torch.cat([angle.sin()] * 2, -1)
        return x * cos + torch.cat([-x[..., half:], x[..., :half]], -1) * sin

    def run(self, x, start, wire):
        f = torch.nn.functional
        for n in self.layers:
            at, t = f'model.layers.{n}.', x.shape[0]
            h = self.norm(x, at + 'input_layernorm.weight')
            q, k, v = (f.linear(h, self.w[f'{at}self_attn.{name}_proj.weight']).view(t, heads, -1).transpose(0, 1)
                       for name, heads in (('q', self.heads), ('k', self.kv_heads), ('v', self.kv_heads)))
            q, k = self.turn(q, start), self.turn(k, start)
            if n in self.notes:
                k, v = torch.cat([self.notes[n][0], k], 1), torch.cat([self.notes[n][1], v], 1)
            self.notes[n] = (k, v)
            share = self.heads // self.kv_heads
            k, v = k.repeat_interleave(share, 0), v.repeat_interleave(share, 0)
            h = f.scaled_dot_product_attention(q[None], k[None], v[None], is_causal=t > 1)[0]
            h = f.linear(h.transpose(0, 1).reshape(t, -1), self.w[at + 'self_attn.o_proj.weight'])
            x = x + (wire.add_up(h) if self.cut > 1 else h)
            h = self.norm(x, at + 'post_attention_layernorm.weight')
            h = f.silu(f.linear(h, self.w[at + 'mlp.gate_proj.weight'])) * f.linear(h, self.w[at + 'mlp.up_proj.weight'])
            h = f.linear(h, self.w[at + 'mlp.down_proj.weight'])
            x = x + (wire.add_up(h) if self.cut > 1 else h)
        return x


def worker(rank, args, out):
    size = args.workers
    torch.set_num_threads(max(1, (os.cpu_count() or 1) // size))
    os.environ.update(MASTER_ADDR='127.0.0.1', MASTER_PORT='29531')
    dist.init_process_group('gloo', rank=rank, world_size=size)
    path = folder()
    cfg = json.load(open(path + '/config.json'))
    part, wire = Part(path, cfg, args.way, rank, size), Wire(rank, size, args.delay)
    words = Tokenizer.from_file(path + '/tokenizer.json')
    new, start, answer, times = words.encode(QUESTION.format(args.question), add_special_tokens=False).ids, 0, [], []
    prompt = len(new)
    with torch.inference_mode():
        for step in range(args.tokens):
            dist.barrier()
            if step == 1:
                wire.messages = wire.bytes = 0          # from here on, count single tokens only
            began = time.perf_counter()
            if part.first:
                x = part.w['model.embed_tokens.weight'][new]
            else:
                x = torch.empty(len(new), cfg['hidden_size'])
                dist.recv(x, rank - 1)
            x = part.run(x, start, wire)
            if not part.last:
                x = x.contiguous()
                wire.note(x)
                dist.send(x, rank + 1)
            token = torch.zeros(1, dtype=torch.long)
            if part.last:
                h = part.norm(x[-1], 'model.norm.weight')
                token[0] = (part.w['model.embed_tokens.weight'] @ h).argmax()
            if args.way == 'layers' and size > 1:
                if part.last:
                    wire.note(token)
                dist.broadcast(token, size - 1)         # the first worker needs the new token
            times.append(time.perf_counter() - began)
            start, new = start + len(new), [int(token)]
            if new[0] == cfg['eos_token_id']:
                break
            answer += new
    after = max(1, len(times) - 1)
    notes = sum(k.numel() + v.numel() for k, v in part.notes.values()) * 2 // start
    mine = torch.tensor([part.count, len(part.layers), notes, wire.messages, wire.bytes], dtype=torch.long)
    everyone = [torch.zeros_like(mine) for _ in range(size)]
    dist.all_gather(everyone, mine)
    if rank == 0:
        out.put(dict(answer=words.decode(answer), prompt=prompt, after=after, parts=[x.tolist() for x in everyone],
                     ms=1000 * sorted(times[1:] or times)[len(times[1:] or times) // 2]))
    dist.barrier()
    dist.destroy_process_group()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('way', choices=['whole', 'tensor', 'layers'])
    p.add_argument('workers', type=int, nargs='?', default=1)
    p.add_argument('--delay', type=float, default=0, help='extra milliseconds for each message, to imitate a slow wire')
    p.add_argument('--tokens', type=int, default=40)
    p.add_argument('--question', default='What is the capital of France?')
    args = p.parse_args()
    cfg = json.load(open(folder() + '/config.json'))
    if args.way == 'whole':
        args.workers = 1
    if not 1 <= args.workers <= 8:
        raise SystemExit('Choose 1 to 8 workers.')
    if args.way == 'tensor':
        for what, name in (('attention heads', 'num_attention_heads'), ('key and value heads', 'num_key_value_heads'), ('columns in the feed-forward part', 'intermediate_size')):
            if cfg[name] % args.workers:
                raise SystemExit(f'Impossible: {cfg[name]} {what} cannot be shared equally by {args.workers} workers.')
    out = mp.get_context('spawn').SimpleQueue()
    running = mp.spawn(worker, (args, out), nprocs=args.workers, join=False)
    while not running.join():
        pass
    r = out.get()
    print('Answer:', r['answer'])
    total = sum(x.numel() for x in Part(folder(), cfg, 'whole', 0, 1).w.values())
    print(f'\nworker   layers   weights it holds   notes per token')
    for n, (count, layers, notes, _, _) in enumerate(r['parts'], 1):
        print(f'{n:>6}   {layers:>6}   {count * 2 / 1e6:>7.0f} MB {100 * count / total:>4.0f}%   {notes:>9,} bytes')
    # In an all-reduce every worker takes part in the same message, so count it once.
    messages = r['parts'][0][3] if args.way == 'tensor' else sum(x[3] for x in r['parts'])
    size = r['parts'][0][4] if args.way == 'tensor' else sum(x[4] for x in r['parts'])
    print(f'\nFor one new token:  {messages / r["after"]:.0f} messages, {size / r["after"]:,.0f} bytes, {r["ms"]:.0f} ms')


if __name__ == '__main__':
    main()
