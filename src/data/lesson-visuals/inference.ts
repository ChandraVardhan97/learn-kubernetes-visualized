import { explain, follow, type VisualStories } from '../../lib/lesson-visual-types';

export const inference = {
  'm32-l01-training': explain('What is the difference between training and inference?', 'Training makes the weights. Inference only reads them, once for every question.', 'The model learns', 'The weights are saved', 'The model works', 'The next guest'),
  'm32-l01-loop': follow('How does a model write an answer?', 'It reads the whole question once, and then writes one token after another.', 'Ask one question',
    ['You', 'send a question', 'Tokens', 'The text is cut into small pieces.'],
    ['Model', 'reads all tokens together', 'KV cache', 'It keeps notes about them.'],
    ['Model', 'picks one token', 'Answer', 'The first piece is there.'],
    ['Model', 'uses its notes and picks the next', 'Answer', 'The answer grows by one token each time.'],
    ['Model', 'picks the stop token', 'Answer', 'The answer is finished.']),
  'm32-l02-start': follow('What happens before the first answer?', 'The program and the model are two separate downloads. Both must be in memory before the server is ready.', 'Start the server',
    ['docker run', 'fetches the image', 'Model server', 'The program can start.'],
    ['Model server', 'downloads the weights', 'Volume', 'The file is kept for the next start.'],
    ['Model server', 'loads the weights', 'Memory', 'There is also room for the notes.'],
    ['You', 'ask /health', 'Model server', 'It answers with 200, so it is ready.']),
  'm32-l02-door': explain('Who can reach your model?', 'With 127.0.0.1 in front of the port, only your own computer gets in.', 'No door yet', 'A door for you', 'No door for others'),
  'm32-l03-request': follow('How does a question reach the model?', 'Your program sends JSON to an address. A status number comes back, and then the answer.', 'Send one order',
    ['ask.py', 'writes the order', 'Dictionary', 'Names and values, in Python.'],
    ['Python', 'turns it into JSON', 'Text', 'Any program can read it.'],
    ['ask.py', 'sends it with POST', 'Model server', 'The server reads the order.'],
    ['Model server', 'answers', 'ask.py', 'First 200, then the text.']),
  'm32-l03-stream': explain('What does streaming change?', 'You read the first piece much earlier. The last one arrives at the same time as before.', 'One long wait', 'The first piece', 'Piece by piece', 'The end'),
  'm32-l03-batch': explain('Why do eight guests cost little more than one?', 'Reading the weights is the slow part of decode. A batch does it once for everybody.', 'One guest', 'More guests join', 'One reading for all', 'One leaves, one comes'),
} satisfies VisualStories;
