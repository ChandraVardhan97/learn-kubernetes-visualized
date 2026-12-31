# Change the settings, explain the answer

Guided exercise

## Objective

See how your text is cut, read what the model really gets, and change one setting at a time until you can say why the answer changed.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory. Stop other containers and practice clusters first, because a busy computer can need minutes for one answer.
- All files of this lab in one folder. The scripts use each other.
- The downloads of the first model lab, or an internet connection. This lab uses the same server and the same model.

**Initial state**

No model server is running, and nothing uses port 8000 on your computer.

**Expected results**

- You have seen that the same sentence costs 9 tokens in English and 100 in Telugu.
- You can point at the text that the server adds to your question.
- You can predict what happens to the draws when you change temperature or top_p.
- You can name three reasons why an answer ends.

## Setup

1. Start the server. If you did the first model lab and kept the downloads, there is nothing to download now.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Cut the same sentence twice, in English and in Telugu. Then cut a sum, and ask the model for the result.

   ```bash
   (
     set -euo pipefail
     python3 look.py tokens 'The Mango Tree serves biryani.'
     python3 look.py tokens 'మామిడి చెట్టు బిర్యానీ వడ్డిస్తుంది.'
     python3 look.py tokens '1234 + 4321'
     python3 look.py ask 'What is 1234 + 4321? Answer with the number only.'
   )
   ```

2. Read the complete text that the model gets for a short question. Then give it your own system message.

   ```bash
   (
     set -euo pipefail
     python3 look.py prompt 'What does a waiter do?'
     python3 look.py prompt 'What does a waiter do?' --system 'You are the helper of the Mango Tree.'
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Let the model pick only the first token of an answer, 50 times, with three temperatures.

   ```bash
   (
     set -euo pipefail
     python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 0.5
     python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1
     python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 2
   )
   ```

2. Keep temperature 1, and allow only the top half of the probability.

   ```bash
   python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1 --top-p 0.5
   ```

3. End an answer in three ways: the model stops, your text stops it, and the limit stops it.

   ```bash
   (
     set -euo pipefail
     python3 look.py ask 'List five dishes, one per line, numbered.'
     python3 look.py ask 'List five dishes, one per line, numbered.' --stop '4.'
     python3 look.py ask 'What does a waiter do? Answer in one sentence.' --max-tokens 8
   )
   ```

4. Tell the server to ignore the stop token, and see what the model writes after its answer.

   ```bash
   python3 look.py ask 'What does a waiter do? Answer in one sentence.' --ignore-eos
   ```

</details>

## Verify

1. Check that the settings do what you expect.

   ```bash
   (
     set -euo pipefail
     python3 look.py tokens 'The Mango Tree serves biryani.' | grep -F ' 9 tokens'
     python3 look.py prompt 'What does a waiter do?' | grep -F 'You are a helpful AI assistant named SmolLM'
     python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1 --top-p 0.1 | grep -F '1 different first tokens in 50 draws'
     python3 look.py ask 'List five dishes, one per line, numbered.' --stop '4.' | grep -F 'stop_reason: 4.'
     python3 look.py ask 'What does a waiter do? Answer in one sentence.' --max-tokens 8 | grep -F 'finish_reason: length'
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
- [vLLM: Sampling parameters](https://docs.vllm.ai/en/stable/api/vllm/sampling_params/)
- [Hugging Face: Chat templates](https://huggingface.co/docs/transformers/chat_templating)
