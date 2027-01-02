# A group that waits, starts and recovers together

Troubleshooting challenge

## Objective

See groups block each other, let a queue start them as a whole, and then repair a group that looks healthy and does not answer.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m45. You need no GPU. The cluster only counts pretended ones, and small scripts behave like an engine on two machines.
- An internet connection. The first setup fetches LeaderWorkerSet and Kueue, about 100 MB together.
- The lab installs both add-ons in your practice cluster, and the cleanup removes them again.

**Initial state**

Four model servers are wanted, and each is a group of two Pods with one GPU each. The cluster has four GPUs. So two servers should work.

**Expected results**

- Two model servers work, and no GPU is held by a group that cannot start.
- When a worker dies, its whole group starts again and answers.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Install LeaderWorkerSet, and give each worker node two pretended GPUs.

   ```bash
   (
     set -euo pipefail
     bash install.sh groups
     bash gpus.sh
   )
   ```

3. Ask for four model servers.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f scripts.yaml -f group.yaml
     sleep 20
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m45
   )
   ```

## Diagnose

1. How many servers work, and who has the GPUs?

   ```bash
   (
     set -euo pipefail
     bash groups.sh
     kubectl --context kind-kv-lab -n kv-lab get leaderworkerset m45-model
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Install Kueue, and create a queue for four GPUs.

   ```bash
   (
     set -euo pipefail
     bash install.sh queue
     kubectl --context kind-kv-lab -n kv-lab apply -f queue.yaml
   )
   ```

2. Send the same groups through the queue. Only one label is new. Then count again, and ask the servers something.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab delete leaderworkerset m45-model
     kubectl --context kind-kv-lab -n kv-lab wait --for=delete pod -l lab=m45 --timeout=60s
     kubectl --context kind-kv-lab -n kv-lab label --local -f group.yaml kueue.x-k8s.io/queue-name=models -o yaml | kubectl --context kind-kv-lab -n kv-lab apply -f -
     sleep 20
     bash groups.sh
     kubectl --context kind-kv-lab -n kv-lab get workloads
     bash ask.sh
   )
   ```

3. Two groups are enough for now. Let a worker die, as if its machine broke. Look at the Pods, and then ask.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab scale leaderworkerset m45-model --replicas=2
     bash settled.sh
     bash kill.sh
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m45
     bash ask.sh
   )
   ```

4. All Pods are ready, and one server is silent. Tell LeaderWorkerSet to start the whole group again when a part dies.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab patch leaderworkerset m45-model --type=merge -p '{"spec":{"leaderWorkerTemplate":{"restartPolicy":"RecreateGroupOnPodRestart"}}}'
     bash settled.sh
     bash ask.sh
   )
   ```

</details>

## Verify

1. Let a worker die once more. Compare the number of the leader before and after.

   ```bash
   (
     set -euo pipefail
     bash kill.sh
     bash groups.sh
     bash ask.sh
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

- [LeaderWorkerSet: Concepts](https://lws.sigs.k8s.io/docs/concepts/leaderworkerset/)
- [LeaderWorkerSet: Failure handling](https://lws.sigs.k8s.io/docs/concepts/leaderworkerset/failure-handling/)
- [Kueue: Run a LeaderWorkerSet](https://kueue.sigs.k8s.io/docs/tasks/run/leaderworkerset/)
