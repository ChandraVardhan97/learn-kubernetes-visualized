"""Two servers and one crowd. Do both servers do everything, or does one read and the other one write?"""
import argparse
import http.client
import json
import pathlib
import random
import statistics
import sys
import threading
import time

READER, WRITER = 8001, 8002  # Who reads and who writes, when the work is split.
PLACES = 8  # Each server has places for eight guests.
SECONDS = 30
LONG = 100  # With the plan "rule", only prompts with more words than this go to the reader.
WORDS = "soup bread mango rice lentil spoon table guest kitchen menu salt lemon plate oven basil".split()
RESULTS = pathlib.Path(__file__).parent / "results"


def words(count):
    return " ".join(random.choice(WORDS) for _ in range(count))


def call(port, path, body):
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=180)
    connection.request("POST", path, json.dumps(body), {"Content-Type": "application/json"})
    reply = connection.getresponse()
    if reply.status != 200:
        raise OSError(f"The server on port {port} said {reply.status}: {reply.read()[:200]!r}")
    return reply


class Seats:
    """Who sits where. This is the picker of our little system."""

    def __init__(self):
        self.free = {READER: list(range(PLACES)), WRITER: list(range(PLACES))}
        self.change = threading.Condition()

    def take(self, ports):
        with self.change:
            self.change.wait_for(lambda: any(self.free[port] for port in ports))
            port = max(ports, key=lambda port: len(self.free[port]))  # the server with the fewest guests
            return port, self.free[port].pop()

    def leave(self, port, place):
        with self.change:
            self.free[port].append(place)
            self.change.notify_all()


def read(port, place, prompt):
    """Read the prompt and write nothing. The notes (the KV cache) stay at this place."""
    return json.load(call(port, "/completion", {"prompt": prompt, "n_predict": 0, "id_slot": place}))["timings"]


def move(place, target):
    """Carry the notes from a place at the reader to a place at the writer."""
    name = f"place-{place}.notes"
    saved = json.load(call(READER, f"/slots/{place}?action=save", {"filename": name}))
    json.load(call(WRITER, f"/slots/{target}?action=restore", {"filename": name}))
    return saved


def write(port, place, prompt, length):
    """Write the answer. Returns the text and the moment of each word."""
    text, moments = "", []
    for line in call(port, "/completion", {"prompt": prompt, "n_predict": length, "id_slot": place, "stream": True,
                                           "temperature": 0, "ignore_eos": True}):
        if line.startswith(b"data: {"):
            event = json.loads(line[6:])
            if event.get("tokens"):
                moments.append(time.perf_counter())
            text += event.get("content", "")
    return text, moments


def serve(seats, plan, prompt, length):
    began = time.perf_counter()
    split = plan == "split" or (plan == "rule" and len(prompt.split()) > LONG)
    port, place = seats.take([READER, WRITER] if plan == "together" else [WRITER])
    try:
        if split:
            _, desk = seats.take([READER])
            try:
                read(READER, desk, prompt)
                move(desk, place)
            finally:
                seats.leave(READER, desk)
        _, moments = write(port, place, prompt, length)
    finally:
        seats.leave(port, place)
    return {"first": moments[0] - began, "gaps": [b - a for a, b in zip(moments, moments[1:])], "moments": moments}


def crowd(kind, plan, name):
    """texts: four chats, and a long text every four seconds. chat: twelve chats and no long texts."""
    random.seed(47)
    seats, results, failures, threads = Seats(), {"chat": [], "text": []}, [], []
    began = time.perf_counter()
    stop = began + SECONDS

    def visit(group, prompt, length):
        try:
            results[group].append(serve(seats, plan, prompt, length))
        except (OSError, http.client.HTTPException, KeyError, IndexError) as error:
            failures.append(error)

    def chat(number):
        while time.perf_counter() < stop and not failures:
            visit("chat", f"{time.time()} {number} " + words(15), 60)

    def start(target, *arguments):
        threads.append(threading.Thread(target=target, args=arguments))
        threads[-1].start()

    for number in range(4 if kind == "texts" else 12):
        start(chat, number)
    for number in range(SECONDS // 4 if kind == "texts" else 0):
        time.sleep(max(0, began + 1 + 4 * number - time.perf_counter()))
        start(visit, "text", f"{time.time()} {number} " + words(600), 20)
    for thread in threads:
        thread.join()
    if failures:
        sys.exit(f"{len(failures)} requests failed: {failures[0]}")
    everything = results["chat"] + results["text"]
    report = {
        "speed": sum(moment <= stop for result in everything for moment in result["moments"]) / SECONDS,
        "pause": max(max(result["gaps"]) for result in results["chat"]),
        "chat": statistics.median(result["first"] for result in results["chat"]),
        "text": statistics.median(result["first"] for result in results["text"]) if results["text"] else None,
    }
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"{kind}-{name}.json").write_text(json.dumps(report))
    print(f"Crowd {kind}, plan {name}")
    print(f"  tokens per second, all guests together      {report['speed']:6.0f}")
    print(f"  longest pause in the middle of a chat       {report['pause']:6.2f} s")
    print(f"  wait for the first word, chat (median)      {report['chat']:6.2f} s")
    if results["text"]:
        print(f"  wait for the first word, long text (median) {report['text']:6.2f} s")


def show_move():
    """One text, read by the first server and answered by the second one."""
    random.seed(1)
    prompt = f"{time.time()} " + words(800)
    timings = read(READER, 0, prompt)
    began = time.perf_counter()
    saved = move(0, 0)
    took = time.perf_counter() - began
    far, _ = write(WRITER, 0, prompt, 30)
    near, _ = write(READER, 0, prompt, 30)
    print(f"  the first server read     {saved['n_saved']} tokens in {timings['prompt_ms'] / 1000:.2f} s")
    print(f"  its notes                 {saved['n_written'] / 1e6:.1f} MB, {saved['n_written'] / saved['n_saved']:,.0f} bytes per token")
    print(f"  carried to the second     in {took:.2f} s")
    print("  the same answer?          " + ("yes, word for word" if far == near else "NO"))
    if far != near:
        sys.exit(1)


def verdict():
    def load(name):
        path = RESULTS / f"{name}.json"
        if not path.exists():
            kind, plan = name.split("-")
            sys.exit(f"Missing measurement: python3 share.py {kind} {plan}")
        return json.loads(path.read_text())

    texts, texts_rule, chat, chat_rule = (load(n) for n in ("texts-together", "texts-rule", "chat-together", "chat-rule"))
    good = True
    for claim, right in (
        ("With long texts, splitting makes the longest pause much shorter.", texts_rule["pause"] < 0.6 * texts["pause"]),
        ("With short questions only, splitting makes the whole system slower.", chat_rule["speed"] < 0.9 * chat["speed"]),
    ):
        print(("  yes  " if right else "  NO   ") + claim)
        good = good and right
    print("Splitting is a choice for a workload, and not an upgrade." if good
          else "Your numbers say something else. Stop other programs, and measure again.")
    sys.exit(0 if good else 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("what", choices=["move", "texts", "chat", "verdict"])
    parser.add_argument("plan", nargs="?", choices=["together", "split", "rule"])
    parser.add_argument("--name", help="save the result under another name")
    wanted = parser.parse_args()
    if wanted.what == "move":
        show_move()
    elif wanted.what == "verdict":
        verdict()
    elif wanted.plan:
        crowd(wanted.what, wanted.plan, wanted.name or wanted.plan)
    else:
        parser.error("choose a plan: together, split or rule")
