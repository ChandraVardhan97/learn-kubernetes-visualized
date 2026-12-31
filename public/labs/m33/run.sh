#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
python3 look.py tokens 'The Mango Tree serves biryani.'
python3 look.py prompt 'What does a waiter do?'
python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1
python3 look.py ask 'List five dishes, one per line, numbered.' --stop '4.'
