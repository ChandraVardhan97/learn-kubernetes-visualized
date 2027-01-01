# Build a tiny engine

Guided exercise

## Objective

Turn a terribly slow engine into a good one, in three small steps, and let it race against vLLM.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- A text editor, and a little knowledge of Python. You do not need to install PyTorch, because it runs in the container.
- All files of this lab in one folder.
- An internet connection for the first start. The model of the first lab is used again if you kept it.

**Initial state**

No container called kv-model exists, and port 8000 on your computer is free. The file engine.py works, but it is slow and has three gaps.

**Expected results**

- Your engine reads each token only once.
- Short answers do not wait for long ones, and no step is bigger than its budget.
- A second question about the same menu does not read the menu again.
- The measuring tool of the first Intermediate lab works with your engine.

## Setup

1. Start the workshop, a container with Python and PyTorch.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Test the engine as it is. It writes good sentences, and all three parts say "not yet". This takes a minute or two.

   ```bash
   bash engine.sh 1 2 3 || true
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Open engine.py in your editor, and look for YOUR TURN. Change new_tokens() for part 1, plan() for part 2, and remember() and look_up() for part 3. After each part, run its test, for example: bash engine.sh 1

2. Compare your code with ours. This prints the lines that differ.

   ```bash
   diff engine.py engine_solution.py || true
   ```

3. To go on with our version, use these lines. Yours is kept as my_engine.py.

   ```bash
   (
     set -euo pipefail
     [ -f my_engine.py ] || cp engine.py my_engine.py
     cp engine_solution.py engine.py
     bash engine.sh 1 2 3
   )
   ```

4. Open the door, and ask your engine a question.

   ```bash
   (
     set -euo pipefail
     bash engine.sh serve
     curl -s http://127.0.0.1:8000/v1/chat/completions -H 'Content-Type: application/json' \
       -d '{"messages":[{"role":"user","content":"What goes well with lentil soup?"}],"max_tokens":30}'
   )
   ```

5. Measure it with the tool that you used for vLLM. This takes one to four minutes.

   ```bash
   python3 load.py run tiny --rounds 1
   ```

</details>

## Verify

1. Check that all three parts work.

   ```bash
   bash engine.sh 1 2 3 | grep -F 'All tested parts work.'
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the container. Your files stay in this folder. The model stays on your disk for the next lab. To delete the downloads too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [nano-vllm: A small engine to read](https://github.com/GeeeekExplorer/nano-vllm)
- [safetensors: The format](https://github.com/huggingface/safetensors)
