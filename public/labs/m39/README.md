# A crowded server

Guided exercise

## Objective

Watch how an engine with too little memory pushes guests out, and find out which setting helps, and what it costs.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free processor time. Stop other containers and practice clusters first.
- All files of this lab in one folder. The scripts save their results in a folder called results.
- An internet connection for the first start. The model of the first lab is used again if you kept it.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free.

**Expected results**

- You have seen a text stand still, and then go on where it stopped.
- You can explain each line of the picture with a rule of the scheduler.
- You know what happens with fewer places and with more memory, in numbers.
- You know the fixed part of a step on your computer, and the part for each guest.

## Setup

1. Start a server with memory for only 11 blocks of notes. The log line shows 12, because vLLM keeps one for itself.

   ```bash
   bash start.sh 64M
   ```

## Diagnose

1. Send eight guests, one after the other. Look for the lines with - signs.

   ```bash
   python3 pressure.py run crowded
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Allow only four guests at the same time, and send the same guests again.

   ```bash
   (
     set -euo pipefail
     bash start.sh 64M --max-num-seqs 4
     python3 pressure.py run places
   )
   ```

2. Now take the limit away and give the server twice the memory.

   ```bash
   (
     set -euo pipefail
     bash start.sh 128M
     python3 pressure.py run memory
   )
   ```

3. Put the three results next to each other. Which one would you choose for a chat, and which one for a job at night?

   ```bash
   python3 pressure.py compare crowded places memory
   ```

4. Measure how long one step takes with 1, 2, 4, 8 and 16 guests.

   ```bash
   python3 steps.py
   ```

</details>

## Verify

1. Check that guests were pushed out in the first test, and that nobody has lost a single token.

   ```bash
   (
     set -euo pipefail
     python3 pressure.py compare crowded | grep -E 'Guests pushed out +[1-9]'
     python3 pressure.py compare crowded places memory | grep -E 'all tokens +8.0 +8.0 +8.0'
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

- [vLLM: Optimization and tuning](https://docs.vllm.ai/en/stable/configuration/optimization/)
- [vLLM: Engine arguments](https://docs.vllm.ai/en/stable/configuration/engine_args/)
