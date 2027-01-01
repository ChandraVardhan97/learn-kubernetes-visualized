import { check, cleanup, docs, shell as s, start, step, type Exercise, type Lab } from './lab-format';

const nodeLabs: Exercise[] = [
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
export const operationsLab: Lab = { id: 'm22', moduleId: 'm22', files: m22Files, exercises: nodeLabs };
