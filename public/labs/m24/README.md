# Build your own image and release a new version

Guided exercise

## Objective

Pack a small web page into an image, run it, and move all visitors to a new version with one change.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Docker must be running. The nodes of the practice cluster get the image from your computer, so you need no registry.

**Initial state**

You have a Dockerfile and a page. No image and no app exist yet.

**Expected results**

- The images kv-m24:1.0 and kv-m24:2.0 are on the nodes.
- At first the visitors see menu 1. After one change in the Service they see menu 2.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Build version 1.0, carry it to the nodes and start it.

   ```bash
   (
     set -euo pipefail
     docker build -t kv-m24:1.0 .
     kind load docker-image kv-m24:1.0 --name kv-lab
     kubectl --context kind-kv-lab -n kv-lab apply -f blue.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m24-blue --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m24-client --timeout=180s
   )
   ```

## Diagnose

1. Read the Dockerfile. Then ask the app for its page.

   ```bash
   (
     set -euo pipefail
     cat Dockerfile
     kubectl --context kind-kv-lab -n kv-lab get deployment m24-blue
     kubectl --context kind-kv-lab -n kv-lab exec m24-client -- wget -qO- -T 5 http://m24
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Build version 2.0 with a new page and start it next to the old one. The visitors still see menu 1.

   ```bash
   (
     set -euo pipefail
     folder=$(mktemp -d)
     cp Dockerfile "$folder"
     echo 'Menu 2: mango curry' > "$folder/index.html"
     docker build -t kv-m24:2.0 "$folder"
     kind load docker-image kv-m24:2.0 --name kv-lab
     kubectl --context kind-kv-lab -n kv-lab apply -f green.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m24-green --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab exec m24-client -- wget -qO- -T 5 http://m24
   )
   ```

2. Turn the sign at the door: the Service now looks for the green Pods.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab patch service m24 --type merge -p '{"spec":{"selector":{"app":"m24-green"}}}'
   ```

</details>

## Verify

1. Ask for the page again. Now it is menu 2.

   ```bash
   (
     set -euo pipefail
     page=
     for attempt in $(seq 1 30); do
       page=$(kubectl --context kind-kv-lab -n kv-lab exec m24-client -- wget -qO- -T 5 http://m24) || true
       [ "$page" = 'Menu 2: mango curry' ] && break
       sleep 1
     done
     printf '%s\n' "$page"
     test "$page" = 'Menu 2: mango curry'
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the app and the two images from your computer.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Images](https://kubernetes.io/docs/concepts/containers/images/)
- [Managing workloads](https://kubernetes.io/docs/concepts/workloads/management/)
