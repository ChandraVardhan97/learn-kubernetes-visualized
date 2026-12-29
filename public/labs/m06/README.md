# Find out why every request fails

Troubleshooting challenge

## Objective

Every request to a Service fails although its Pods are healthy. Find the cause and fix it without touching the Pods.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Run the commands in the folder m06. The practice cluster has everything else.

**Initial state**

The start script creates Deployment m06, Service m06 and Pod m06-client. It checks that the page loads and then breaks one thing. The web Pods stay ready, and the name of the Service still works.

**Expected results**

- Service m06 finds the Pods with the label app=m06, and at least one is ready.
- A new request from m06-client gets the nginx page. The Deployment and the client are the same as before.

## Setup

1. Create everything, then break it. At the end the name works and the page does not.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Check that the web Pods are ready, and note their app label.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get deployment m06
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m06 --show-labels
   )
   ```

2. Compare what the Service looks for with the labels of the Pods. The list of addresses, the EndpointSlice, should be empty.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get service m06 -o jsonpath='{.spec.selector}{"\n"}'
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m06 -o yaml
   )
   ```

3. Look up the name of the Service from the client, then ask for the page. The lookup works. The second command prints HTTP_FAILED.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab exec m06-client -- nslookup m06.kv-lab.svc.cluster.local
     kubectl --context kind-kv-lab -n kv-lab exec m06-client -- sh -c 'if wget -qO- -T 2 http://m06 >/dev/null; then echo HTTP_OK; else echo HTTP_FAILED; fi'
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The name leads to the Service, and the selector decides which Pods stand behind it. Change the selector so that it fits the web Pods.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab patch service m06 --type merge -p '{"spec":{"selector":{"app":"m06"}}}'
   ```

2. Now run the check in the last step. The change can take a moment to reach every node.

</details>

## Verify

1. Wait until the Service has a ready Pod and the client gets its page.

   ```bash
   bash verify.sh
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
