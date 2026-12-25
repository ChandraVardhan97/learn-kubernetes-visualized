import { check, cleanup, docs, shell as s, start, step, type Exercise, type Lab } from './lab-format';

const devices = "@k get resourceslices -o jsonpath='{range .items[*]}{.spec.nodeName}{\":\"}{range .spec.devices[*]}{\"  \"}{.name}{\" \"}{.capacity.memory.value}{end}{\"\\n\"}{end}'";

const modelLabs: Exercise[] = [
  {
    id: 'm21-gpu', title: 'Fix a GPU request that can never be met',
    kind: 'challenge',
    objective: 'Read a ResourceClaim and the devices in a cluster side by side, and correct the request so that the scheduler can meet it.',
    requirements: ['Work in m21. You need no GPU. The example driver of the Kubernetes project pretends that every worker has two.'],
    initial: 'The driver has published four GPUs, and none of them is in use. Pod m21-model asks for one and stays Pending.',
    expected: ['The claim is allocated and reserved for the Pod.', 'The container sees exactly one GPU.'],
    setup: [start, s('Start the example driver on both workers, then create a Pod that asks for a GPU.', "@k apply -f driver.yaml\n@k rollout status daemonset/m21-driver --timeout=240s\nfor attempt in $(seq 1 30); do\n  [ \"$(@k get resourceslices -o name | wc -l)\" -ge 2 ] && break\n  sleep 1\ndone\n@k apply -f gpu.yaml\n@k wait --for='jsonpath={.status.conditions[?(@.type==\"PodScheduled\")].reason}=Unschedulable' pod/m21-model --timeout=60s")],
    diagnose: [
      s('Ask the scheduler what is wrong, and look at the claim.', '@k describe pod m21-model\n@k get resourceclaims'),
      s('Compare what the claim asks for with what the nodes have.', "@k get resourceclaimtemplate m21-gpu -o jsonpath='{.spec.spec.devices.requests[0].exactly.selectors[0].cel.expression}{\"\\n\"}'\n" + devices),
    ],
    solution: [s('Every GPU has 80Gi, and this model needs 40Gi. A claim template cannot be changed, so replace the template and the Pod.', "sed 's/160Gi/40Gi/' gpu.yaml | @k replace --force --grace-period=1 -f -")],
    verify: [s('Wait for the Pod, then see which GPU it got.', '@k wait --for=condition=Ready pod/m21-model --timeout=120s\n@k get resourceclaims\n@k logs m21-model')],
    checks: [
      check('The Pod still asks for a GPU through a claim', `test "$(@k get pod m21-model -o jsonpath='{.spec.resourceClaims[0].resourceClaimTemplateName}')" = m21-gpu`, 'Keep the claim. A Pod without it would start, but without a GPU.'),
      check('The Pod runs and has its GPU', '@k wait --for=condition=Ready pod/m21-model --timeout=20s && @k logs m21-model | grep -q ^GPU_DEVICE_', 'Compare the expression in m21-gpu with the memory in the ResourceSlices.'),
    ],
    cleanup,
    sources: [docs('Dynamic Resource Allocation', 'concepts/resource-management/dynamic-resource-allocation'), docs('Allocate devices to workloads', 'tasks/configure-pod-container/assign-resources/allocate-devices-dra'), { title: 'DRA example driver', url: 'https://github.com/kubernetes-sigs/dra-example-driver' }],
  },
  {
    id: 'm21-models', title: 'See a short question wait behind a long one',
    objective: 'Send the same short questions through a Service and to the server with the shortest queue, and compare the waiting times.',
    requirements: ['Work in m21. No model and no GPU is needed. The two servers are simulators that answer at the speed of a small model.'],
    initial: 'Two model servers run behind one Service. Each writes one answer at a time and needs a tenth of a second for every token.',
    expected: ['Through the Service, some short questions wait many seconds.', 'Sent to the shortest queue, all of them are answered within a few seconds.'],
    setup: [start, s('Start the two model servers and a client.', '@k apply -f models.yaml\n@k rollout status statefulset/m21-models --timeout=240s\n@k wait --for=condition=Ready pod/m21-client --timeout=120s')],
    diagnose: [
      step('Look at the queues, then send six short questions while nobody else is asking.', 'bash ask.sh waiting\nbash ask.sh service'),
      step('Give one server two long stories to write, and send the same questions again.', 'bash ask.sh busy\nbash ask.sh waiting\nbash ask.sh service'),
    ],
    solution: [step('Give it the two stories again. This time look at the queues first and send the questions to the shorter one.', 'bash ask.sh busy\nbash ask.sh pick')],
    verify: [step('Ask the servers once more, and send the questions to the shorter queue.', 'bash ask.sh waiting\nbash ask.sh pick')],
    cleanup,
    sources: [{ title: 'Gateway API Inference Extension', url: 'https://gateway-api-inference-extension.sigs.k8s.io/' }, { title: 'llm-d inference simulator', url: 'https://github.com/llm-d/llm-d-inference-sim' }],
  },
];

export const furtherLabs: Lab[] = [
  { id: 'm21', moduleId: 'm21', files: ['README.md', '_common.sh', 'cleanup.sh', 'driver.yaml', 'gpu.yaml', 'models.yaml', 'ask.sh'], exercises: modelLabs },
];
