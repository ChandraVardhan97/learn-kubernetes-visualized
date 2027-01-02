import { check, cleanup, docs, shell as s, start, step, type Exercise, type Lab } from './lab-format';

// These labs of the Inference course run in the practice cluster.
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

const serverLab: Exercise = {
  id: 'm43', title: 'Repair a model server that never gets ready',
  kind: 'challenge',
  objective: 'Find out why Kubernetes stops a healthy model server again and again, give it the time that it needs, and then make its start much shorter.',
  requirements: ['Work in m43. This is a real model on your processor, so you need no GPU.', 'An internet connection. The image has about 320 MB, and the weights have 386 MB. They are fetched several times, on purpose.', 'If other labs left a container called kv-model running, stop it first. Both need the processor.'],
  initial: 'One model server runs in the cluster. It fetches its weights at each start, with 10 MB per second. It has never answered a question.',
  expected: ['The server is ready, and has not been restarted.', 'It answers a question.', 'After you delete its Pod, the next one is ready in a few seconds, and not after three quarters of a minute.'],
  setup: [start, s('Start the server, and wait until Kubernetes has lost its patience once.', "@k apply -f server.yaml\nfor attempt in $(seq 1 60); do\n  restarts=$(@k get pods -l app=m43-model -o jsonpath='{.items[0].status.containerStatuses[0].restartCount}' 2>/dev/null || true)\n  [ \"${restarts:-0}\" -ge 1 ] && break\n  sleep 5\ndone\n@k get pods -l app=m43-model")],
  diagnose: [
    s('Who stops it, and why? Read the events of the Pod.', "@k describe pod -l app=m43-model | sed -n '/^Events/,$p'"),
    s('What was the server doing at that moment? Read the last words of the container before.', '@k logs deployment/m43-model --previous\n@k get deployment m43-model -o jsonpath=\'{.spec.template.spec.containers[0].livenessProbe}{"\\n"}\''),
  ],
  solution: [
    s('The server needs more time for its start. Give it a startup probe, and measure how long it really takes. Then ask it something.', '@k patch deployment m43-model --patch-file patience-patch.yaml\nbash when.sh\nbash ask.sh'),
    s('It works. Now delete the Pod, as a broken machine would, and measure again.', '@k delete pod -l app=m43-model\nbash when.sh'),
    s('All weights were fetched again. Fetch them once into a volume that stays, and let the server read them from there.', '@k apply -f weights.yaml\n@k wait --for=condition=complete job/m43-fetch --timeout=900s\n@k patch deployment m43-model --patch-file shelf-patch.yaml\nbash when.sh'),
  ],
  verify: [s('Delete the Pod once more, measure, and ask again.', '@k delete pod -l app=m43-model\nbash when.sh\nbash ask.sh')],
  checks: [
    check('The server has time to start', `test "$(@k get deployment m43-model -o jsonpath='{.spec.template.spec.containers[0].startupProbe.httpGet.path}')" = /health`, 'Add a startupProbe that asks /health and allows several minutes. patience-patch.yaml has one.'),
    check('The weights come from a volume that stays', `test "$(@k get deployment m43-model -o jsonpath='{.spec.template.spec.volumes[?(@.name=="models")].persistentVolumeClaim.claimName}')" = m43-models`, 'Apply weights.yaml, wait for the Job, and patch the Deployment with shelf-patch.yaml.'),
    check('The server is ready', '@k rollout status deployment/m43-model --timeout=60s', 'Look at the events and the log of the Pod again. Is the Job m43-fetch complete?'),
    check('It answers a question', 'bash ask.sh | grep -qi delhi', 'Run bash ask.sh yourself and read what it says.'),
  ],
  cleanup,
  sources: [docs('Configure liveness, readiness and startup probes', 'tasks/configure-pod-container/configure-liveness-readiness-startup-probes'), docs('Persistent volumes', 'concepts/storage/persistent-volumes'), { title: 'llama.cpp: HTTP server', url: 'https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md' }],
};

const groupLab: Exercise = {
  id: 'm45', title: 'A group that waits, starts and recovers together',
  kind: 'challenge',
  objective: 'See groups block each other, let a queue start them as a whole, and then repair a group that looks healthy and does not answer.',
  requirements: ['Work in m45. You need no GPU. The cluster only counts pretended ones, and small scripts behave like an engine on two machines.', 'An internet connection. The first setup fetches LeaderWorkerSet and Kueue, about 100 MB together.', 'The lab installs both add-ons in your practice cluster, and the cleanup removes them again.'],
  initial: 'Four model servers are wanted, and each is a group of two Pods with one GPU each. The cluster has four GPUs. So two servers should work.',
  expected: ['Two model servers work, and no GPU is held by a group that cannot start.', 'When a worker dies, its whole group starts again and answers.'],
  setup: [
    start,
    step('Install LeaderWorkerSet, and give each worker node two pretended GPUs.', 'bash install.sh groups\nbash gpus.sh'),
    s('Ask for four model servers.', '@k apply -f scripts.yaml -f group.yaml\nsleep 20\n@k get pods -l lab=m45'),
  ],
  diagnose: [s('How many servers work, and who has the GPUs?', 'bash groups.sh\n@k get leaderworkerset m45-model')],
  solution: [
    s('Install Kueue, and create a queue for four GPUs.', 'bash install.sh queue\n@k apply -f queue.yaml'),
    s('Send the same groups through the queue. Only one label is new. Then count again, and ask the servers something.', '@k delete leaderworkerset m45-model\n@k wait --for=delete pod -l lab=m45 --timeout=60s\n@k label --local -f group.yaml kueue.x-k8s.io/queue-name=models -o yaml | @k apply -f -\nsleep 20\nbash groups.sh\n@k get workloads\nbash ask.sh'),
    s('Two groups are enough for now. Let a worker die, as if its machine broke. Look at the Pods, and then ask.', '@k scale leaderworkerset m45-model --replicas=2\nbash settled.sh\nbash kill.sh\n@k get pods -l lab=m45\nbash ask.sh'),
    s('All Pods are ready, and one server is silent. Tell LeaderWorkerSet to start the whole group again when a part dies.', "@k patch leaderworkerset m45-model --type=merge -p '{\"spec\":{\"leaderWorkerTemplate\":{\"restartPolicy\":\"RecreateGroupOnPodRestart\"}}}'\nbash settled.sh\nbash ask.sh"),
  ],
  verify: [step('Let a worker die once more. Compare the number of the leader before and after.', 'bash kill.sh\nbash groups.sh\nbash ask.sh')],
  checks: [
    check('The groups go through the queue', `test "$(@k get leaderworkerset m45-model -o jsonpath='{.metadata.labels.kueue\\.x-k8s\\.io/queue-name}')" = models`, 'Delete the LeaderWorkerSet and create it again with the label kueue.x-k8s.io/queue-name=models.'),
    check('A lost part restarts its whole group', `test "$(@k get leaderworkerset m45-model -o jsonpath='{.spec.leaderWorkerTemplate.restartPolicy}')" = RecreateGroupOnPodRestart`, 'Patch restartPolicy in spec.leaderWorkerTemplate.'),
    check('No GPU is held by a group that cannot start', "bash groups.sh | grep -q '^4 GPUs taken, 0 of them'", 'Run bash groups.sh. Are two groups complete?'),
    check('Both servers answer', 'test "$(bash ask.sh | grep -c Delhi)" -eq 2', 'Run bash ask.sh. If a server does not answer, one of its parts is new and the other is not.'),
  ],
  cleanup,
  sources: [{ title: 'LeaderWorkerSet: Concepts', url: 'https://lws.sigs.k8s.io/docs/concepts/leaderworkerset/' }, { title: 'LeaderWorkerSet: Failure handling', url: 'https://lws.sigs.k8s.io/docs/concepts/leaderworkerset/failure-handling/' }, { title: 'Kueue: Run a LeaderWorkerSet', url: 'https://kueue.sigs.k8s.io/docs/tasks/run/leaderworkerset/' }],
};

export const inferenceClusterLabs: Lab[] = [
  { id: 'm21', moduleId: 'm21', files: ['README.md', '_common.sh', 'cleanup.sh', 'driver.yaml', 'gpu.yaml', 'models.yaml', 'ask.sh'], exercises: modelLabs },
  { id: 'm43', moduleId: 'm43', files: ['README.md', '_common.sh', 'cleanup.sh', 'server.yaml', 'patience-patch.yaml', 'weights.yaml', 'shelf-patch.yaml', 'when.sh', 'ask.sh'], exercises: [serverLab] },
  { id: 'm45', moduleId: 'm45', files: ['README.md', '_common.sh', 'cleanup.sh', 'install.sh', 'gpus.sh', 'scripts.yaml', 'group.yaml', 'queue.yaml', 'groups.sh', 'ask.sh', 'kill.sh', 'settled.sh'], exercises: [groupLab] },
];
