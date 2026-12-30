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
    requirements: ['A folder where the lab files are together: start.sh, ask.py and question.json.', 'An internet connection for the first start.'],
    initial: 'No model server is running, and nothing uses port 8000 on your computer.',
    expected: [
      'The server answers on 127.0.0.1:8000, and only programs on your own computer can reach it.',
      'You have seen the same answer twice: once in one piece, and once while it was being written.',
      'You can say why the model does not know the menu of the Mango Tree.',
      'You know what the server writes in its log, and what it leaves out.',
    ],
    setup: [s('Start the server. The first time, it downloads the program and the model, about 3 GB together. Later starts take less than a minute.', 'bash start.sh')],
    diagnose: [s('Ask Docker which door the server uses, and ask the server which model it has.', 'docker port kv-model\ncurl -s http://127.0.0.1:8000/v1/models | python3 -m json.tool')],
    solution: [
      s('Send the question in question.json, and wait for the whole answer.', "curl -s http://127.0.0.1:8000/v1/chat/completions -H 'Content-Type: application/json' -d @question.json | python3 -m json.tool"),
      s('Ask the same question again, and print each piece as soon as it is there.', "python3 ask.py 'What does a waiter do? Answer in one sentence.'"),
      s('Now ask for something that this model cannot know.', "python3 ask.py 'What is on the menu at the Mango Tree restaurant today?'"),
      s('Look for your question in the log of the server.', "docker logs --tail 5 kv-model\ndocker logs kv-model 2>&1 | grep -i waiter || echo 'Your question is not in the log.'"),
    ],
    verify: [s('Check that the server answers, and that its door is open to your own computer only.', "curl -sf http://127.0.0.1:8000/v1/models | grep -F '\"id\":\"HuggingFaceTB/SmolLM2-360M-Instruct\"'\npython3 ask.py 'What does a waiter do? Answer in one sentence.' | grep -F 'First piece after'\ndocker port kv-model | grep -Fx '8000/tcp -> 127.0.0.1:8000'")],
    cleanup: [s('Stop the server. The model stays on your disk, so the next lab starts faster.', 'bash cleanup.sh')],
    sources: [
      { title: 'vLLM: Online serving', url: 'https://docs.vllm.ai/en/stable/serving/online_serving/' },
      { title: 'vLLM: Installation on a CPU', url: 'https://docs.vllm.ai/en/stable/getting_started/installation/cpu.html' },
      { title: 'Model card: SmolLM2-360M-Instruct', url: 'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct' },
      { title: 'Docker: Port publishing', url: 'https://docs.docker.com/engine/network/port-publishing/' },
    ],
  },
];
