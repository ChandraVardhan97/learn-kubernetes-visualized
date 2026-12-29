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

const clusterLabs: Exercise[] = [
  {
    id: 'm22-node', title: 'Bring a NotReady node back',
    kind: 'challenge',
    objective: 'Go from a silent node to the reason its kubelet does not start, repair it, and check that no Pod had to move.',
    requirements: ['Work in m22. The starter changes a file on kv-lab-worker2, which is a container on your machine. Cleanup repairs it if you stop halfway.'],
    initial: 'One of the two workers has stopped reporting. A Pod runs on each worker.',
    expected: ['kv-lab-worker2 is Ready, and its kubelet keeps running.', 'The Pod on that node is the same one as before.'],
    setup: [start, step('Start two Pods, one per worker, and let something go wrong on a node.', 'bash break-node.sh')],
    diagnose: [
      s('Look from the outside: which node, since when, and what does the control plane know?', "@k get nodes\n@k get pods -l app=m22-web -o wide\nkubectl --context kind-kv-lab describe node kv-lab-worker2 | sed -n '/^Conditions/,/^Addresses/p'"),
      step('Go to the machine. Ask systemd about the kubelet, then read its last words.', "docker exec kv-lab-worker2 systemctl status kubelet --no-pager | head -n 8 || true\ndocker exec kv-lab-worker2 journalctl -u kubelet --no-pager -o cat -n 60 | grep 'command failed' | tail -n 1"),
    ],
    solution: [step('The configuration names a certificate file that does not exist. Look at what is there, correct the path, and start the kubelet again.', "docker exec kv-lab-worker2 ls /etc/kubernetes/pki\ndocker exec kv-lab-worker2 grep clientCAFile /var/lib/kubelet/config.yaml\ndocker exec kv-lab-worker2 sed -i 's#pki/cluster-ca.crt#pki/ca.crt#' /var/lib/kubelet/config.yaml\ndocker exec kv-lab-worker2 systemctl restart kubelet")],
    verify: [s('Wait for the node, then look at the age and the restarts of its Pod.', '@k wait --for=condition=Ready node/kv-lab-worker2 --timeout=120s\n@k get nodes\n@k get pods -l app=m22-web -o wide')],
    checks: [
      check('The kubelet on kv-lab-worker2 keeps running', 'docker exec kv-lab-worker2 systemctl is-active --quiet kubelet && sleep 3 && docker exec kv-lab-worker2 systemctl is-active --quiet kubelet', 'Read the last lines of the kubelet: docker exec kv-lab-worker2 journalctl -u kubelet -n 60 --no-pager'),
      check('The node is Ready', '@k wait --for=condition=Ready node/kv-lab-worker2 --timeout=60s', 'A repaired kubelet needs a few seconds to report. If it does not, look at its log again.'),
    ],
    cleanup,
    sources: [docs('Nodes', 'concepts/architecture/nodes'), docs('Node status', 'reference/node/node-status'), docs('Troubleshooting kubeadm', 'setup/production-environment/tools/kubeadm/troubleshooting-kubeadm')],
  },
  {
    id: 'm22-audit', title: 'Find out who keeps reading a Secret',
    kind: 'challenge',
    objective: 'Use the audit log to find an app that reads a Secret too often, take away its access, and see that the log shows the refusals.',
    requirements: ['Work in m22. The starter turns on audit logging, which restarts the API server of the practice cluster. Cleanup turns it off again.'],
    initial: 'Three apps run in the namespace. Only m22-backup should read the Secret m22-payroll, once a night. Somebody reads it all the time.',
    expected: ['The app that should not read the Secret gets the answer 403.', 'm22-backup can still read it.'],
    setup: [start, step('Turn on audit logging and start the apps. The API server is away for up to a minute.', 'bash start-audit.sh')],
    diagnose: [
      step('Count the reads of the Secret for each caller, then look at a whole line of the log.', "bash who.sh\ndocker exec kv-lab-control-plane tail -n 1 /var/log/kubernetes/audit/audit.log"),
      s('Find out what allows it.', '@k get rolebindings -l lab=m22 -o wide'),
    ],
    solution: [s('Remove the binding that gives m22-report its access. The other one stays.', '@k delete rolebinding m22-shared-access')],
    verify: [s('Wait for a few more tries, then count again. This time only look at the last seconds.', 'since=$(date -u +%Y-%m-%dT%H:%M:%SZ)\nsleep 15\nbash who.sh "$since"\n@k auth can-i get secret/m22-payroll --as=system:serviceaccount:kv-lab:m22-backup')],
    checks: [
      check('The app that reads all the time is refused', 'test "$(@k auth can-i get secret/m22-payroll --as=system:serviceaccount:kv-lab:m22-report)" = no', 'Run bash who.sh to see who reads the Secret. Then look for the binding that allows it.'),
      check('m22-backup may still read the Secret', 'test "$(@k auth can-i get secret/m22-payroll --as=system:serviceaccount:kv-lab:m22-backup)" = yes', 'Only one of the apps should lose its access. Run bash start-audit.sh again to bring the binding back.'),
      check('The API server still keeps a record', 'docker exec kv-lab-control-plane grep -q audit-policy-file /etc/kubernetes/manifests/kube-apiserver.yaml', 'Audit logging has to stay on. Run bash start-audit.sh again.'),
    ],
    cleanup,
    sources: [docs('Auditing', 'tasks/debug/debug-cluster/audit'), docs('Good practices for Kubernetes Secrets', 'concepts/security/secrets-good-practices'), docs('Using RBAC authorization', 'reference/access-authn-authz/rbac')],
  },
];

const m22Files = ['README.md', '_common.sh', 'cleanup.sh', 'break-node.sh', 'web.yaml', 'start-audit.sh', 'audit-policy.yaml', 'apps.yaml', 'who.sh'];
export const operationsLab: Lab = { id: 'm22', moduleId: 'm22', files: m22Files, exercises: clusterLabs };

export const furtherLabs: Lab[] = [
  { id: 'm21', moduleId: 'm21', files: ['README.md', '_common.sh', 'cleanup.sh', 'driver.yaml', 'gpu.yaml', 'models.yaml', 'ask.sh'], exercises: modelLabs },
];
