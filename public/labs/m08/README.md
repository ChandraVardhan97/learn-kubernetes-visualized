# Let one client back in

Troubleshooting challenge

## Objective

Find the policy that blocks all visitors, and let one client in again.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Use the practice cluster from the setup page. Its network add-on enforces policies.

**Initial state**

At first the client can open the page. Then a policy blocks everybody.

**Expected results**

- The client can open the page again.
- The policy that blocks everybody is still there. A second policy names the one client that may come in.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. First check that the page opens. Then lock the door and check again.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m08 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m08-client --timeout=180s
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m08-client -- sh -c 'if wget -qO- -T 2 http://m08 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_OK ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_OK
     kubectl --context kind-kv-lab -n kv-lab apply -f deny.yaml
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m08-client -- sh -c 'if wget -qO- -T 2 http://m08 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_FAILED ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_FAILED
   )
   ```

## Diagnose

1. Look at the Pods, their labels, the policy and the list of ready Pods. Then try to open the page.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m08 --show-labels
     kubectl --context kind-kv-lab -n kv-lab get networkpolicy -l lab=m08 -o yaml
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m08
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m08-client -- sh -c 'if wget -qO- -T 2 http://m08 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_FAILED ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_FAILED
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Add a second policy. Policies add up, so this lets the client in, and everybody else stays out.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply -f allow.yaml
   ```

</details>

## Verify

1. Check that both policies exist and that the client gets an answer.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get -f deny.yaml -f allow.yaml
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m08-client -- sh -c 'if wget -qO- -T 2 http://m08 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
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

- [NetworkPolicies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
