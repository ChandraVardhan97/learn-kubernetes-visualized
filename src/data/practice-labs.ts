import { answers, check, cleanup, docs, shell as s, start, step, waitForHttp, type Exercise, type Lab } from './lab-format';

function practice(exercise: Exercise, moduleId: string, files: string[]): Lab {
  return { id: exercise.id, moduleId, files: ['README.md', '_common.sh', 'cleanup.sh', ...files], exercises: [{ ...exercise, kind: 'challenge' }] };
}

export const practiceLabs: Lab[] = [
  practice({
    id: 'p01', title: 'Find out why healthy Pods refuse requests',
    objective: 'Distinguish a backend port mismatch from a selector or readiness problem.',
    requirements: ['Work in p01. Preserve the nginx listener, ready Pods, and Service port 80.'],
    initial: 'The Service has a ready Pod behind it, and requests to the Service still fail.',
    expected: ['Traffic to the same Service port works after the targetPort is corrected.', 'The original selector and Pod remain unchanged.'],
    setup: [start, s('Create the workload, Service and probe client.', '@k apply -f resources.yaml\n@k rollout status deployment/p01 --timeout=180s\n@k wait --for=condition=Ready pod/p01-client --timeout=180s')],
    diagnose: [s('Check the resolved EndpointSlice port and confirm the actual listener works inside the web Pod. Compare with a failed Service request.', '@k get pods -l app=p01 --show-labels\n@k get service p01 -o yaml\n@k get endpointslices -l kubernetes.io/service-name=p01 -o yaml\n@k exec deployment/p01 -- wget -qO- -T 2 http://127.0.0.1:80\n' + waitForHttp('p01-client','http://p01','HTTP_FAILED'))],
    solution: [s('Keep the client-facing port and set the backend target port to the actual listener.', "@k patch service p01 --type merge -p '{\"spec\":{\"ports\":[{\"port\":80,\"targetPort\":80}]}}'")],
    verify: [s('Check the original selector and correct port, then require an HTTP response.', "test \"$(@k get service p01 -o jsonpath='{.spec.selector.app}:{.spec.ports[0].targetPort}')\" = p01:80\n" + waitForHttp('p01-client','http://p01','HTTP_OK'))],
    checks: [
      check('The Service still looks for the same Pods', `test "$(@k get service p01 -o jsonpath='{.spec.selector.app}:{.spec.ports[0].port}')" = p01:80`, 'The selector and port 80 were right. Put them back and look further.'),
      answers('p01-client', 'http://p01'),
    ],
    cleanup, sources: [docs('Service port definitions', 'concepts/services-networking/service'), docs('Debug Services', 'tasks/debug/debug-application/debug-service')],
  }, 'm06', ['resources.yaml']),
  practice({
    id: 'p02', title: 'Get a waiting Pod onto its reserved worker',
    objective: 'Read scheduler evidence and allow one designated Pod onto a reserved worker with a narrowly matching toleration.',
    requirements: ['Work in p02. The default worker kv-lab-worker must exist. Leave its teaching taint in place while solving.'],
    initial: 'The starter taints kv-lab-worker with labs.kv.example/p02=reserved:NoSchedule. Pod p02 selects that worker and remains Pending.',
    expected: ['The original Pod tolerates exactly the teaching taint and is assigned to kv-lab-worker.', 'Cleanup removes the annotation and taint added by the starter.'],
    setup: [step('Create the lab-owned taint and pending fixture.', 'bash start.sh')],
    diagnose: [s('Compare the worker taint with the Pod constraints and the FailedScheduling event.', '@k describe pod p02\n@cluster describe node kv-lab-worker')],
    solution: [s('Append a toleration for the key, value and effect, leaving the default tolerations intact. Keep nodeSelector because a toleration permits placement but does not choose a node.', "@k patch pod p02 --type json -p '[{\"op\":\"add\",\"path\":\"/spec/tolerations/-\",\"value\":{\"key\":\"labs.kv.example/p02\",\"operator\":\"Equal\",\"value\":\"reserved\",\"effect\":\"NoSchedule\"}}]'")],
    verify: [s('Wait for readiness and read the assigned node.', "@k wait --for=condition=Ready pod/p02 --timeout=180s\ntest \"$(@k get pod p02 -o jsonpath='{.spec.nodeName}')\" = kv-lab-worker")],
    checks: [
      check('The worker is still reserved', `@cluster get node kv-lab-worker -o jsonpath='{.spec.taints[*].key}' | grep -q labs.kv.example/p02`, 'Keep the taint. Give this one Pod permission instead.'),
      check('The Pod runs on that worker', `@k wait --for=condition=Ready pod/p02 --timeout=20s && test "$(@k get pod p02 -o jsonpath='{.spec.nodeName}')" = kv-lab-worker`, 'Read the FailedScheduling event: kubectl describe pod p02.'),
    ],
    cleanup: [step('Remove the Pod and the worker metadata owned by this exercise.', 'bash cleanup.sh')],
    sources: [docs('Taints and Tolerations', 'concepts/scheduling-eviction/taint-and-toleration')],
  }, 'm07', ['resources.yaml', 'start.sh']),
  practice({
    id: 'p03', title: 'Find out why a claim never gets storage',
    objective: 'Trace why a claim cannot be provisioned, then bind a clean teaching claim without modifying the provisioner.',
    requirements: ['Work in p03 and keep the kind local-path StorageClass. Only replace the unbound teaching claim.'],
    initial: 'PVC p03 stays Pending, and the Pod that uses it waits for storage.',
    expected: ['The replacement claim uses standard and becomes Bound.', 'The consuming Pod reads a file it wrote to the mounted directory.'],
    setup: [start, s('Apply the claim and its consumer.', '@k apply -f claim.yaml -f consumer.yaml')],
    diagnose: [s('Compare the requested class with the available ones. Inspect the storage and scheduling events.', '@cluster get storageclass\n@k describe pvc p03\n@k describe pod p03')],
    solution: [s('Confirm the claim is Pending and has no assigned PV. Recreate the teaching claim with standard and let the existing consumer trigger provisioning.', "if [ \"$(@k get pvc p03 -o jsonpath='{.status.phase}:{.spec.volumeName}')\" != Pending: ]; then\n  echo 'Refusing to replace a claim that is not Pending and unbound.' >&2\n  false\nelse\n  @k delete pvc p03 --wait=false &&\n  @k delete pod p03 --wait=true &&\n  @k wait --for=delete pvc/p03 --timeout=60s &&\n  sed 's/storageClassName: p03-missing/storageClassName: standard/' claim.yaml | @k apply -f - &&\n  @k apply -f consumer.yaml &&\n  @k wait --for=condition=Ready pod/p03 --timeout=180s &&\n  @k exec p03 -- sh -c 'echo storage-ready > /data/marker'\nfi")],
    verify: [s('Wait for the mount, confirm the claim is bound and read back a marker.', "@k wait --for=condition=Ready pod/p03 --timeout=180s\ntest \"$(@k get pvc p03 -o jsonpath='{.spec.storageClassName}:{.status.phase}')\" = standard:Bound\ntest \"$(@k exec p03 -- cat /data/marker)\" = storage-ready")],
    checks: [
      check('The claim has a volume', `test "$(@k get pvc p03 -o jsonpath='{.status.phase}')" = Bound`, 'Compare the class the claim asks for with kubectl get storageclass.'),
      check('The Pod can use it', `@k wait --for=condition=Ready pod/p03 --timeout=20s && test "$(@k exec p03 -- cat /data/marker)" = storage-ready`, 'The Pod should be running with the marker file in /data. The fix step writes it.'),
    ],
    cleanup, sources: [docs('StorageClasses', 'concepts/storage/storage-classes'), docs('Persistent Volumes', 'concepts/storage/persistent-volumes')],
  }, 'm09', ['claim.yaml', 'consumer.yaml']),
  practice({
    id: 'p04', title: 'Grant a ServiceAccount one cross-namespace read',
    objective: 'Use namespaced RBAC to allow access to one ConfigMap while keeping unrelated requests denied.',
    requirements: ['Work in p04 using credentials that can impersonate the teaching ServiceAccount. Reserve namespace kv-lab-p04-target for this exercise.'],
    initial: 'ServiceAccount p04-reader has a ConfigMap read RoleBinding in kv-lab. The target ConfigMap is in a second namespace with no binding for this account.',
    expected: ['The intended ConfigMap read in the target namespace succeeds.', 'The same account is still denied ConfigMap writes, other ConfigMap reads in the target namespace, and Secret reads.'],
    setup: [step('Create the teaching account, home binding and the second namespace.', 'bash start.sh')],
    diagnose: [s('Compare the same read permission across namespaces.', "identity=system:serviceaccount:kv-lab:p04-reader\ntest \"$(@k auth can-i get configmaps --as=\"$identity\")\" = yes\ntest \"$(@cluster -n kv-lab-p04-target auth can-i get configmaps/p04-status --as=\"$identity\")\" = no\n@k get rolebinding p04-reader -o yaml")],
    solution: [s('In the target namespace, grant get only for the named ConfigMap, and bind that Role to the account in kv-lab.', '@cluster -n kv-lab-p04-target create role p04-status-reader --verb=get --resource=configmaps --resource-name=p04-status\n@cluster -n kv-lab-p04-target create rolebinding p04-status-reader --role=p04-status-reader --serviceaccount=kv-lab:p04-reader')],
    verify: [s('Read the actual ConfigMap as the account, then assert the deny boundaries.', "identity=system:serviceaccount:kv-lab:p04-reader\ntest \"$(@cluster -n kv-lab-p04-target get cm p04-status --as=\"$identity\" -o jsonpath='{.data.environment}')\" = teaching\ntest \"$(@cluster -n kv-lab-p04-target auth can-i get configmaps/another --as=\"$identity\")\" = no\ntest \"$(@cluster -n kv-lab-p04-target auth can-i update configmaps/p04-status --as=\"$identity\")\" = no\ntest \"$(@cluster -n kv-lab-p04-target auth can-i get secrets --as=\"$identity\")\" = no")],
    checks: [
      check('The account can read that ConfigMap', `test "$(@cluster -n kv-lab-p04-target get cm p04-status --as=system:serviceaccount:kv-lab:p04-reader -o jsonpath='{.data.environment}')" = teaching`, 'A RoleBinding only works in its own namespace. Create one next to the ConfigMap.'),
      check('It still cannot read or change anything else', `for question in 'get configmaps/another' 'update configmaps/p04-status' 'get secrets'; do test "$(@cluster -n kv-lab-p04-target auth can-i $question --as=system:serviceaccount:kv-lab:p04-reader)" = no; done`, 'Your Role allows too much. Name the one ConfigMap and allow only get.'),
    ],
    cleanup: [step('Remove the home binding and the lab-owned target namespace.', 'bash cleanup.sh')],
    sources: [docs('RBAC RoleBindings and resource names', 'reference/access-authn-authz/rbac')],
  }, 'm11', ['resources.yaml', 'start.sh']),
  practice({
    id: 'p05', title: 'Get a crashing app back on its feet',
    objective: 'Use the logs of a crashed container and its configuration to find why it stops, then repair the cause so that every new Pod starts.',
    requirements: ['Work in p05. Leave the image and the start command of Deployment p05 as they are.'],
    initial: 'Deployment p05 wants two Pods. Both keep starting and stopping, and their restart counts climb.',
    expected: ['The previous logs name what the app is missing.', 'Both Pods stay up, with the setting coming from ConfigMap p05-settings.'],
    setup: [start, s('Create the app and its settings, then give it time to fail.', "@k apply -f resources.yaml\nfor attempt in $(seq 1 60); do\n  reason=$(@k get pods -l app=p05 -o jsonpath='{.items[*].status.containerStatuses[*].state.waiting.reason}')\n  [ \"$reason\" = 'CrashLoopBackOff CrashLoopBackOff' ] && break\n  sleep 2\ndone\n@k get pods -l app=p05")],
    diagnose: [
      s('Look at the Pods, then read what the app said before it stopped.', '@k get pods -l app=p05\n@k logs deployment/p05 --previous'),
      s('Compare that with the settings the app is given.', "@k get deployment p05 -o jsonpath='{.spec.template.spec.containers[0].envFrom}{\"\\n\"}'\n@k get configmap p05-settings -o jsonpath='{.data}{\"\\n\"}'"),
    ],
    solution: [s('The key in the ConfigMap is misspelled. Add the right one, remove the wrong one, and restart, so the Pods do not have to wait for their next try.', "@k patch configmap p05-settings --type merge -p '{\"data\":{\"DATABASE_URL\":\"postgres://db.example:5432/orders\",\"DATABSE_URL\":null}}'\n@k rollout restart deployment/p05")],
    verify: [s('Wait for the rollout, then ask the app for its page.', "@k rollout status deployment/p05 --timeout=180s\n@k exec deployment/p05 -- wget -qO- http://127.0.0.1")],
    checks: [
      check('Both Pods stay up', '@k rollout status deployment/p05 --timeout=30s', 'Read what the app says before it stops: kubectl logs deployment/p05 --previous.'),
      check('The setting comes from the ConfigMap', `test -n "$(@k get configmap p05-settings -o jsonpath='{.data.DATABASE_URL}')"`, 'The app reads its settings from ConfigMap p05-settings. Look closely at the names in it.'),
    ],
    cleanup, sources: [docs('Debug running Pods', 'tasks/debug/debug-application/debug-running-pod'), docs('ConfigMaps', 'concepts/configuration/configmap')],
  }, 'm12', ['resources.yaml']),
  practice({
    id: 'p06', title: 'Move an app from Ingress to Gateway API',
    objective: 'Run the same requests through an Ingress and a Gateway, complete the route that is missing a rule, and retire the Ingress once both agree.',
    requirements: ['Work in p06. The starter runs one more container, kv-lab-gateway, which needs access to Docker. Cleanup removes it.'],
    initial: 'An Ingress sends shop.example.test/api to one app and every other path to another. A Gateway and a first draft of its route are ready to apply.',
    expected: ['The Gateway gives the same two answers as the Ingress did.', 'The Ingress is gone and the app still answers.'],
    setup: [step('Start a controller, the two apps and the Ingress. The first run downloads a few hundred megabytes.', 'bash start.sh')],
    diagnose: [
      step('Send two requests through the Ingress and note who answers.', 'cat ingress.yaml\nbash ask.sh ingress'),
      s('Create the Gateway and the first draft of the route. Then send the same two requests to the Gateway.', "@k apply -f gateway.yaml -f route.yaml\n@k wait --for=condition=Programmed gateway/p06 --timeout=240s\n@k get gateway,httproute -l lab=p06\nbash ask.sh gateway"),
    ],
    solution: [
      s('Add the rule for /api. The longer path wins, so the order of the rules does not matter.', 'diff route.yaml route-complete.yaml || true\n@k apply -f route-complete.yaml\nsleep 3\nbash ask.sh gateway'),
      s('Both ways give the same answers now, so the Ingress can go.', '@k delete -f ingress.yaml'),
    ],
    verify: [s('Read the conditions of the route, then ask once more without the Ingress.', "@k get httproute p06 -o jsonpath='{range .status.parents[0].conditions[*]}{.type}={.status}{\"\\n\"}{end}'\nbash ask.sh gateway")],
    checks: [
      check('The Gateway sends /api to the API app', "bash ask.sh gateway | grep -q '^/api *answered by api$'", 'Compare the paths in ingress.yaml with the rules of the HTTPRoute.'),
      check('Every other path still goes to the shop', "bash ask.sh gateway | grep -q '^/ *answered by shop$'", 'Keep the rule for / next to the new one.'),
      check('The Ingress is gone', 'test -z "$(@k get ingress p06 --ignore-not-found -o name)"', 'Delete the Ingress once the Gateway gives the same answers.'),
    ],
    cleanup, sources: [{ title: 'Migrating from Ingress', url: 'https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/' }, docs('Ingress', 'concepts/services-networking/ingress'), { title: 'cloud-provider-kind', url: 'https://github.com/kubernetes-sigs/cloud-provider-kind' }],
  }, 'm08', ['start.sh', 'ask.sh', 'app.yaml', 'ingress.yaml', 'gateway.yaml', 'route.yaml', 'route-complete.yaml']),
];
