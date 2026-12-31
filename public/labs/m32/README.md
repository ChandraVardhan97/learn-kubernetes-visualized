# Ask a model on your own laptop

Guided exercise

## Objective

Start a model server, ask it a question, watch the answer arrive piece by piece, and find out what the server remembers about you.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory. Stop other containers and practice clusters first, because a busy computer can need minutes for one answer.
- All files of this lab in one folder. The scripts use each other.
- An internet connection for the first start.

**Initial state**

No model server is running, and nothing uses port 8000 on your computer.

**Expected results**

- The server answers on 127.0.0.1:8000, and only programs on your own computer can reach it.
- You have seen the same answer twice: once in one piece, and once while it was being written.
- You can say why the model does not know the menu of the Mango Tree.
- You know what the server writes in its log, and what it leaves out.

## Setup

1. Start the server. The first time, it downloads the program and the model, about 3 GB together. This can take 5 to 15 minutes. Later starts skip the downloads. At the end, the script sends one short question, because the first answer after a start is always slow.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Ask Docker which door the server uses, and ask the server which model it has.

   ```bash
   (
     set -euo pipefail
     docker port kv-model
     curl -s http://127.0.0.1:8000/v1/models | python3 -m json.tool
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Send the question in question.json, and wait for the whole answer. The screen stays empty until it is complete.

   ```bash
   curl -s http://127.0.0.1:8000/v1/chat/completions -H 'Content-Type: application/json' -d @question.json | python3 -m json.tool --no-ensure-ascii
   ```

2. Ask the same question again, and print each piece as soon as it is there.

   ```bash
   python3 ask.py 'What does a waiter do? Answer in one sentence.'
   ```

3. Now ask for something that this model cannot know. The answer stops in the middle of a sentence, because ask.py allows 60 tokens at most. The model may invent a menu instead of saying that it does not know.

   ```bash
   python3 ask.py 'What is on the menu at the Mango Tree restaurant today?'
   ```

4. Look for your question in the log of the server.

   ```bash
   (
     set -euo pipefail
     docker logs --tail 5 kv-model
     docker logs kv-model 2>&1 | grep -i waiter || echo 'Your question is not in the log.'
   )
   ```

</details>

## Verify

1. Check that the server answers, and that its door is open to your own computer only.

   ```bash
   (
     set -euo pipefail
     curl -sf http://127.0.0.1:8000/v1/models | grep -F '"id":"HuggingFaceTB/SmolLM2-360M-Instruct"'
     python3 ask.py 'What does a waiter do? Answer in one sentence.' | grep -F 'First piece after'
     docker port kv-model | grep -Fx '8000/tcp -> 127.0.0.1:8000'
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Stop the server. The model stays on your disk, so the next lab starts faster. To delete the downloads too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [vLLM: Online serving](https://docs.vllm.ai/en/stable/serving/online_serving/)
- [vLLM: Installation on a CPU](https://docs.vllm.ai/en/stable/getting_started/installation/cpu.html)
- [Model card: SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct)
- [Docker: Port publishing](https://docs.docker.com/engine/network/port-publishing/)
