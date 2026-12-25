# Move an app from Ingress to Gateway API

Troubleshooting challenge

## Objective

Run the same requests through an Ingress and a Gateway, complete the route that is missing a rule, and retire the Ingress once both agree.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in p06. The starter runs one more container, kv-lab-gateway, which needs access to Docker. Cleanup removes it.

**Initial state**

An Ingress sends shop.example.test/api to one app and every other path to another. A Gateway and a first draft of its route are ready to apply.

**Expected results**

- The Gateway gives the same two answers as the Ingress did.
- The Ingress is gone and the app still answers.

## Setup

1. Start a controller, the two apps and the Ingress. The first run downloads a few hundred megabytes.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Send two requests through the Ingress and note who answers.

   ```bash
   (
     set -euo pipefail
     cat ingress.yaml
     bash ask.sh ingress
   )
   ```

2. Create the Gateway and the first draft of the route. Then send the same two requests to the Gateway.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f gateway.yaml -f route.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Programmed gateway/p06 --timeout=240s
     kubectl --context kind-kv-lab -n kv-lab get gateway,httproute -l lab=p06
     bash ask.sh gateway
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Add the rule for /api. The longer path wins, so the order of the rules does not matter.

   ```bash
   (
     set -euo pipefail
     diff route.yaml route-complete.yaml || true
     kubectl --context kind-kv-lab -n kv-lab apply -f route-complete.yaml
     sleep 3
     bash ask.sh gateway
   )
   ```

2. Both ways give the same answers now, so the Ingress can go.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab delete -f ingress.yaml
   ```

</details>

## Verify

1. Read the conditions of the route, then ask once more without the Ingress.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get httproute p06 -o jsonpath='{range .status.parents[0].conditions[*]}{.type}={.status}{"\n"}{end}'
     bash ask.sh gateway
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the resources created by this exercise.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Migrating from Ingress](https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/)
- [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [cloud-provider-kind](https://github.com/kubernetes-sigs/cloud-provider-kind)
