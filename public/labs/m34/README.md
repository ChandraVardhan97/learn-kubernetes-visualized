# Train your own tiny model

Guided exercise

## Objective

Train a model from nothing on the menu of the Mango Tree, teach it to answer questions, and find out what it forgets on the way.

## Requirements & expected results

**Requirements**

- Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Bash with curl and python3. To open the bundle you also need unzip.
- Enough free memory and processor time. Stop other containers and practice clusters first, because training uses the whole processor.
- All files of this lab in one folder. The scripts use each other.
- The downloads of the first model lab, or an internet connection. This lab uses only the program from that image. It downloads no model.

**Initial state**

No container called kv-model exists.

**Expected results**

- You have seen the loss fall from 4.2 to about 0.2, and random letters turn into sentences.
- You can say why a model that knows a price cannot answer a question about it.
- You have compared two ways of fine-tuning on dishes that no example ever showed.
- You have an example of an answer that sounds right and is wrong.

## Setup

1. Start an empty container with PyTorch in it. It has no network, so you can be sure that nothing is downloaded or sent.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Look at the text that the model will learn from, and at the questions for later.

   ```bash
   bash tiny.sh text
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Train a new model. This takes one to three minutes. Watch the loss, and what the model writes.

   ```bash
   bash tiny.sh train
   ```

2. Ask for the same price twice: once as a sentence to finish, and once as a question.

   ```bash
   (
     set -euo pipefail
     bash tiny.sh write 'The lemon soup costs'
     bash tiny.sh ask lemon soup
     bash tiny.sh test
   )
   ```

3. Go on with the training, now with questions and answers only. The examples never ask for the lemon soup.

   ```bash
   (
     set -euo pipefail
     bash tiny.sh teach
     bash tiny.sh ask lemon soup --model chat
     bash tiny.sh test --model chat
   )
   ```

4. Take the raw model again, and train it with half old sentences and half questions.

   ```bash
   (
     set -euo pipefail
     bash tiny.sh teach --mix
     bash tiny.sh ask lemon soup --model mixed
     bash tiny.sh test --model mixed
   )
   ```

5. Ask your best model for something that is not on the menu.

   ```bash
   bash tiny.sh ask mango pizza --model mixed
   ```

</details>

## Verify

1. Check that the raw model knows the menu, and that the mixed model can also answer questions about it.

   ```bash
   (
     set -euo pipefail
     bash tiny.sh test | grep -E 'plain sentence: +(2[6-9]|3[0-2]) of 32'
     bash tiny.sh test --model mixed | grep -E 'dish was in the example questions: +2[0-4] of 24'
     bash tiny.sh test --model mixed | grep -E 'dish was not in them: +[5-8] of 8'
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the container and your three models. The image stays on your disk for the next lab. To delete the downloads too, run bash cleanup.sh --all.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [PyTorch: Optimizing model parameters](https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html)
- [PyTorch: Cross-entropy loss](https://docs.pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html)
- [Paper: SmolLM2, how our small model was made](https://arxiv.org/abs/2502.02737)
