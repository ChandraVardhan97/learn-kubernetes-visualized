import { explain, follow, type VisualStories } from '../../lib/lesson-visual-types';

export const further = {
  'm21-l01-claim': follow('From a claim to a device', 'The Pod says what it needs. The driver says what there is. The scheduler brings the two together.', 'Follow a GPU request',
    ['GPU driver', 'Lists the devices on its node', 'ResourceSlice', 'Kubernetes now knows each GPU, with its memory and model.'],
    ['Model Pod', 'Refers to a claim', 'ResourceClaim', 'The claim says what kind of device the Pod needs.'],
    ['Scheduler', 'Compares claim and slices', 'ResourceClaim', 'It picks a node and a device together, and writes the choice into the claim.'],
    ['GPU driver', 'Prepares the chosen device', 'Model Pod', 'The container starts and sees only its own GPU.']),
  'm21-l01-ways': explain('Two ways to ask for a device', 'A device plugin counts devices. A claim describes the one you need.', 'Ask for a number', 'Describe what you need', 'Share one device'),
  'm21-l02-queue': explain('One request is not like the next', 'Taking turns is fair to the servers. It is not fair to a short question behind a long one.', 'Requests differ in size', 'A Service does not know that', 'Ask before you choose'),
  'm21-l02-picker': follow('Pick a server for each request', 'The gateway asks a helper that knows how busy every model server is.', 'Follow a prompt',
    ['Client', 'Sends a prompt', 'Gateway', 'A route matches the request and points to a pool of model servers.'],
    ['Gateway', 'Asks which server to use', 'Endpoint picker', 'The picker reads the metrics of every server in the pool.'],
    ['Endpoint picker', 'Names the best server', 'Gateway', 'Short queue, enough free memory, and perhaps part of the prompt already read.'],
    ['Gateway', 'Sends the prompt on', 'Model server', 'The answer goes back to the client through the gateway.']),
  'm21-l03-gang': explain('Start together, or wait', 'A training job that is half placed holds GPUs and does no work.', 'Half a job is no job', 'Hold the whole job back', 'Start all of them at once'),
  'm21-l03-scale': follow('From nothing to an answer', 'Scaling from zero saves money at night. The first request in the morning pays for it.', 'Follow the first request',
    ['Work queue', 'Keeps the first request', 'HPA', 'The metric is above zero, although no model server is running.'],
    ['HPA', 'Asks for one replica', 'Model Deployment', 'The Deployment creates a Pod that needs a GPU.'],
    ['Model Pod', 'Waits for a machine', 'New GPU node', 'If no GPU is free, a node autoscaler has to add one first.'],
    ['Model weights', 'Load into GPU memory', 'Model Pod', 'The Pod turns ready and takes the work from the queue.']),
} satisfies VisualStories;
