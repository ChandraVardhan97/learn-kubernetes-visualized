# Five exam tasks against the clock

Troubleshooting challenge

## Objective

Solve five short tasks, as in the CKA and CKAD exams. Try to stay under 15 minutes.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in the namespace kv-lab, and start from the folder m31.
- Task 1: create a Deployment m31-web with the image nginx:1.28.0-alpine and 3 copies.
- Task 2: make it reachable inside the cluster as the Service m31-web on port 80.
- Task 3: create a ConfigMap m31-menu with the key soup and the value lentil.
- Task 4: create a ServiceAccount m31-bot that may only get and list Pods. Call the Role and the RoleBinding m31-reader.
- Task 5: write the names of all Pods with the label shift=early into the file early.txt, one name on each line.

**Initial state**

Three Pods with the label shift are running. Nothing from the five tasks exists yet.

**Expected results**

- All five tasks are done, and check.sh says so.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the Pods for task 5, and start your timer.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Look at what is there. kubectl can write the YAML for you.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods --show-labels
     kubectl --context kind-kv-lab -n kv-lab create deployment m31-web --image=nginx:1.28.0-alpine --replicas=3 --dry-run=client -o yaml
     kubectl --context kind-kv-lab -n kv-lab create role --help | head -n 20
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Tasks 1 to 3: the app, its Service and the ConfigMap.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab create deployment m31-web --image=nginx:1.28.0-alpine --replicas=3
     kubectl --context kind-kv-lab -n kv-lab expose deployment m31-web --port=80
     kubectl --context kind-kv-lab -n kv-lab create configmap m31-menu --from-literal=soup=lentil
   )
   ```

2. Task 4: the account, its rights, and the link between them.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab create serviceaccount m31-bot
     kubectl --context kind-kv-lab -n kv-lab create role m31-reader --verb=get,list --resource=pods
     kubectl --context kind-kv-lab -n kv-lab create rolebinding m31-reader --role=m31-reader --serviceaccount=kv-lab:m31-bot
   )
   ```

3. Task 5: the names of the early shift.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l shift=early -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' > early.txt
     cat early.txt
   )
   ```

</details>

## Verify

1. Check your own work, as you would in the exam.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m31-web --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab get service,configmap,role,rolebinding
     kubectl --context kind-kv-lab -n kv-lab auth can-i list pods --as=system:serviceaccount:kv-lab:m31-bot
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove everything from the five tasks, and the file early.txt.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [kubectl quick reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/)
- [JSONPath support](https://kubernetes.io/docs/reference/kubectl/jsonpath/)
