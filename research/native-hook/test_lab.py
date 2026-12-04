"""Opt-in smoke test using synthetic Git fixtures and an installed C compiler."""
import json
from pathlib import Path
import shutil
import subprocess as sp
import tempfile

LAB = Path(__file__).resolve().parent
ROOT = LAB.parents[1]


def run(*argv, ok=True, contains=None):
    p = sp.run(argv, capture_output=True, text=True, timeout=45)
    assert (p.returncode == 0) == ok, (argv, p.stdout, p.stderr)
    if contains:
        assert contains in p.stderr, (contains, p.stderr)
    return p.stdout.strip()


def main():
    with tempfile.TemporaryDirectory(prefix="native-hook-smoke-") as tmp:
        temp = Path(tmp)
        repo, out = temp / "source", temp / "out"
        (repo / "hooks").mkdir(parents=True)
        out.mkdir()
        candidate = repo / "research/native-hook"
        candidate.mkdir(parents=True)
        for name in ("session-start.mjs", "core.mjs", "bootstrap.txt", "worker.txt"):
            shutil.copyfile(ROOT / "hooks" / name, repo / "hooks" / name)
        for name in ("lab.mjs", "hook.c"):
            shutil.copyfile(LAB / name, candidate / name)
        git = ("git", "-C", repo, "-c", "core.hooksPath=/dev/null",
               "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
               "-c", "commit.gpgsign=false")
        run(*git, "init", "-q")

        def pin():
            run(*git, "add", "--all")
            run(*git, "commit", "-qm", "synthetic test fixture")
            return run(*git, "rev-parse", "HEAD")

        cmd = ("node", candidate / "lab.mjs")
        boot = repo / "hooks/bootstrap.txt"
        body = '臺灣😀 "quote"\\path\n內文\t尾'
        boot.write_bytes((" \t" + body + "\r\n").encode("utf-8"))
        first = pin()
        a = Path(run(*cmd, "build", first, out))
        b = Path(run(*cmd, "build", first, out))
        ma, mb = (json.loads((d / "manifest.json").read_text()) for d in (a, b))
        assert ma == mb and ma["cases"] == 15
        assert (a / "hook-native").read_bytes() == (b / "hook-native").read_bytes()
        assert json.loads(run(a / "hook-native", "muse", "SessionStart")) == {"additionalContext": body}
        run(*cmd, "verify", first, a)
        run(*cmd, "build", first, repo, ok=False, contains="outside the repo")
        boot.write_bytes(boot.read_bytes() + b" ")
        run(*cmd, "verify", first, a, ok=False, contains="source inputs differ")
        new = pin()
        run(*cmd, "verify", new, a, ok=False, contains="pin mismatch")
        original = (a / "hook-native").read_bytes()
        (a / "hook-native").write_bytes(original + b"x")
        run(*git, "checkout", "-q", "--detach", first)
        run(*cmd, "verify", first, a, ok=False, contains="artifact digest mismatch")
        (a / "hook-native").write_bytes(original)
        run(*cmd, "verify", first, a)
        boot.write_text("😀" * 600)
        limit = pin()
        run(*cmd, "build", limit, out)
        for contents in ("😀" * 601, "  \t\n", None):
            if contents is None:
                boot.unlink()
            else:
                boot.write_text(contents)
            rejected = pin()
            before = sorted(out.iterdir())
            run(*cmd, "build", rejected, out, ok=False)
            assert sorted(out.iterdir()) == before
        print("PASS: frozen parity, repeat builds, UTF-8 and UTF-16 limits, stale inputs, corrupt artifact")


if __name__ == "__main__":
    main()
