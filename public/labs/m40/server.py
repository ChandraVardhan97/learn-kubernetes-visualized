"""The door of the tiny engine: a small part of the API that vLLM has, on port 8000."""
import json
import queue
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from engine import Engine, Request
from model import Model, Words

NAME = "HuggingFaceTB/SmolLM2-360M-Instruct"
model, words = Model(), Words()
engine, inbox = Engine(model), queue.Queue()


def work():
    """Only this thread touches the engine. All others put their requests into the inbox."""
    while True:
        # With nothing to do, wait for the next request. Otherwise, only look if there is one.
        busy = engine.running or engine.waiting
        try:
            while True:
                engine.add(inbox.get(block=not busy))
                busy = True
        except queue.Empty:
            engine.step()


class Door(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_):
        pass

    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/health":
            self.reply(200, {})
        else:
            self.reply(404, {"error": "This tiny server has only /health and /v1/chat/completions"})

    def do_POST(self):
        order = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path != "/v1/chat/completions" or "messages" not in order:
            return self.reply(404, {"error": "Send messages to /v1/chat/completions"})
        news = queue.Queue()
        request = Request(words.chat(order["messages"]), order.get("max_tokens") or 128,
                          None if order.get("ignore_eos") else words.end, lambda _, token: news.put((token, request.reason)))
        inbox.put(request)
        if order.get("stream"):
            self.stream(request, news)
        else:
            while news.get()[1] is None:
                pass
            self.reply(200, {"object": "chat.completion", "model": NAME, "usage": self.usage(request), "choices": [
                {"index": 0, "message": {"role": "assistant", "content": self.text(request)}, "finish_reason": request.reason}]})

    @staticmethod
    def text(request):
        return words.text([token for token in request.answer if token != words.end])

    @staticmethod
    def usage(request):
        return {"prompt_tokens": request.prompt, "completion_tokens": len(request.answer),
                "total_tokens": len(request.tokens), "prompt_tokens_details": {"cached_tokens": request.reused}}

    def stream(self, request, news):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Connection", "close")
        self.end_headers()

        def send(data):
            self.wfile.write(f"data: {data}\n\n".encode())
            self.wfile.flush()

        # Some letters, such as an emoji, need several tokens. So send only what is new in the complete text.
        tokens, sent, reason = [], "", None
        while reason is None:
            token, reason = news.get()
            tokens += [token] if token != words.end else []
            text = words.text(tokens)
            if text.endswith("\ufffd") and reason is None:
                continue
            send(json.dumps({"object": "chat.completion.chunk", "model": NAME, "choices": [
                {"index": 0, "delta": {"content": text[len(sent):]}, "finish_reason": reason}]}))
            sent = text
        send(json.dumps({"object": "chat.completion.chunk", "model": NAME, "choices": [], "usage": self.usage(request)}))
        send("[DONE]")
        self.close_connection = True


threading.Thread(target=work, daemon=True).start()
print("The tiny engine is open.", flush=True)
ThreadingHTTPServer(("0.0.0.0", 8000), Door).serve_forever()
