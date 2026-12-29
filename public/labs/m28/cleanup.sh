#!/usr/bin/env bash
# Removes the three practice machines. The cluster kv-lab is not touched.
set -euo pipefail
unused=$(mktemp)
trap 'rm -f "$unused"' EXIT
kind delete cluster --name kv-build --kubeconfig "$unused"
