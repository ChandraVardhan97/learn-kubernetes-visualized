#!/usr/bin/env bash
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) bf16 $(grep -c avx512_bf16 /proc/cpuinfo) avx512 $(grep -c avx512f /proc/cpuinfo) stepping $(grep -m1 stepping /proc/cpuinfo | grep -oE '[0-9]+') ucode $(grep -m1 microcode /proc/cpuinfo | cut -d: -f2) kernel $(uname -r)"
grep -q avx512_bf16 /proc/cpuinfo && { echo "RESULT has bf16, skipped"; exit 0; }
grep -q avx512f /proc/cpuinfo || { echo "RESULT only avx2, skipped"; exit 0; }
source public/labs/m38/_common.sh
one() {
  s=$SECONDS
  if bash start.sh "$2" >/tmp/out 2>&1; then echo "RESULT $1 ok $((SECONDS - s)) s"; else
    echo "RESULT $1 CRASH"
    docker logs kv-model 2>&1 | grep -v Route | grep -v 'core.py:1368\|async_llm.py:843' | head -150
    docker inspect kv-model -f '{{json .State}}'
    sudo dmesg | tail -25; free -m
  fi
}
for i in 1 2 3; do one "start $i" good; done
kind create cluster --name t >/dev/null 2>&1; echo "RESULT kind $?"
for i in 1 2 3; do one "start with kind $i" good; done
