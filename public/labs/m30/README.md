# Find the intruder, and cut them off

Troubleshooting challenge

## Objective

Find a hidden program in one of six healthy-looking Pods, isolate this Pod without deleting it, and save the traces.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m30. Do not delete any Pod.
- Put the Pod in quarantine with the label quarantine=yes, and take away its label app. The file quarantine.yaml closes its network.
- Save the list of its processes in the file evidence/processes.txt.

**Initial state**

Three apps are running with two Pods each. In one of the six Pods, there is a program that does not belong there.

**Expected results**

- The infected Pod is still running, but it is alone: no Deployment, no network.
- Each app has two healthy Pods again.
- The traces are saved outside the cluster.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the apps, and let somebody break in.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Look at the Pods first, and then at the names of their processes. Do you notice anything?

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m30
     for pod in $(kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m30 -o name); do
       echo "== $pod"
       kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- ps -o pid,args
     done
   )
   ```

2. Names can be faked. Look at the file behind each process.

   ```bash
   bash look.sh
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Find the Pod that runs a program from /tmp, and put the lid on. The - at the end of app- takes the label away.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f quarantine.yaml
     for pod in $(kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m30 -o name); do
       if kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- test -e /tmp/kworker; then
         kubectl --context kind-kv-lab -n kv-lab label "$pod" app- quarantine=yes
       fi
     done
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m30 --show-labels
   )
   ```

2. Save the traces before anything else happens.

   ```bash
   (
     set -euo pipefail
     mkdir -p evidence
     pod=$(kubectl --context kind-kv-lab -n kv-lab get pods -l quarantine=yes -o name)
     kubectl --context kind-kv-lab -n kv-lab get "$pod" -o yaml > evidence/pod.yaml
     kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- sh -c 'for p in /proc/[0-9]*; do echo "${p#/proc/} $(readlink "$p/exe") $(tr "\0" " " < "$p/cmdline")"; done' > evidence/processes.txt
     kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- tar -cf - /tmp > evidence/tmp.tar
     cat evidence/processes.txt
   )
   ```

</details>

## Verify

1. Count again: three apps with two Pods each, and one Pod alone in the corner.

   ```bash
   (
     set -euo pipefail
     for app in m30-menu m30-orders m30-stock; do kubectl --context kind-kv-lab -n kv-lab rollout status "deployment/$app" --timeout=90s; done
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m30 --show-labels
     ls -l evidence
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the apps, the policy and the folder evidence.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Labels and selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
- [Security checklist](https://kubernetes.io/docs/concepts/security/security-checklist/)
