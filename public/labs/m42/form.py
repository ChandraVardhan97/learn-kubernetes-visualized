"""Turn 24 orders in plain words into JSON, with and without a schema, and count what a program could use."""
import argparse
import concurrent.futures
import json
import random
import sys
import time
import urllib.error
import urllib.request

import load

DISHES = ["lentil soup", "mango curry", "ginger rice", "lemon cake", "onion bread", "mint tea"]
SENTENCES = ["Hello! {n} times the {dish} for table {table}, please.", "Table {table} would like {n} {dish}.",
             "Can you bring {n} {dish} to table {table}?", "We are at table {table}, and we want {n} {dish}."]
NO_ORDER = "Is the terrace open today?"
SCHEMA = {
    "type": "object",
    "properties": {"dish": {"type": "string", "enum": DISHES}, "count": {"type": "integer"}, "table": {"type": "integer"}},
    "required": ["dish", "count", "table"], "additionalProperties": False,
}


def orders():
    dice = random.Random(5)
    for number in range(24):
        n, table = dice.sample(range(2, 20), 2)
        dish = DISHES[number % 6]
        yield SENTENCES[number // 6].format(n=n, dish=dish, table=table), {"dish": dish, "count": n, "table": table}


def ask(sentence, schema):
    question = ("Turn this order into JSON. dish is the name of the dish, count is how many, "
                f"table is the table number.\n\nOrder: {sentence}\n\nJSON:")
    body = {"model": load.MODEL, "messages": [{"role": "user", "content": question}], "max_tokens": 60, "temperature": 0}
    if schema:
        body["response_format"] = {"type": "json_schema", "json_schema": {"name": "order", "schema": SCHEMA}}
    request = urllib.request.Request(load.SERVER + "/v1/chat/completions", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=600) as response:
        return json.load(response)["choices"][0]["message"]["content"]


def usable(text):
    """Would a program accept this? It needs JSON, exactly these fields, and the right types."""
    try:
        data = json.loads(text)
    except ValueError:
        return None
    if not isinstance(data, dict) or set(data) != set(SCHEMA["required"]):
        return None
    return data if type(data["count"]) is int and type(data["table"]) is int and data["dish"] in DISHES else None


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--schema", action="store_true", help="let the engine enforce the schema")
    options = parser.parse_args()
    asked = list(orders())
    began = time.perf_counter()
    try:
        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            texts = list(pool.map(lambda order: ask(order[0], options.schema), asked))
        seconds = time.perf_counter() - began
        nothing = ask(NO_ORDER, options.schema)
    except urllib.error.HTTPError as error:
        sys.exit(f"The server said {error.code}: {error.read().decode()}")
    except OSError as error:
        sys.exit(f"No answer from the server: {error}. Did you run start.sh?")
    data = [usable(text) for text in texts]
    right = [found == wanted for found, (_, wanted) in zip(data, asked)]
    print(f"{'With' if options.schema else 'Without'} a schema, in {seconds:.0f} s:")
    print(f"  a program can use it   {sum(d is not None for d in data):2d} of {len(asked)}")
    print(f"  and it is right        {sum(right):2d} of {len(asked)}")
    for label, wrong in (("cannot be used", [i for i, d in enumerate(data) if d is None]), ("can be used, but is wrong", [i for i, d in enumerate(data) if d and not right[i]])):
        if wrong:
            print(f"  Example that {label}:\n    {asked[wrong[0]][0]}\n    {' '.join(texts[wrong[0]].split())[:140]}")
    print(f"  A guest who ordered nothing:\n    {NO_ORDER}\n    {' '.join(nothing.split())[:140]}")


if __name__ == "__main__":
    main()
