#!/usr/bin/env bash
# Puts the three parts of a kubeconfig together: the cluster, the user, and a context that connects them.
source "$(dirname "$0")/_common.sh"
umask 077
k get csr m29-asha -o jsonpath='{.status.certificate}' | python3 -c 'import base64,sys; sys.stdout.buffer.write(base64.b64decode(sys.stdin.read()))' > asha.crt
[ -s asha.crt ] || { rm -f asha.crt; echo 'There is no certificate yet. Approve the request m29-asha first.' >&2; exit 1; }
k config view --minify --raw -o jsonpath='{.clusters[0].cluster.certificate-authority-data}' | python3 -c 'import base64,sys; sys.stdout.buffer.write(base64.b64decode(sys.stdin.read()))' > ca.crt
server=$(k config view --minify -o jsonpath='{.clusters[0].cluster.server}')
file=asha.kubeconfig
rm -f "$file"
kubectl --kubeconfig "$file" config set-cluster mango --server="$server" --certificate-authority=ca.crt --embed-certs
kubectl --kubeconfig "$file" config set-credentials asha --client-certificate=asha.crt --client-key=asha.key --embed-certs
kubectl --kubeconfig "$file" config set-context asha --cluster=mango --user=asha --namespace=kv-lab
kubectl --kubeconfig "$file" config use-context asha
