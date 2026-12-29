import { answers, cleanup, docs, kubectl as k, readyPods, step, type Exercise } from './lab-format';

export const serviceLab: Exercise = {
  id: 'm06',
  title: 'Find out why every request fails',
  kind: 'challenge',
  objective: 'Every request to a Service fails although its Pods are healthy. Find the cause and fix it without touching the Pods.',
  requirements: ['Run the commands in the folder m06. The practice cluster has everything else.'],
  initial: 'The start script creates Deployment m06, Service m06 and Pod m06-client. It checks that the page loads and then breaks one thing. The web Pods stay ready, and the name of the Service still works.',
  expected: ['Service m06 finds the Pods with the label app=m06, and at least one is ready.', 'A new request from m06-client gets the nginx page. The Deployment and the client are the same as before.'],
  setup: [step('Create everything, then break it. At the end the name works and the page does not.', 'bash start.sh')],
  diagnose: [
    step('Check that the web Pods are ready, and note their app label.', `${k} get deployment m06\n${k} get pods -l app=m06 --show-labels`),
    step('Compare what the Service looks for with the labels of the Pods. The list of addresses, the EndpointSlice, should be empty.', `${k} get service m06 -o jsonpath='{.spec.selector}{"\\n"}'\n${k} get endpointslices -l kubernetes.io/service-name=m06 -o yaml`),
    step('Look up the name of the Service from the client, then ask for the page. The lookup works. The second command prints HTTP_FAILED.', `${k} exec m06-client -- nslookup m06.kv-lab.svc.cluster.local\n${k} exec m06-client -- sh -c 'if wget -qO- -T 2 http://m06 >/dev/null; then echo HTTP_OK; else echo HTTP_FAILED; fi'`),
  ],
  solution: [
    step('The name leads to the Service, and the selector decides which Pods stand behind it. Change the selector so that it fits the web Pods.', `${k} patch service m06 --type merge -p '{"spec":{"selector":{"app":"m06"}}}'`),
    step('Now run the check in the last step. The change can take a moment to reach every node.'),
  ],
  verify: [step('Wait until the Service has a ready Pod and the client gets its page.', 'bash verify.sh')],
  checks: [readyPods('m06', 2), answers('m06-client', 'http://m06')],
  cleanup,
  sources: [docs('Debug Services', 'tasks/debug/debug-application/debug-service'), docs('EndpointSlices', 'concepts/services-networking/endpoint-slices')],
};
