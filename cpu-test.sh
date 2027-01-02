#!/usr/bin/env bash
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) avx512 $(grep -c avx512f /proc/cpuinfo)"
grep -q avx512f /proc/cpuinfo && { echo "RESULT skipped"; exit 0; }
l=m41; [ $((JOB % 2)) = 0 ] || l=m42
cd public/labs/$l; s=$SECONDS
if bash run.sh >/tmp/out 2>&1 && bash check.sh >>/tmp/out 2>&1; then echo "RESULT $l complete ok $((SECONDS - s)) s"; else echo "RESULT $l FAILED"; fi; tail -60 /tmp/out
exit 0
