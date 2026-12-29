#!/usr/bin/env bash
# Two people ask for a badge. You decide who gets one.
source "$(dirname "$0")/_common.sh"
command -v openssl >/dev/null || { echo 'Missing dependency: openssl' >&2; exit 2; }
ask() {
  openssl genrsa -out "$1.key" 3072 2>/dev/null
  openssl req -new -key "$1.key" -subj "$2" -out "$1.csr"
  k delete csr "m29-$1" --ignore-not-found >/dev/null
  k apply -f - <<YAML
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata:
  name: m29-$1
  labels:
    lab: m29
spec:
  request: $(base64 < "$1.csr" | tr -d '\n')
  signerName: kubernetes.io/kube-apiserver-client
  expirationSeconds: 86400
  usages:
    - client auth
YAML
}
ask asha /CN=asha/O=bakers
ask helper /CN=helper/O=kubeadm:cluster-admins
rm -f helper.key helper.csr
k apply -f oven.yaml
k rollout status deployment/m29-oven --timeout=180s
k get csr -l lab=m29
