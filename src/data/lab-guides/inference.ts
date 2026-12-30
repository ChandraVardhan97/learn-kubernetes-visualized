import {
  blocked, cache, component, diagnose, finish, linked, object, picture, pod, setup, solve, storage, terminal, token, works,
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
  m33: {
    icon: 'token',
    summary: 'See how text is cut, turn the knobs one by one, and explain what changed.',
    intro: 'You use the same small model as before. This time you look inside: at the tokens, at the text that the server adds, and at the dice that pick the next token.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Start the model server', steps: setup, look: 'The model server is ready at http://127.0.0.1:8000',
        note: 'Does it refuse, because a container called kv-model exists? Then run cleanup.sh in the folder of the first lab.',
        picture: picture([terminal('you', 'Your terminal'), pod('server', 'Model server', 'vLLM in a container', 'active'), storage('weights', 'Model file', 'Kept from the first lab')],
          works('you', 'server', 'docker run'), works('server', 'weights', 'loads')),
        caption: 'It is the same server and the same model as in the first lab.',
      },
      {
        id: 'cut', name: 'Cut', title: 'One sentence, two languages', steps: diagnose(), look: '36 characters, 100 bytes, 100 tokens',
        note: 'The sum is wrong. The model sees eight separate digits, and it does not calculate. It writes digits that look right.',
        picture: picture([object('en', 'English', '30 characters'), token('nine', '9 tokens', undefined, 'ready'), object('te', 'Telugu', '36 characters'), token('hundred', '100 tokens', undefined, 'warning')],
          works('en', 'nine', 'cut'), works('te', 'hundred', 'cut')),
        caption: 'This model learned its tokens mostly from English. Telugu letters fall apart into single bytes, which your screen shows as question marks.',
      },
      {
        id: 'read', name: 'Read', title: 'What does the model really read?', steps: diagnose(1), look: '--- 37 tokens',
        note: 'Your question has 7 tokens. The rest comes from the chat template.',
        picture: picture([object('question', 'Your question', '7 tokens', 'active'), object('template', 'Chat template', 'Adds 30 tokens'), server()],
          works('question', 'template'), works('template', 'server', '37 tokens')),
        caption: 'If you send no system message, this template puts in one of its own. If you send one, yours takes its place.',
      },
      {
        id: 'draw', name: 'Draw', title: 'Turn up the temperature', steps: solve(0), look: 'different first tokens in 50 draws',
        note: 'Your numbers will differ a little from run to run. That is the point of a draw.',
        picture: picture([server('active'), token('a', '“A”', 'The favourite', 'ready'), token('m', '“M”', 'Close behind', 'ready'), token('x', '“Sl”', 'Only when it is hot', 'warning')],
          works('server', 'a', 'often'), works('server', 'm', 'often'), linked('server', 'x', 'rarely')),
        caption: 'A higher temperature gives unlikely tokens a better chance. At 2, almost every draw is different.',
      },
      {
        id: 'limit', name: 'Limit', title: 'Keep only the best candidates', steps: solve(1), look: '3 different first tokens in 50 draws',
        picture: picture([server('active'), token('a', '“A”', '27%', 'ready'), token('m', '“M”', '22%', 'ready'), token('d', '“D”', '4%', 'ready'), token('rest', 'All others', 'Not allowed', 'failed')],
          works('server', 'a'), works('server', 'm'), works('server', 'd'), blocked('server', 'rest')),
        caption: 'The first three together reach 53%, which is more than half. So top_p 0.5 keeps these three and throws away the rest.',
      },
      {
        id: 'end', name: 'End', title: 'Three ways to end', steps: solve(2), look: 'finish_reason: stop, stop_reason: 4.',
        picture: picture([server('active'), token('eos', 'Stop token', 'The model is done', 'ready'), object('text', 'Your stop text', '“4.”'), object('limit', 'max_tokens', '8 tokens', 'warning')],
          works('server', 'eos', 'stop'), works('server', 'text', 'stop'), works('server', 'limit', 'length')),
        caption: 'Both the stop token and your own text give finish_reason “stop”. The field stop_reason tells you which one it was.',
      },
      {
        id: 'beyond', name: 'Beyond', title: 'What if nobody stops it?', steps: solve(3), look: 'finish_reason: length',
        note: 'After its answer, the model writes the next question of an imagined person. Compare it with the template from before.',
        picture: picture([token('answer', 'Answer', 'Good', 'ready'), token('eos', 'Stop token', 'Ignored', 'failed'), token('more', 'A new question', 'Written by the model', 'warning')],
          works('answer', 'eos'), works('eos', 'more')),
        caption: 'A model only continues a text. The stop token is what turns that into an answer.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'stop_reason: 4.',
        picture: picture([terminal('you', 'You', 'You know the knobs'), server()], works('you', 'server', 'one setting at a time')),
        caption: 'When an answer looks odd, you now know where to look: the tokens, the template, the draw or the end.',
      },
    ],
  },
  m34: {
    icon: 'token',
    summary: 'Train a model from nothing in a minute, and teach it to answer.',
    intro: 'You train a model with 812,416 weights on your own processor. First it learns the menu of the Mango Tree. Then you teach it to answer questions, and check what it forgets.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Start an empty workshop', steps: setup, look: 'The workshop is ready',
        note: 'Does it refuse, because a container called kv-model exists? Then run cleanup.sh in the folder of the lab before.',
        picture: picture([terminal('you', 'Your terminal'), pod('box', 'Container', 'PyTorch, no network', 'active'), object('code', 'tiny.py', '200 lines of Python')],
          works('you', 'box', 'docker run'), works('code', 'box', 'copied')),
        caption: 'It is the image from the first lab. No model server runs in it, and no model is loaded.',
      },
      {
        id: 'text', name: 'Text', title: 'What will it learn from?', steps: diagnose(), look: 'Questions with answers:',
        note: 'The prices are invented. No other model can know them, so a right answer must come from your training.',
        picture: picture([object('plain', 'Sentences', '32 dishes, 32 prices', 'active'), object('questions', 'Questions', 'About 24 dishes'), pod('model', 'Model', 'Not there yet', 'idle')],
          works('plain', 'model', 'first'), linked('questions', 'model', 'later')),
        caption: 'The questions leave out 8 dishes on purpose. They are the test.',
      },
      {
        id: 'train', name: 'Train', title: 'From dice to sentences', steps: solve(0), look: 'Saved as "raw": 3.3 MB',
        note: 'Your numbers can differ a little from ours, because processors round differently.',
        picture: picture([object('guess', 'Guess', 'The next letter'), component('loss', 'Loss', 'From 4.2 to 0.2', 'active'), storage('weights', 'Weights', 'All change a little')],
          works('guess', 'loss'), works('loss', 'weights', 'gradients')),
        caption: 'Each step reads 32 pieces of text, guesses every next letter, and corrects all weights. Then the next step begins, 600 times.',
      },
      {
        id: 'raw', name: 'Raw', title: 'It knows, and cannot answer', steps: solve(1), look: 'Right prices of the model "raw":',
        picture: picture([object('sentence', 'The lemon soup costs', 'Like its training text', 'ready'), object('question', 'Q: What does it cost?', 'Never seen before', 'warning'), pod('model', 'Raw model')],
          works('sentence', 'model', 'right'), blocked('question', 'model')),
        caption: 'A base model continues text. A question is a kind of text that it does not know.',
      },
      {
        id: 'teach', name: 'Teach', title: 'Teach it to answer', steps: solve(2), look: 'Right prices of the model "chat":',
        note: 'Look at the last line. The dishes that were not in the examples are often wrong, in a perfect sentence.',
        picture: picture([object('examples', 'Questions with answers', '24 dishes', 'active'), pod('model', 'Chat model'), object('old', 'Old knowledge', 'Fades', 'warning')],
          works('examples', 'model'), linked('model', 'old')),
        caption: 'After 20 seconds it has the right manners. It paid for them with some of its knowledge.',
      },
      {
        id: 'mix', name: 'Mix', title: 'Keep the old knowledge', steps: solve(3), look: 'Right prices of the model "mixed":',
        picture: picture([object('examples', 'Questions', 'Half', 'active'), object('old', 'Old sentences', 'Half', 'active'), pod('model', 'Mixed model', 'Form and facts', 'ready')],
          works('examples', 'model'), works('old', 'model')),
        caption: 'Now it can answer questions about dishes that no example ever showed. The facts come from the first training.',
      },
      {
        id: 'pizza', name: 'Pizza', title: 'Ask for something that is not there', steps: solve(4), look: 'Q: What does the mango pizza cost?',
        picture: picture([terminal('you', 'You', 'Mango pizza?', 'active'), pod('model', 'Mixed model'), object('answer', 'A price', 'For another dish, or invented', 'warning')],
          works('you', 'model'), works('model', 'answer')),
        caption: 'Nothing in its training ever said "we do not have that". So it cannot say it.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'of 24',
        picture: picture([object('menu', 'The menu', '32 prices', 'ready'), pod('model', 'Your model'), object('answers', 'Answers', 'Also for held-back dishes', 'ready')],
          works('menu', 'model', 'learned'), works('model', 'answers')),
        caption: 'You have made a model, and you know where its answers come from.',
      },
    ],
  },
};
