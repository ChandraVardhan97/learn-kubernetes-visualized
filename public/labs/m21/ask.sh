#!/usr/bin/env bash
# Talks to the pretend model servers from inside the cluster.
source "$(dirname "$0")/_common.sh"
servers='m21-models-0 m21-models-1'

# Asks both servers how many requests they work on and how many wait.
waiting() {
  k exec m21-client -- sh -c "for server in $servers; do
    wget -qO- -T 3 http://\$server.m21-models:8000/metrics | awk -v name=\$server '/^vllm:num_requests_running/{r=\$2} /^vllm:num_requests_waiting/{w=\$2} END{print name, r+0, w+0}'
  done"
}

# Sends short questions at the same time and prints how long each one took.
questions() { # address, number of questions
  k exec m21-client -- sh -c "for number in \$(seq 1 $2); do
    ( { time wget -qO /dev/null --header 'Content-Type: application/json' --post-data '{\"model\":\"practice-model\",\"prompt\":\"hi\",\"max_tokens\":3,\"ignore_eos\":true}' http://$1:8000/v1/completions; } 2>&1 |
      awk -v number=\$number '/^real/{sub(\"m\", \"\", \$2); sub(\"s\", \"\", \$3); printf \"  question %d answered after %.1f s\\n\", number, \$2 * 60 + \$3}' ) &
  done; wait"
}

case "${1:-}" in
  waiting)
    waiting | awk '{printf "%s: %d running, %d waiting\n", $1, $2, $3}'
    ;;
  busy)
    # Two long stories of 200 tokens each, both for server 0. It writes them one after the other.
    k exec m21-client -- sh -c "for number in 1 2; do
      nohup wget -qO /dev/null --header 'Content-Type: application/json' --post-data '{\"model\":\"practice-model\",\"prompt\":\"a long story\",\"max_tokens\":200,\"ignore_eos\":true}' http://m21-models-0.m21-models:8000/v1/completions >/dev/null 2>&1 &
    done; sleep 2"
    echo 'Server m21-models-0 has two long stories to write, about 40 seconds of work.'
    ;;
  service)
    echo 'Six short questions through the Service:'
    questions m21-models 6
    ;;
  pick)
    # This is what an endpoint picker does for every request: look first, then choose.
    choice=$(waiting | sort -n -k3,3 -k2,2 | awk 'NR==1{print $1}')
    echo "Shortest queue: $choice. Six short questions to that server:"
    result=$(questions "$choice.m21-models" 6)
    echo "$result"
    [ "$(grep -c answered <<<"$result")" = 6 ] && awk '$5 > 6 {slow=1} END{exit slow}' <<<"$result"
    ;;
  *) echo 'Usage: bash ask.sh waiting|busy|service|pick' >&2; exit 2 ;;
esac
