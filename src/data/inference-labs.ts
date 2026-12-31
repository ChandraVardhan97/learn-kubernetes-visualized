import type { Exercise, LabStep } from './lab-format';

// These labs run a model server in Docker. They do not use the practice cluster.
const s = (text: string, command?: string): LabStep => {
  if (!command?.includes('\n')) return { text, command };
  return { text, command: `(\n  set -euo pipefail\n${command.split('\n').map(line => `  ${line}`).join('\n')}\n)` };
};

export const inferenceLabs: Exercise[] = [
  {
    id: 'm32', title: 'Ask a model on your own laptop',
    objective: 'Start a model server, ask it a question, watch the answer arrive piece by piece, and find out what the server remembers about you.',
    requirements: ['Bash with curl and python3. To open the bundle you also need unzip.', 'Enough free memory. Stop other containers and practice clusters first, because a busy computer can need minutes for one answer.', 'All files of this lab in one folder. The scripts use each other.', 'An internet connection for the first start.'],
    initial: 'No model server is running, and nothing uses port 8000 on your computer.',
    expected: [
      'The server answers on 127.0.0.1:8000, and only programs on your own computer can reach it.',
      'You have seen the same answer twice: once in one piece, and once while it was being written.',
      'You can say why the model does not know the menu of the Mango Tree.',
      'You know what the server writes in its log, and what it leaves out.',
    ],
    setup: [s('Start the server. The first time, it downloads the program and the model, about 3 GB together. This can take 5 to 15 minutes. Later starts skip the downloads. At the end, the script sends one short question, because the first answer after a start is always slow.', 'bash start.sh')],
    diagnose: [s('Ask Docker which door the server uses, and ask the server which model it has.', 'docker port kv-model\ncurl -s http://127.0.0.1:8000/v1/models | python3 -m json.tool')],
    solution: [
      s('Send the question in question.json, and wait for the whole answer. The screen stays empty until it is complete.', "curl -s http://127.0.0.1:8000/v1/chat/completions -H 'Content-Type: application/json' -d @question.json | python3 -m json.tool --no-ensure-ascii"),
      s('Ask the same question again, and print each piece as soon as it is there.', "python3 ask.py 'What does a waiter do? Answer in one sentence.'"),
      s('Now ask for something that this model cannot know. The answer stops in the middle of a sentence, because ask.py allows 60 tokens at most. The model may invent a menu instead of saying that it does not know.', "python3 ask.py 'What is on the menu at the Mango Tree restaurant today?'"),
      s('Look for your question in the log of the server.', "docker logs --tail 5 kv-model\ndocker logs kv-model 2>&1 | grep -i waiter || echo 'Your question is not in the log.'"),
    ],
    verify: [s('Check that the server answers, and that its door is open to your own computer only.', "curl -sf http://127.0.0.1:8000/v1/models | grep -F '\"id\":\"HuggingFaceTB/SmolLM2-360M-Instruct\"'\npython3 ask.py 'What does a waiter do? Answer in one sentence.' | grep -F 'First piece after'\ndocker port kv-model | grep -Fx '8000/tcp -> 127.0.0.1:8000'")],
    cleanup: [s('Stop the server. The model stays on your disk, so the next lab starts faster. To delete the downloads too, run bash cleanup.sh --all.', 'bash cleanup.sh')],
    sources: [
      { title: 'vLLM: Online serving', url: 'https://docs.vllm.ai/en/stable/serving/online_serving/' },
      { title: 'vLLM: Installation on a CPU', url: 'https://docs.vllm.ai/en/stable/getting_started/installation/cpu.html' },
      { title: 'Model card: SmolLM2-360M-Instruct', url: 'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct' },
      { title: 'Docker: Port publishing', url: 'https://docs.docker.com/engine/network/port-publishing/' },
    ],
  },
  {
    id: 'm33', title: 'Change the settings, explain the answer',
    objective: 'See how your text is cut, read what the model really gets, and change one setting at a time until you can say why the answer changed.',
    requirements: ['Bash with curl and python3. To open the bundle you also need unzip.', 'Enough free memory. Stop other containers and practice clusters first, because a busy computer can need minutes for one answer.', 'All files of this lab in one folder. The scripts use each other.', 'The downloads of the first model lab, or an internet connection. This lab uses the same server and the same model.'],
    initial: 'No model server is running, and nothing uses port 8000 on your computer.',
    expected: [
      'You have seen that the same sentence costs 9 tokens in English and 100 in Telugu.',
      'You can point at the text that the server adds to your question.',
      'You can predict what happens to the draws when you change temperature or top_p.',
      'You can name three reasons why an answer ends.',
    ],
    setup: [s('Start the server. If you did the first model lab and kept the downloads, there is nothing to download now.', 'bash start.sh')],
    diagnose: [
      s('Cut the same sentence twice, in English and in Telugu. Then cut a sum, and ask the model for the result.', "python3 look.py tokens 'The Mango Tree serves biryani.'\npython3 look.py tokens 'మామిడి చెట్టు బిర్యానీ వడ్డిస్తుంది.'\npython3 look.py tokens '1234 + 4321'\npython3 look.py ask 'What is 1234 + 4321? Answer with the number only.'"),
      s('Read the complete text that the model gets for a short question. Then give it your own system message.', "python3 look.py prompt 'What does a waiter do?'\npython3 look.py prompt 'What does a waiter do?' --system 'You are the helper of the Mango Tree.'"),
    ],
    solution: [
      s('Let the model pick only the first token of an answer, 50 times, with three temperatures.', "python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 0.5\npython3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1\npython3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 2"),
      s('Keep temperature 1, and allow only the top half of the probability.', "python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1 --top-p 0.5"),
      s('End an answer in three ways: the model stops, your text stops it, and the limit stops it.', "python3 look.py ask 'List five dishes, one per line, numbered.'\npython3 look.py ask 'List five dishes, one per line, numbered.' --stop '4.'\npython3 look.py ask 'What does a waiter do? Answer in one sentence.' --max-tokens 8"),
      s('Tell the server to ignore the stop token, and see what the model writes after its answer.', "python3 look.py ask 'What does a waiter do? Answer in one sentence.' --ignore-eos"),
    ],
    verify: [s('Check that the settings do what you expect.', "python3 look.py tokens 'The Mango Tree serves biryani.' | grep -F ' 9 tokens'\npython3 look.py prompt 'What does a waiter do?' | grep -F 'You are a helpful AI assistant named SmolLM'\npython3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1 --top-p 0.1 | grep -F '1 different first tokens in 50 draws'\npython3 look.py ask 'List five dishes, one per line, numbered.' --stop '4.' | grep -F 'stop_reason: 4.'\npython3 look.py ask 'What does a waiter do? Answer in one sentence.' --max-tokens 8 | grep -F 'finish_reason: length'")],
    cleanup: [s('Stop the server. The model stays on your disk, so the next lab starts faster. To delete the downloads too, run bash cleanup.sh --all.', 'bash cleanup.sh')],
    sources: [
      { title: 'vLLM: Online serving', url: 'https://docs.vllm.ai/en/stable/serving/online_serving/' },
      { title: 'vLLM: Sampling parameters', url: 'https://docs.vllm.ai/en/stable/api/vllm/sampling_params/' },
      { title: 'Hugging Face: Chat templates', url: 'https://huggingface.co/docs/transformers/chat_templating' },
    ],
  },
  {
    id: 'm34', title: 'Train your own tiny model',
    objective: 'Train a model from nothing on the menu of the Mango Tree, teach it to answer questions, and find out what it forgets on the way.',
    requirements: ['Bash with curl and python3. To open the bundle you also need unzip.', 'Enough free memory and processor time. Stop other containers and practice clusters first, because training uses the whole processor.', 'All files of this lab in one folder. The scripts use each other.', 'The downloads of the first model lab, or an internet connection. This lab uses only the program from that image. It downloads no model.'],
    initial: 'No container called kv-model exists.',
    expected: [
      'You have seen the loss fall from 4.2 to about 0.2, and random letters turn into sentences.',
      'You can say why a model that knows a price cannot answer a question about it.',
      'You have compared two ways of fine-tuning on dishes that no example ever showed.',
      'You have an example of an answer that sounds right and is wrong.',
    ],
    setup: [s('Start an empty container with PyTorch in it. It has no network, so you can be sure that nothing is downloaded or sent.', 'bash start.sh')],
    diagnose: [s('Look at the text that the model will learn from, and at the questions for later.', 'bash tiny.sh text')],
    solution: [
      s('Train a new model. This takes one to three minutes. Watch the loss, and what the model writes.', 'bash tiny.sh train'),
      s('Ask for the same price twice: once as a sentence to finish, and once as a question.', "bash tiny.sh write 'The lemon soup costs'\nbash tiny.sh ask lemon soup\nbash tiny.sh test"),
      s('Go on with the training, now with questions and answers only. The examples never ask for the lemon soup.', 'bash tiny.sh teach\nbash tiny.sh ask lemon soup --model chat\nbash tiny.sh test --model chat'),
      s('Take the raw model again, and train it with half old sentences and half questions.', 'bash tiny.sh teach --mix\nbash tiny.sh ask lemon soup --model mixed\nbash tiny.sh test --model mixed'),
      s('Ask your best model for something that is not on the menu.', 'bash tiny.sh ask mango pizza --model mixed'),
    ],
    verify: [s('Check that the raw model knows the menu, and that the mixed model can also answer questions about it.', "bash tiny.sh test | grep -E 'plain sentence: +(2[6-9]|3[0-2]) of 32'\nbash tiny.sh test --model mixed | grep -E 'dish was in the example questions: +2[0-4] of 24'\nbash tiny.sh test --model mixed | grep -E 'dish was not in them: +[5-8] of 8'")],
    cleanup: [s('Remove the container and your three models. The image stays on your disk for the next lab. To delete the downloads too, run bash cleanup.sh --all.', 'bash cleanup.sh')],
    sources: [
      { title: 'PyTorch: Optimizing model parameters', url: 'https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html' },
      { title: 'PyTorch: Cross-entropy loss', url: 'https://docs.pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html' },
      { title: 'Paper: SmolLM2, how our small model was made', url: 'https://arxiv.org/abs/2502.02737' },
    ],
  },
  {
    id: 'm35', title: 'Shrink a model until it breaks',
    objective: 'Round the weights of a real model to 8, 4, 3, 2 and 1 bits, find the point where it breaks, and train a tiny model that works with three values.',
    requirements: ['Bash with curl and python3. To open the bundle you also need unzip.', 'Enough free memory and processor time. Stop other containers and practice clusters first.', 'All files of this lab in one folder. The scripts use each other.', 'An internet connection for the first start. The model of the first lab is used again if you kept it.'],
    initial: 'No container called kv-model exists.',
    expected: [
      'You have seen the same eight weights with 16, 8, 4, 2 and 1 bits.',
      'You know at how many bits this model loses the capital of France.',
      'You have real files with 8 and 4 bits, and you can say why they answer faster.',
      'You can explain why one model with three-valued weights works, and another one does not.',
    ],
    setup: [s('Start a container with the tools of llama.cpp. The first time, this downloads about 1 GB, and the model with 724 MB if you do not have it yet.', 'bash start.sh')],
    diagnose: [s('Look at eight real weights, and at what is left of them with fewer bits.', 'bash shrink.sh look')],
    solution: [
      s('Round all weights of the model to 8 and then to 4 bits. Compare the perplexity and the answers with the original. Lower perplexity is better.', 'bash shrink.sh try 16 8 4'),
      s('Go on to 3, 2 and 1 bits.', 'bash shrink.sh try 3 2 1'),
      s('Make real files with 8 and 4 bits, and measure how fast each of them reads and writes.', 'bash shrink.sh make 8 4'),
      s('Train two tiny models on the menu of the Mango Tree. One is rounded to three values at the end, the other one is trained with them. This takes two to five minutes.', 'bash shrink.sh tiny'),
    ],
    verify: [s('Check that the model survives 8 bits and breaks at 2, and that your files are there.', "bash shrink.sh try 8 | grep -F 'The capital of France is Paris'\nif bash shrink.sh try 2 | grep -F 'Paris'; then exit 1; fi\nbash shrink.sh files | grep -F 'model-4bit.gguf'")],
    cleanup: [s('Remove the container and the files that you made. The downloads stay on your disk. To delete them too, run bash cleanup.sh --all.', 'bash cleanup.sh')],
    sources: [
      { title: 'llama.cpp: quantize', url: 'https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md' },
      { title: 'llama.cpp: llama-bench', url: 'https://github.com/ggml-org/llama.cpp/blob/master/tools/llama-bench/README.md' },
      { title: 'Paper: The Era of 1-bit LLMs, BitNet b1.58', url: 'https://arxiv.org/abs/2402.17764' },
    ],
  },
];
