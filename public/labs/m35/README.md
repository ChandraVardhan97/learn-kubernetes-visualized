# Shrink a model until it breaks

Guided exercise

## Objective

Round the weights of a real model to 8, 4, 3, 2 and 1 bits, find the point where it breaks, and train a tiny model that works with three values.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory and processor time. Stop other containers and practice clusters first.
- All files of this lab in one folder. The scripts use each other.
- An internet connection for the first start. The model of the first lab is used again if you kept it.

**Initial state**

No container called kv-model exists.

**Expected results**

- You have seen the same eight weights with 16, 8, 4, 2 and 1 bits.
- You know at how many bits this model loses the capital of France.
- You have real files with 8 and 4 bits, and you can say why they answer faster.
- You can explain why one model with three-valued weights works, and another one does not.

## Setup

1. Start a container with the tools of llama.cpp. The first time, this downloads about 1 GB, and the model with 724 MB if you do not have it yet.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Look at eight real weights, and at what is left of them with fewer bits.

   ```bash
   bash shrink.sh look
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Round all weights of the model to 8 and then to 4 bits. Compare the perplexity and the answers with the original. Lower perplexity is better.

   ```bash
   bash shrink.sh try 16 8 4
   ```

2. Go on to 3, 2 and 1 bits.

   ```bash
   bash shrink.sh try 3 2 1
   ```

3. Make real files with 8 and 4 bits, and measure how fast each of them reads and writes.

   ```bash
   bash shrink.sh make 8 4
   ```

4. Train two tiny models on the menu of the Mango Tree. One is rounded to three values at the end, the other one is trained with them. This takes two to six minutes.

   ```bash
   bash shrink.sh tiny
   ```

</details>

## Verify

1. Check that the model survives 8 bits and breaks at 2, and that your files are there.

   ```bash
   (
     set -euo pipefail
     bash shrink.sh try 8 | grep -F 'The capital of France is Paris'
     if bash shrink.sh try 2 | grep -F 'Paris'; then exit 1; fi
     bash shrink.sh files | grep -F 'model-4bit.gguf'
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the container and the files that you made. The downloads stay on your disk. To delete them too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [llama.cpp: quantize](https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md)
- [llama.cpp: llama-bench](https://github.com/ggml-org/llama.cpp/blob/master/tools/llama-bench/README.md)
- [Paper: The Era of 1-bit LLMs, BitNet b1.58](https://arxiv.org/abs/2402.17764)
