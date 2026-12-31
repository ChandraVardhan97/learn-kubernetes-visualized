# Measure what your guests feel

Guided exercise

## Objective

Take single requests apart, use old notes again, switch the KV cache off, and find out how many guests your server can keep happy.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory and processor time. Stop other containers and practice clusters first, or your numbers will jump.
- All files of this lab in one folder. The scripts use each other.
- An internet connection for the first start. The model of the first lab is used again if you kept it.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free.

**Expected results**

- You know the reading speed and the writing speed of your own server.
- You have seen a first token that came much earlier, because the server used old notes.
- You know how much longer an answer takes without the KV cache.
- You can say how many guests your server can serve within a limit that you have set for the p95 of the first token.

## Setup

1. Start the model server, and write down how long the cold start takes.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Take one request apart. Compare the total time with the formula.

   ```bash
   python3 measure.py one
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Send longer and longer prompts. Which of the two times grows?

   ```bash
   python3 measure.py prompts
   ```

2. Send a long prompt again, with a change at the end and with a change at the start.

   ```bash
   python3 measure.py reuse
   ```

3. Write the same answer with the KV cache and without it.

   ```bash
   python3 measure.py nocache
   ```

4. Let one guest read an answer while another one sends a long prompt.

   ```bash
   python3 measure.py disturb
   ```

5. Run the shared workload with 1, 2, 4 and 8 guests at the same time. This takes one to five minutes. Then choose the highest number of guests that you would promise.

   ```bash
   python3 measure.py guests
   ```

</details>

## Verify

1. Check that the formula works and that the server finds its old notes.

   ```bash
   (
     set -euo pipefail
     python3 measure.py one | grep -F 'By the formula'
     python3 measure.py reuse | grep -F 'The same again' | grep -F ' 1664 '
     python3 measure.py nocache --tokens 8 | grep -F 'times as long'
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the server. The model stays on your disk for the next lab. To delete everything, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [vLLM: Benchmark CLI](https://docs.vllm.ai/en/stable/benchmarking/cli/)
- [vLLM: Automatic prefix caching](https://docs.vllm.ai/en/stable/design/prefix_caching/)
- [vLLM: Metrics](https://docs.vllm.ai/en/stable/design/metrics/)
