#!/usr/bin/env bash
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) avx512 $(grep -c avx512f /proc/cpuinfo)"
grep -q avx512f /proc/cpuinfo && { echo "RESULT skipped"; exit 0; }
grep -q 7763 /proc/cpuinfo && { echo "RESULT skipped"; exit 0; }
for l in m32 m33 m36 m37 m38 m39 m42; do
  cd public/labs/$l; a=; [ $l != m42 ] || a=vllm
  case $l in m37|m39) a=128M ;; esac
  s=$SECONDS
  if bash start.sh $a >/tmp/out 2>&1; then echo "RESULT $l ok $((SECONDS - s)) s, $(grep -o 'then .*' /tmp/out)"; else echo "RESULT $l CRASH"; tail -20 /tmp/out; fi
  grep "hides some" /tmp/out; bash cleanup.sh >/dev/null; ls -A | grep builder; cd - >/dev/null
done
cd public/labs/m41; s=$SECONDS
if bash run.sh >/tmp/out 2>&1 && bash check.sh >>/tmp/out 2>&1; then echo "RESULT m41 complete ok $((SECONDS - s)) s"; else echo "RESULT m41 FAILED"; fi; tail -60 /tmp/out
sudo dmesg | grep 'trap invalid'
exit 0
