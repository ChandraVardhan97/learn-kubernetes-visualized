# Will it fit?

Guided exercise

## Objective

Work out the memory for three models on three GPUs, then check your sum with a real server that is almost too small.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory and processor time. Stop other containers and practice clusters first.
- All files of this lab in one folder. The scripts use each other.
- An internet connection for the first start. The model of the first lab is used again if you kept it.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free.

**Expected results**

- You can work out how many guests a GPU can serve, from two files and a data sheet.
- You have compared your sum with the log of a real server.
- You have seen a guest who was pushed out, and a server that refused to start.
- You know which numbers show that the memory for notes is full.

## Setup

1. Look at the four numbers from the config of each model, and at what one token of notes costs. This needs no server.

   ```bash
   python3 fit.py models
   ```

## Diagnose

1. How many guests with 4,000 tokens fit? Compare three models on three GPUs, in 16 bits and in 8 bits.

   ```bash
   (
     set -euo pipefail
     python3 fit.py table
     python3 fit.py table --bits 8
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Write down the complete sum for one model. Then try to make room for more guests.

   ```bash
   (
     set -euo pipefail
     python3 fit.py one --model Qwen3-32B --gpu H100
     python3 fit.py one --model Qwen3-32B --gpu H100 --bits 8
   )
   ```

2. Do the same sum for the server of this lab. It gets only 64 MiB for its notes.

   ```bash
   python3 fit.py lab --cache 64
   ```

3. Start this server, and compare the last line with your sum.

   ```bash
   bash start.sh 64M
   ```

4. Send as many guests as the sum allows. Then send one more, and then twice as many.

   ```bash
   (
     set -euo pipefail
     python3 fill.py 2
     python3 fill.py 3
     python3 fill.py 6
   )
   ```

5. Make the cache so small that the server refuses to start, and read its reason.

   ```bash
   bash start.sh 16M || true
   ```

6. Work out the sum for 128 MiB, then start the server and test your answer.

   ```bash
   (
     set -euo pipefail
     python3 fit.py lab --cache 128
     bash start.sh 128M
     python3 fill.py 6
   )
   ```

</details>

## Verify

1. Check that the sum and the server agree, and that nobody is pushed out.

   ```bash
   (
     set -euo pipefail
     python3 fit.py lab --cache 128 | grep -F 'Room for 6 guests'
     docker logs kv-model 2>&1 | grep -F 'KV cache size: 3,200 tokens'
     python3 fill.py 6 | grep -F 'Guests pushed out: 0'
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

- [vLLM: Conserving memory](https://docs.vllm.ai/en/stable/configuration/conserving_memory/)
- [vLLM: Optimization and tuning](https://docs.vllm.ai/en/stable/configuration/optimization/)
- [NVIDIA H100: specifications](https://www.nvidia.com/en-us/data-center/h100/)
