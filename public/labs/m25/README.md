# The address works, but the name does not

Troubleshooting challenge

## Objective

A new policy lets the client call only the web app. Now the client cannot find the app by its name. Find out why, and repair it.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Leave the policy m25-only-web as it is.

**Initial state**

At first the client can open http://m25. Then somebody adds a policy, and the name stops working.

**Expected results**

- The client can open http://m25 again.
- The first policy is still there. A second one opens only the way to DNS.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Check that the page opens. Then add the policy and check again.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m25 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m25-client --timeout=180s
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m25-client -- sh -c 'if wget -qO- -T 2 http://m25 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_OK ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_OK
     kubectl --context kind-kv-lab -n kv-lab apply -f policy.yaml
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m25-client -- sh -c 'if wget -qO- -T 2 http://m25 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_FAILED ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_FAILED
   )
   ```

## Diagnose

1. Ask for the name, and then call the address of the Service directly.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab exec m25-client -- cat /etc/resolv.conf
     kubectl --context kind-kv-lab -n kv-lab exec m25-client -- timeout 5 nslookup m25.kv-lab.svc.cluster.local || echo 'NAME: no answer'
     address=$(kubectl --context kind-kv-lab -n kv-lab get service m25 -o jsonpath='{.spec.clusterIP}')
     kubectl --context kind-kv-lab -n kv-lab exec m25-client -- wget -qO- -T 3 "http://$address" | grep -F 'Welcome to nginx!'
     kubectl --context kind-kv-lab -n kv-lab describe networkpolicy m25-only-web
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Open the way to the DNS Pods on port 53, for UDP and TCP.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply -f allow-dns.yaml
   ```

</details>

## Verify

1. Open the page by its name.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get networkpolicy
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m25-client -- sh -c 'if wget -qO- -T 2 http://m25 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_OK ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_OK
   )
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

- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [NetworkPolicies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
