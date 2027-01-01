# The same guests, two engines

Guided exercise

## Objective

Serve the same model with vLLM and with llama.cpp, compare them with one guest and with eight, and make both of them answer in a format that a program can read.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- About 3 GB of free disk space for the image of llama.cpp. If you did the lab before this one, everything is already there.
- Enough free processor time. Stop other containers and practice clusters first.
- An internet connection for the first start.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free.

**Expected results**

- The same test programs work with both engines, because both speak the same API.
- You know which engine is better for one guest and which one for eight, on your computer.
- With a schema, all 24 answers can be read by a program. Without it, many cannot.
- You have seen an answer in the perfect format that is completely invented.

## Setup

1. Start vLLM.

   ```bash
   bash start.sh vllm
   ```

## Diagnose

1. Measure with one guest, and then with eight.

   ```bash
   (
     set -euo pipefail
     python3 load.py run vllm-1 --guests 1 --rounds 1
     python3 load.py run vllm-8 --guests 8 --rounds 1
   )
   ```

2. Ask for 24 orders as JSON. First just ask, and then let the engine enforce a schema.

   ```bash
   (
     set -euo pipefail
     python3 form.py
     python3 form.py --schema
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Change the engine. The model, the address and all test programs stay the same.

   ```bash
   (
     set -euo pipefail
     bash start.sh llama
     python3 load.py run llama-1 --guests 1 --rounds 1
     python3 load.py run llama-8 --guests 8 --rounds 1
   )
   ```

2. Does the schema work here too?

   ```bash
   (
     set -euo pipefail
     python3 form.py
     python3 form.py --schema
   )
   ```

3. Compare the engines with the same weights.

   ```bash
   (
     set -euo pipefail
     python3 load.py compare vllm-1 llama-1
     python3 load.py compare vllm-8 llama-8
   )
   ```

4. This engine is made for small formats. Give it the weights with 8 bits.

   ```bash
   (
     set -euo pipefail
     bash start.sh llama-8bit
     python3 load.py run llama-8bit-1 --guests 1 --rounds 1
     python3 load.py run llama-8bit-8 --guests 8 --rounds 1
     python3 load.py compare vllm-1 llama-8bit-1
     python3 load.py compare vllm-8 llama-8bit-8
   )
   ```

</details>

## Verify

1. Check that all comparisons are saved, and that the schema works.

   ```bash
   (
     set -euo pipefail
     python3 load.py compare vllm-1 llama-1 | grep -F 'All tokens per second'
     python3 load.py compare vllm-8 llama-8 | grep -F 'All tokens per second'
     python3 load.py compare vllm-8 llama-8bit-8 | grep -F 'All tokens per second'
     python3 form.py --schema | grep -F 'can use it   24 of 24'
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the server. The models stay on your disk for the next lab. To delete everything, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [vLLM: Structured outputs](https://docs.vllm.ai/en/stable/features/structured_outputs/)
- [llama.cpp: HTTP server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)
- [JSON Schema](https://json-schema.org/learn/getting-started-step-by-step)
