import {
  blocked, cache, diagnose, finish, linked, object, picture, pod, setup, solve, storage, terminal, token, works,
  type LabGuides,
} from './format';

const server = (state: Parameters<typeof pod>[3] = 'ready') => pod('server', 'Model server', '127.0.0.1:8000', state);

export const inferenceGuides: LabGuides = {
  m32: {
    icon: 'token',
    summary: 'Start here: run a small model, ask it something, and watch it write the answer.',
    intro: 'You start a real model server on your own computer. Then you ask it a question and watch the answer arrive in small pieces.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Start the model server', steps: setup, look: 'The model server is ready at http://127.0.0.1:8000',
        note: 'The first start can take several minutes, because of the downloads. If the server stops, the script prints its last words.',
        picture: picture([terminal('you', 'Your terminal'), pod('server', 'Model server', 'vLLM in a container', 'active'), storage('weights', 'Model file', '724 MB on your disk')],
          works('you', 'server', 'docker run'), works('server', 'weights', 'loads')),
        caption: 'The container holds the program. The model is a separate file that the program loads.',
      },
      {
        id: 'look', name: 'Look', title: 'Which model, and which door?', steps: diagnose(), look: '8000/tcp -> 127.0.0.1:8000',
        picture: picture([terminal('you', 'Your computer', 'Can come in', 'active'), terminal('other', 'Another computer', 'Finds no door'), server()],
          works('you', 'server', 'port 8000'), blocked('other', 'server')),
        caption: 'The address 127.0.0.1 always means "this computer". Nobody else on your network can use your model.',
      },
      {
        id: 'ask', name: 'Ask', title: 'Ask, and wait for the whole answer', steps: solve(0), look: '"finish_reason": "stop"',
        note: 'Find "usage" as well. It says how many pieces of text the model read, and how many it wrote.',
        picture: picture([object('question', 'question.json', 'Your order', 'active'), server(), object('answer', 'Answer', 'Arrives in one piece', 'ready')],
          works('question', 'server', 'POST'), works('server', 'answer')),
        caption: 'You see nothing until the model has written the last word.',
      },
      {
        id: 'stream', name: 'Stream', title: 'Watch it being written', steps: solve(1), look: 'First piece after',
        picture: picture([server(), token('one', '“A”', undefined, 'ready'), token('two', '“ wait”', undefined, 'ready'), token('three', '“er”', undefined, 'active'), terminal('you', 'Your screen')],
          works('server', 'one'), works('one', 'two'), works('two', 'three'), works('three', 'you')),
        caption: 'It is the same answer. Now each piece travels to you as soon as it is written.',
      },
      {
        id: 'unknown', name: 'Guess', title: 'Ask for something it cannot know', steps: solve(2), look: 'An answer that stops in the middle of a sentence',
        note: 'The answer stops early because ask.py allows 60 pieces at most.',
        picture: picture([terminal('you', 'You', 'What is on the menu?', 'active'), server('active'), object('menu', 'Today’s menu', 'Never shown to the model', 'warning')],
          works('you', 'server'), blocked('server', 'menu')),
        caption: 'A model knows what it saw in training and what you send with your question. Nobody showed it the menu.',
      },
      {
        id: 'log', name: 'Log', title: 'What does the server remember?', steps: solve(3), look: '"POST /v1/chat/completions HTTP/1.1" 200 OK',
        picture: picture([terminal('you', 'You'), server(), cache('notes', 'KV cache', 'In memory, used again later'), object('log', 'Log', 'Time, address and result', 'active')],
          works('you', 'server'), linked('server', 'notes'), works('server', 'log', 'writes')),
        caption: 'This server does not write your question in its log. That is a setting, so ask before you trust another server.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'First piece after',
        picture: picture([terminal('you', 'You', 'On this computer'), server()], works('you', 'server', 'answers')),
        caption: 'You run a model, and you know who can reach it.',
      },
    ],
  },
};
