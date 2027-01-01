#!/usr/bin/env bash
# Ask the model one question, from inside its own Pod.
source "$(dirname "$0")/_common.sh"
k exec deployment/m43-model -c model -- curl -sS --max-time 120 http://127.0.0.1:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"What is the capital of India? Answer in one short sentence."}],"max_tokens":30,"temperature":0}' |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["choices"][0]["message"]["content"])'
