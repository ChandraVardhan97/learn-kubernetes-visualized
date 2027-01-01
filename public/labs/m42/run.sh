#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
for engine in vllm llama llama-8bit; do
  bash start.sh "$engine"
  python3 load.py run "$engine-1" --guests 1 --rounds 1
  python3 load.py run "$engine-8" --guests 8 --rounds 1
  if [ "$engine" != llama-8bit ]; then
    python3 form.py
    python3 form.py --schema
  fi
done
python3 load.py compare vllm-1 llama-1
python3 load.py compare vllm-8 llama-8
python3 load.py compare vllm-1 llama-8bit-1
python3 load.py compare vllm-8 llama-8bit-8
