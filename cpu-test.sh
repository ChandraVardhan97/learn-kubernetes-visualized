#!/usr/bin/env bash
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) avx512 $(grep -c avx512f /proc/cpuinfo)"
grep -q avx512f /proc/cpuinfo && { echo "RESULT skipped"; exit 0; }
grep -q 7763 /proc/cpuinfo && { echo "RESULT skipped"; exit 0; }
labs="m32 m33 m36 m37 m38 m39 m41 m42"
for l in $labs; do
  cd public/labs/$l; a=; [ $l != m41 ] || a=plain; [ $l != m42 ] || a=vllm
  case $l in m37|m39) a=128M ;; esac
  s=$SECONDS
  if bash start.sh $a >/tmp/out 2>&1; then echo "RESULT $l ok $((SECONDS - s)) s, $(grep -o 'then .*' /tmp/out)"; else echo "RESULT $l CRASH"; tail -20 /tmp/out; docker logs kv-model 2>&1 | tail -20; sudo dmesg | grep trap; fi
  bash cleanup.sh >/dev/null; cd - >/dev/null
done
exit 0
