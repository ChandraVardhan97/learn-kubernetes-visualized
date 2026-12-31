"""Look inside: how a text is cut, what the model really reads, and which token it picks."""
import argparse
import collections
import json
import sys
import urllib.error
import urllib.request

SERVER = "http://127.0.0.1:8000"
MODEL = "HuggingFaceTB/SmolLM2-360M-Instruct"


def send(path, order):
    """Send an order as JSON, and return the reply as a dictionary."""
    body = json.dumps({"model": MODEL, **order}).encode()
    request = urllib.request.Request(SERVER + path, data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        sys.exit(f"The server said {error.code}: {error.read().decode()}")
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")


def tokens(options):
    """Show each token between two lines, and count them."""
    reply = send("/tokenize", {"prompt": options.text, "add_special_tokens": False})
    pieces = []
    for number in reply["tokens"]:
        pieces.append(send("/detokenize", {"tokens": [number]})["prompt"])
    print("|" + "|".join(pieces) + "|")
    print(f"{len(options.text)} characters, {len(options.text.encode())} bytes, {reply['count']} tokens")


def messages(options):
    start = [{"role": "system", "content": options.system}] if options.system else []
    return start + [{"role": "user", "content": options.text}]


def prompt(options):
    """Show the complete text that the model reads."""
    reply = send("/tokenize", {"messages": messages(options)})
    print(send("/detokenize", {"tokens": reply["tokens"]})["prompt"])
    print(f"--- {reply['count']} tokens")


def settings(options):
    chosen = {"temperature": options.temperature, "top_p": options.top_p}
    if options.stop:
        chosen["stop"] = [options.stop]
    if options.ignore_eos:
        chosen["ignore_eos"] = True
    return chosen


def draw(options):
    """Pick only the first token, 50 times, and count the results."""
    if options.temperature == 0:
        sys.exit("Temperature 0 always takes the favourite, so there is nothing to draw. Try 0.5.")
    reply = send("/v1/chat/completions", {
        "messages": messages(options), "max_tokens": 1, "n": 50, **settings(options),
    })
    counts = collections.Counter(choice["message"]["content"] for choice in reply["choices"])
    for piece, times in counts.most_common(6):
        print(f"{piece!r:14} {'#' * times} {times}")
    print(f"{len(counts)} different first tokens in 50 draws")


def ask(options):
    """Ask once, and say why the answer ended."""
    reply = send("/v1/chat/completions", {
        "messages": messages(options), "max_tokens": options.max_tokens, **settings(options),
    })
    choice = reply["choices"][0]
    print(choice["message"]["content"])
    print(f"--- finish_reason: {choice['finish_reason']}, stop_reason: {choice.get('stop_reason')}, "
          f"{reply['usage']['completion_tokens']} tokens")


sys.stdout.reconfigure(encoding="utf-8")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("what", choices=["tokens", "prompt", "draw", "ask"])
parser.add_argument("text")
parser.add_argument("--system", help="your own system message")
parser.add_argument("--temperature", type=float, help="0 to 2; without it, draw uses 1 and ask uses 0")
parser.add_argument("--top-p", type=float, default=1)
parser.add_argument("--stop", help="end the answer before this text")
parser.add_argument("--max-tokens", type=int, default=60)
parser.add_argument("--ignore-eos", action="store_true", help="go on after the stop token")
options = parser.parse_args()
if options.temperature is None:
    options.temperature = 1 if options.what == "draw" else 0
{"tokens": tokens, "prompt": prompt, "draw": draw, "ask": ask}[options.what](options)
