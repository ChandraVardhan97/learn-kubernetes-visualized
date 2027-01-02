# One pool against two

Guided exercise

## Objective

Carry the KV cache of a real model from one server to another, and measure for two crowds whether it pays to let one server read and the other one write.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Docker with 4 processor cores and at least 4 GB of memory. Each server gets 2 cores. Stop other containers and practice clusters first.
- Ports 8001 and 8002 on your computer must be free.
- An internet connection for the first start. The image and the model of the lab with two engines are used again if you kept them.
- This is a real model on your processor. Its notes travel through a shared folder, and not through a network card, so this road is better than most real ones.

**Initial state**

The containers kv-first and kv-second do not exist.

**Expected results**

- The second server continues from the notes of the first, and its answer is the same, word for word.
- With long texts, splitting makes the longest pause several times shorter.
- With short questions only, the same split makes the whole system slower.

## Setup

1. Start two equal servers with the same model.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Carry the notes by hand once. The first server reads, and the second one answers.

   ```bash
   python3 share.py move
   ```

2. Both servers do everything. Four guests chat, and every four seconds a long text comes in.

   ```bash
   python3 share.py texts together
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Split the work. First, every prompt goes to the reader. What happens to the first word in the chats?

   ```bash
   python3 share.py texts split
   ```

2. Add the rule: only prompts with more than 100 words go to the reader.

   ```bash
   python3 share.py texts rule
   ```

3. Now send only chats, to equal servers and to the split ones. Compare the tokens per second.

   ```bash
   (
     set -euo pipefail
     python3 share.py chat together
     python3 share.py chat rule
   )
   ```

4. Give the equal servers a fair chance: let them read in small pieces. Compare this with the split system.

   ```bash
   (
     set -euo pipefail
     bash start.sh small
     python3 share.py texts together --name small
   )
   ```

</details>

## Verify

1. Put your measurements side by side.

   ```bash
   python3 share.py verdict
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the servers and the notes. To delete the model and the image too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [llama.cpp server: Save and restore the cache of a slot](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)
- [llm-d: Disaggregated serving](https://github.com/llm-d/llm-d/blob/v1.1.0/docs/architecture/disaggregation/pd-disaggregation.md)
