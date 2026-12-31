"""Ask the server itself: where do the requests spend their time?"""
import re
import sys
import threading
import time
import urllib.request

import load

NAMES = {"queue": "vllm:request_queue_time_seconds", "read": "vllm:request_prefill_time_seconds", "write": "vllm:request_decode_time_seconds"}


def scrape():
    """Read /metrics and add up the lines that differ only in their labels."""
    values = {}
    try:
        with urllib.request.urlopen(load.SERVER + "/metrics", timeout=30) as response:
            text = response.read().decode()
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")
    for name, value in re.findall(r"^(vllm:\w+)(?:\{.*\})? (\S+)$", text, re.MULTILINE):
        values[name] = values.get(name, 0) + float(value)
    return values


def main():
    guests = int(sys.argv[1]) if len(sys.argv) > 1 else 8
    load.warm_up()
    before = scrape()
    samples = []
    done = threading.Event()

    def watch():
        while not done.wait(0.25):
            samples.append(scrape())

    watcher = threading.Thread(target=watch)
    watcher.start()
    results, seconds = load.closed(guests, 2)
    done.set()
    watcher.join()
    after = scrape()
    gain = {name: after[name] - before.get(name, 0) for name in after}
    count = gain["vllm:request_queue_time_seconds_count"]
    peak = lambda name: max(sample[name] for sample in samples)
    average = lambda name: sum(sample[name] for sample in samples) / len(samples)
    print(f"{guests} guests, {len(results)} requests in {seconds:.0f} s, {sum(r['tokens'] for r in results) / seconds:.0f} tokens per second")
    print("\nWhere an average request spent its time")
    for label, name in (("waiting in the queue", "queue"), ("reading the prompt", "read"), ("writing the answer", "write")):
        print(f"  {label:22}{gain[NAMES[name] + '_sum'] / count:6.2f} s")
    print("\nHow full the server was")
    print(f"  requests in the batch {average('vllm:num_requests_running'):6.1f} on average, {peak('vllm:num_requests_running'):.0f} at the peak")
    print(f"  requests in the queue {average('vllm:num_requests_waiting'):6.1f} on average, {peak('vllm:num_requests_waiting'):.0f} at the peak")
    steps = gain["vllm:iteration_tokens_total_count"]
    print(f"  tokens in one step    {gain['vllm:iteration_tokens_total_sum'] / max(steps, 1):6.1f} on average, in {steps:.0f} steps")
    print(f"  memory for notes      {average('vllm:kv_cache_usage_perc'):6.0%} on average, {peak('vllm:kv_cache_usage_perc'):.0%} at the peak")
    print(f"  guests pushed out     {gain['vllm:num_preemptions_total']:6.0f}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
