# Find out what your server can promise

Guided exercise

## Objective

Raise the load until the promise breaks, find out what is wrong with three slow servers, test the quality of the answers, and save a baseline.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory and processor time. Stop other containers and practice clusters first, or your numbers will jump.
- All files of this lab in one folder. The scripts use each other and save their results in a folder called results.
- An internet connection for the first start. The model of the first lab is used again if you kept it.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free.

**Expected results**

- You have seen one server give three very different results, because the tests were different.
- You know the load at which your server gives the most good answers.
- You know what is wrong with the servers a, b and c, and which numbers told you.
- You can say if a shorter menu makes the answers worse, or if it was only luck.

## Setup

1. Start a healthy model server.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Test it in three ways. Which line would you put into a report?

   ```bash
   python3 load.py lie
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Raise the load step by step. This takes two to eight minutes. Look for the best value in the last column.

   ```bash
   python3 load.py sweep
   ```

2. Measure the shared workload twice and compare. Nothing was changed between the two runs.

   ```bash
   (
     set -euo pipefail
     python3 load.py run baseline
     python3 load.py run again
     python3 load.py compare baseline again
   )
   ```

3. Ask 60 questions with a long menu and with a short one, and compare in pairs.

   ```bash
   (
     set -euo pipefail
     python3 quality.py test long
     python3 quality.py test short --menu short
     python3 quality.py compare long short
   )
   ```

4. Look at the healthy server from the inside, with eight guests.

   ```bash
   python3 metrics.py
   ```

5. Now the three sick ones. Write down what you think limits each of them, then look into start.sh.

   ```bash
   (
     set -euo pipefail
     for server in a b c; do
       echo "== Server $server"
       bash start.sh "$server"
       python3 metrics.py
     done
   )
   ```

</details>

## Verify

1. Check that your baseline is saved, and that server c works through its small steps.

   ```bash
   (
     set -euo pipefail
     ls results/baseline.json
     python3 quality.py compare long short | grep -F 'got worse'
     python3 metrics.py | grep -F 'tokens in one step'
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

- [vLLM: vllm bench serve](https://docs.vllm.ai/en/stable/cli/bench/serve/)
- [vLLM: Production metrics](https://docs.vllm.ai/en/stable/usage/metrics/)
- [GuideLLM](https://github.com/vllm-project/guidellm)
