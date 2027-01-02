"""Plans how to cut a model over several GPUs. Runs on your computer and needs only Python.

It calculates, it does not measure. The sums are the same as in the calculator of the course:
92% of each GPU may be used, and 1 GB of that is working space for the engine.
"""
import argparse

# billions of weights, layers, hidden size, attention heads, key and value heads, size of one head
MODELS = {
    'llama-70b': (70.6, 80, 8192, 64, 8, 128),
    'qwen3-32b': (32.8, 64, 5120, 64, 8, 128),
    'qwen3-235b': (235.1, 94, 4096, 64, 4, 128),
}
GPUS = {'l4': 24, 'a100': 80, 'h100': 80, 'h200': 141}


def plan(model, gpu, size, guest, tensor, layers):
    weights, depth, hidden, heads, kv, head = MODELS[model]
    if heads % tensor:
        return f'impossible, {heads} heads cannot be shared by {tensor}'
    if max(kv, tensor) % min(kv, tensor):
        return f'impossible, {kv} key and value heads and {tensor} GPUs do not fit together'
    deepest = -(-depth // layers)                                   # the GPU with the most layers decides
    each = weights * size * deepest / depth / tensor                # GB
    kept = max(1, kv // tensor)                                     # a head cannot be cut, only copied
    notes = 2 * deepest * kept * head * 2                           # bytes per token on one GPU
    free = GPUS[gpu] * 0.92 - 1 - each
    if free <= 0:
        return f'{each:>7.1f} GB   does not fit'
    guests = int(free * 1e9 // (notes * guest))
    extra = '   notes stored twice or more' if tensor > kv else ''
    messages = (2 * depth if tensor > 1 else 0) + (layers if layers > 1 else 0)
    return f'{each:>7.1f} GB   {guests:>6}   {messages:>8}{extra}'


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('model', choices=MODELS)
    p.add_argument('--gpu', choices=GPUS, default='h100')
    p.add_argument('--bits', type=int, choices=[4, 8, 16], default=16)
    p.add_argument('--guest', type=int, default=4000, help='tokens of one guest, question and answer together')
    p.add_argument('--gpus', type=int, nargs='+', default=[1, 2, 4, 8])
    args = p.parse_args()
    print(f'{args.model} with {args.bits} bits on {args.gpu} ({GPUS[args.gpu]} GB), {args.guest:,} tokens per guest\n')
    print('GPUs   tensor x layers   weights each   guests   messages per token')
    for total in args.gpus:
        for tensor in [n for n in range(total, 0, -1) if total % n == 0]:
            print(f'{total:>4}   {f"{tensor} x {total // tensor}":^15}   {plan(args.model, args.gpu, args.bits / 8, args.guest, tensor, total // tensor)}')


if __name__ == '__main__':
    main()
