"""Ask the model on your computer, and print the answer while it is being written."""
import json
import sys
import time
import urllib.request

URL = "http://127.0.0.1:8000/v1/chat/completions"
question = sys.argv[1]

order = {
    "model": "HuggingFaceTB/SmolLM2-360M-Instruct",
    "messages": [{"role": "user", "content": question}],
    "max_tokens": 60,
    "temperature": 0,
    "stream": True,
}
request = urllib.request.Request(
    URL,
    data=json.dumps(order).encode(),
    headers={"Content-Type": "application/json"},
)

start = time.time()
first = None
pieces = 0
with urllib.request.urlopen(request, timeout=300) as response:
    for line in response:
        text = line.decode().strip()
        if not text.startswith("data: ") or text == "data: [DONE]":
            continue
        piece = json.loads(text[6:])["choices"][0]["delta"].get("content")
        if not piece:
            continue
        if first is None:
            first = time.time() - start
        pieces += 1
        print(piece, end="", flush=True)

total = time.time() - start
print(f"\n\nFirst piece after {first:.2f} s. {pieces} pieces in {total:.2f} s.")
