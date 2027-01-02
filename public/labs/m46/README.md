# Four plans for three crowds

Guided exercise

## Objective

Put the real llm-d router in front of four simulated model servers, send the same guests through four plans, and find the moment when the server with the cache is too busy.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with python3. To open the bundle you also need unzip.
- Docker. All containers together need less than 1 GB of memory, and the images are about 450 MB.
- Port 8081 on your computer must be free.
- This lab uses a simulator. No model runs, and the speeds of the servers are settings: 2,000 tokens read per second, 100 written per second for each guest, and 2 guests at a time. The gateway and the picker are the real ones.

**Initial state**

No containers of this lab exist.

**Expected results**

- With shared texts, the cache plan brings the wait of half of the guests close to zero.
- With one famous text, the same plan makes them wait for many seconds, although its hit rate is high.
- One plan keeps its promise for all three crowds, and you can say why.

## Setup

1. Start four servers, the gateway and the picker. At first, every request goes to a random server.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Send two crowds. In the first, every guest brings a new text. In the second, the guests share eight long texts.

   ```bash
   python3 traffic.py new repeat
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Change the plan: each request goes to the server with the fewest open requests. Which crowd gains?

   ```bash
   (
     set -euo pipefail
     cat plan-queue.yaml
     bash route.sh queue
     python3 traffic.py new repeat
   )
   ```

2. Now choose the server that knows most of the text, and look at nothing else.

   ```bash
   (
     set -euo pipefail
     cat plan-cache.yaml
     bash route.sh cache
     python3 traffic.py new repeat
   )
   ```

3. One text becomes famous. Nine of ten guests want it. Compare the hit rate with the wait.

   ```bash
   (
     set -euo pipefail
     python3 traffic.py rush
     bash route.sh queue
     python3 traffic.py rush
   )
   ```

4. Use both: stay with the servers that know the text, until the wait there is too long.

   ```bash
   (
     set -euo pipefail
     cat plan-both.yaml
     bash route.sh both
     python3 traffic.py rush
   )
   ```

</details>

## Verify

1. Send all three crowds through this plan. It has to keep a promise for each of them.

   ```bash
   python3 traffic.py exam
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the containers and their network. To delete the images too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [llm-d Router: Architecture and configuration](https://github.com/llm-d/llm-d-router/blob/v1.1.0/docs/architecture.md)
- [llm-d: Without Kubernetes](https://github.com/llm-d/llm-d/tree/v1.1.0/guides/no-kubernetes-deployment)
- [llm-d inference simulator](https://github.com/llm-d/llm-d-inference-sim)
