#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
bash shrink.sh look
bash shrink.sh try 16 8 4 3 2 1
bash shrink.sh make 8 4
bash shrink.sh tiny
