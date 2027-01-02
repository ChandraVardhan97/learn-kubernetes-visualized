# Split a model over five workers

Guided exercise

## Objective

Cut a real model in two ways, count the messages between its parts, slow down the wire, and plan the GPUs for a model that is too big for one.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Docker with at least 4 GB of memory, better 6 GB. Stop other containers and practice clusters first.
- All files of this lab in one folder. The scripts use each other.
- An internet connection for the first start. The model of the first lab is used again if you kept it. You need no graphics card: each worker is a process on your own processor.

**Initial state**

No container called kv-model exists.

**Expected results**

- The whole model and both splits write the same answer.
- You can calculate the number of messages and bytes before you see them.
- You know what a slow wire does to each split, and why.
- You have a plan for Llama 70B, and can say why two GPUs are not enough.

## Setup

1. Start a container with PyTorch. The first time, this downloads the image, and the model with 724 MB if you do not have it yet.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Run the model in one piece. Then try to cut every layer for two workers.

   ```bash
   (
     set -euo pipefail
     bash split.sh whole
     bash split.sh tensor 2 || true
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. 15 heads can be shared by five. Cut every layer into five parts, and compare the memory, the messages and the answer.

   ```bash
   bash split.sh tensor 5
   ```

2. Now cut between the layers.

   ```bash
   bash split.sh layers 5
   ```

3. Make the wire slow: 5 extra milliseconds for each message. Predict both times before you press Enter.

   ```bash
   (
     set -euo pipefail
     bash split.sh tensor 5 --delay 5
     bash split.sh layers 5 --delay 5
   )
   ```

4. Plan a model that you cannot run here. How many H100 does Llama 70B need, with 16 and with 8 bits?

   ```bash
   (
     set -euo pipefail
     python3 plan.py llama-70b
     python3 plan.py llama-70b --bits 8
   )
   ```

5. This model has only 4 heads for keys and values. Look for the best cut for 8 GPUs.

   ```bash
   python3 plan.py qwen3-235b --bits 8 --gpus 4 8
   ```

</details>

## Verify

1. Check that both splits give the same answer, and that the number of messages is what the formula says.

   ```bash
   (
     set -euo pipefail
     bash split.sh tensor 5 | grep -F 'The capital of France is Paris'
     bash split.sh layers 5 | grep -F 'The capital of France is Paris'
     bash split.sh tensor 5 | grep -F '64 messages, 245,760 bytes'
     python3 plan.py llama-70b --gpus 4 | grep -E '4 x 1 .* 113 '
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the container. The downloads stay on your disk for the next lab. To delete them too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [vLLM: Parallelism and scaling](https://docs.vllm.ai/en/v0.34.0/serving/parallelism_scaling/)
- [PyTorch: Distributed communication](https://docs.pytorch.org/docs/stable/distributed.html)
- [Paper: Megatron-LM, tensor parallelism](https://arxiv.org/abs/1909.08053)
