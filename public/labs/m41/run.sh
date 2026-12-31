#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh plain
python3 jobs.py run first
python3 jobs.py run last --clock last
python3 jobs.py compare first last
for bits in 16bit 8bit 4bit; do
  bash start.sh "$bits"
  python3 jobs.py run "$bits" --clock last
  python3 quality.py test "$bits" --show 1
done
python3 jobs.py compare 16bit 8bit 4bit
python3 quality.py compare 16bit 8bit
python3 quality.py compare 16bit 4bit
bash start.sh guess
python3 jobs.py run guess --clock last
python3 jobs.py compare last guess
python3 load.py run guess --guests 8 --rounds 1
bash start.sh plain
python3 load.py run plain --guests 8 --rounds 1
python3 load.py compare plain guess
