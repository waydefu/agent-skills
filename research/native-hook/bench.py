"""Opt-in bounded CLI benchmark; does not start a host or measure true cold cache."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import random
import statistics
import subprocess as sp
import time

LAB = Path(__file__).resolve().parent
ROOT = LAB.parents[1]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("pin")
    p.add_argument("bundle", type=Path)
    p.add_argument("--seed", type=int, default=123)
    p.add_argument("--host", choices=("claude","codex","muse"), default="claude")
    p.add_argument("--event", choices=("SessionStart","SubagentStart"), default="SessionStart")
    p.add_argument("--samples", type=int, default=40, choices=(10,20,40))
    a = p.parse_args()
    bundle = a.bundle.resolve()
    env = {k:v for k,v in os.environ.items() if k not in ("NODE_OPTIONS", "NODE_PATH")}
    sp.run(["node", LAB / "lab.mjs", "verify", a.pin, bundle],
           env=env, check=True, capture_output=True, timeout=45)
    commands = {"node":["node",ROOT / "hooks/session-start.mjs"],"c17":[bundle / "hook-native"]}

    def one(name):
        t = time.perf_counter_ns()
        r = sp.run([*commands[name], a.host, a.event], cwd=bundle, env=env, input=b"{}",
                   capture_output=True, timeout=5)
        n = time.perf_counter_ns() - t
        raw = (r.returncode, r.stdout, r.stderr)
        if r.returncode != 0 or not r.stdout or r.stderr:
            raise RuntimeError(f"{name} returned unexpected status/output; block invalid")
        return n, raw

    n0, gold = one("node")
    c0, first = one("c17")
    if first != gold:
        raise RuntimeError("first timed pair mismatch")
    for order in [("node","c17"),("c17","node"),("node","c17")]:
        for label in order:
            if one(label)[1] != gold:
                raise RuntimeError("warm-up pair mismatch")
    orderings = [("node","c17"),("c17","node")] * (a.samples // 2)
    random.Random(a.seed).shuffle(orderings)
    rows = []
    for index, order in enumerate(orderings):
        row = {"pair":index+1,"first":order[0]}
        for label in order:
            elapsed, obs = one(label)
            if obs != gold:
                raise RuntimeError(f"pair {index+1}: {label} parity failure; block invalid")
            row[label+"_ns"] = elapsed
        rows.append(row)

    def stats(label):
        vals = sorted(row[label+"_ns"] for row in rows)
        return {"p50_ns":statistics.median(vals),"p95_ns":vals[(95*len(vals)+99)//100-1]}

    manifest = json.loads((bundle/"manifest.json").read_text())
    print(json.dumps({"pin":a.pin,"system":platform.machine(),"kernel":platform.release(),
        "manifest":manifest,"host":a.host,"event":a.event,"seed":a.seed,
        "first_timed_cache_unknown_ns":{"node":n0,"c17":c0},
        "stdout_sha256":hashlib.sha256(gold[1]).hexdigest(),
        "stderr_sha256":hashlib.sha256(gold[2]).hexdigest(),"exit":gold[0],
        "node":stats("node"),"c17":stats("c17"),
        "paired_median_improvement_ns":statistics.median(r["node_ns"]-r["c17_ns"] for r in rows),
        "pairs":rows},indent=2))


if __name__ == "__main__":
    main()
