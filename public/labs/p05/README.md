# Get a crashing app back on its feet

Troubleshooting challenge

## Objective

Use the logs of a crashed container and its configuration to find why it stops, then repair the cause so that every new Pod starts.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in p05. Leave the image and the start command of Deployment p05 as they are.

**Initial state**

Deployment p05 wants two Pods. Both keep starting and stopping, and their restart counts climb.

**Expected results**

- The previous logs name what the app is missing.
- Both Pods stay up, with the setting coming from ConfigMap p05-settings.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the app and its settings, then give it time to fail.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     for attempt in $(seq 1 60); do
       reason=$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=p05 -o jsonpath='{.items[*].status.containerStatuses[*].state.waiting.reason}')
       [ "$reason" = 'CrashLoopBackOff CrashLoopBackOff' ] && break
       sleep 2
     done
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=p05
   )
   ```

## Diagnose

1. Look at the Pods, then read what the app said before it stopped.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=p05
     kubectl --context kind-kv-lab -n kv-lab logs deployment/p05 --previous
   )
   ```

2. Compare that with the settings the app is given.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get deployment p05 -o jsonpath='{.spec.template.spec.containers[0].envFrom}{"\n"}'
     kubectl --context kind-kv-lab -n kv-lab get configmap p05-settings -o jsonpath='{.data}{"\n"}'
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The key in the ConfigMap is misspelled. Add the right one, remove the wrong one, and restart, so the Pods do not have to wait for their next try.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab patch configmap p05-settings --type merge -p '{"data":{"DATABASE_URL":"postgres://db.example:5432/orders","DATABSE_URL":null}}'
     kubectl --context kind-kv-lab -n kv-lab rollout restart deployment/p05
   )
   ```

</details>

## Verify

1. Wait for the rollout, then ask the app for its page.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/p05 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab exec deployment/p05 -- wget -qO- http://127.0.0.1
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

- [Debug running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)
- [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/)
