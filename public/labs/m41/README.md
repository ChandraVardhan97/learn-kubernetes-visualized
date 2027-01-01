# Three ways to do less work

Guided exercise

## Objective

Try prefix caching, smaller weights and speculative decoding on the same model, and find out what each one brings and what it costs.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- About 3 GB of free disk space more than for the other labs, for the image of llama.cpp and the smaller models. If you did the lab about formats, the image is already there.
- Enough free processor time. Stop other containers and practice clusters first.
- An internet connection for the first start.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free.

**Expected results**

- One moved line in the prompt makes the wait for the first token much shorter.
- You know the speed and the quality of the same model with 16, 8 and 4 bits.
- You have seen guesses that make one job faster and another one slower.
- You can say which of the three you would use for a chat, and why.

## Setup

1. Start vLLM as you know it.

   ```bash
   bash start.sh plain
   ```

## Diagnose

1. Run four typical jobs: a conversation, a copy, a change in some code, and a story. In the conversation, each prompt begins with the time.

   ```bash
   python3 jobs.py run first
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Change 1: put the time at the end of the prompt. Compare the first two lines.

   ```bash
   (
     set -euo pipefail
     python3 jobs.py run last --clock last
     python3 jobs.py compare first last
   )
   ```

2. Change 2: smaller weights. The first start makes the files, which takes a minute or two.

   ```bash
   (
     set -euo pipefail
     for bits in 16bit 8bit 4bit; do
       bash start.sh "$bits"
       python3 jobs.py run "$bits" --clock last
       python3 quality.py test "$bits" --show 1
     done
     python3 jobs.py compare 16bit 8bit 4bit
   )
   ```

3. Did the answers get worse? Compare in pairs.

   ```bash
   (
     set -euo pipefail
     python3 quality.py compare 16bit 8bit
     python3 quality.py compare 16bit 4bit
   )
   ```

4. Change 3: let vLLM guess. Look at the last three lines.

   ```bash
   (
     set -euo pipefail
     bash start.sh guess
     python3 jobs.py run guess --clock last
     python3 jobs.py compare last guess
   )
   ```

5. And with eight guests at the same time? Measure with guesses, and then without.

   ```bash
   (
     set -euo pipefail
     python3 load.py run guess --guests 8 --rounds 1
     bash start.sh plain
     python3 load.py run plain --guests 8 --rounds 1
     python3 load.py compare plain guess
   )
   ```

</details>

## Verify

1. Check that the moved line has brought back old notes, and that all other results are saved.

   ```bash
   (
     set -euo pipefail
     python3 jobs.py compare first last | grep -E 'reused, % +0.00 +[5-9][0-9]'
     python3 jobs.py compare 16bit 8bit 4bit guess | grep -F 'Tell a story'
     python3 quality.py compare 16bit 4bit | grep -F 'got worse'
     python3 load.py compare plain guess | grep -F 'All tokens per second'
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

- [vLLM: Automatic prefix caching](https://docs.vllm.ai/en/stable/features/automatic_prefix_caching/)
- [vLLM: Speculative decoding](https://docs.vllm.ai/en/stable/features/speculative_decoding/)
- [llama.cpp: Quantize](https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md)
