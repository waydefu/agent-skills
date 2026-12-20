"""Mock Hermes v0.23.4 registration; does not start an installed host."""
import importlib.util
from pathlib import Path
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]
def package_errors(package):
    required = {"docs/dynamic-routing.md", "router/cli.mjs", "router/registry.json",
                "hooks/bootstrap.txt", "skills/agent-router/SKILL.md", "__init__.py"}
    for folder in ("skills", "docs", "research"):
        for file in (package / folder).rglob("*.md"):
            # Starter files for other repositories; tests/governance.test.mjs checks their links once applied.
            if folder == "skills" and file.relative_to(package).parts[2:3] == ("templates",):
                continue
            for target in re.findall(r"\]\(([^)#\s]+)", file.read_text(encoding="utf-8")):
                if "://" not in target:
                    required.add(os.path.relpath(file.parent / target, package))
    return sorted(name for name in required if name.startswith("../") or not (package / name).is_file())


class MockHost:
    def __init__(self):
        self.hooks = {}
        self.skills = []

    def register_skill(self, name, path, *, description):
        self.skills.append(name)

    def register_hook(self, name, callback):
        self.hooks[name] = callback


class HermesAdapterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.package = Path(temp.name) / "isolated"
        cls.package.mkdir()
        # Build exactly the publishable Git tree without contacting any remote.
        tree = subprocess.check_output(["sh", "scripts/hermes-package.sh", "--tree-only"],
                                       cwd=root, text=True).strip()
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(temp.name) / "index"))
        subprocess.run(["git", "read-tree", tree], cwd=root, env=env, check=True)
        subprocess.run(["git", "checkout-index", "--all", "--prefix=" + str(cls.package) + "/"],
                       cwd=root, env=env, check=True)

    def test_package(self):
        self.assertEqual(package_errors(self.package), [])
        for excluded in ("library", "evals", "upstream", ".github", "hooks/band"):
            self.assertFalse((self.package / excluded).exists())
        guide = self.package / "docs/dynamic-routing.md"
        for keyword in ("lookup", "writes:false", "writes:true", "review-work", "verification-integrity"):
            self.assertIn(keyword, guide.read_text(encoding="utf-8"))
        for kind, writes, skill in [("lookup", False, None), ("bug", False, "evidence-first-debugging"),
                                    ("edit", True, "verification-integrity"), ("review", False, "review-work")]:
            facts = dict(kind=kind, writes=writes, risk="low", size="single", budget="normal")
            result = json.loads(subprocess.check_output(
                ["node", "router/cli.mjs", json.dumps(facts)], cwd=self.package))
            if skill:
                self.assertIn(skill, result["skills"])
            else:
                self.assertEqual(result["skills"], [])
        # Remove a second-level dependency in a disposable copy, not the checkout.
        dep = self.package / "docs/references/deep-review.md"
        self.assertTrue(dep.is_file())
        data = dep.read_bytes()
        try:
            dep.unlink()
            self.assertIn("docs/references/deep-review.md", package_errors(self.package))
        finally:
            dep.write_bytes(data)

    def test_top_level_identity(self):
        spec = importlib.util.spec_from_file_location("hermes_adapter", self.package / "__init__.py")
        adapter = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(adapter)
        host = MockHost()
        adapter.register(host)
        self.assertEqual(host.skills, sorted(p.parent.name for p in (root / "skills").glob("*/SKILL.md")))
        self.assertIn("agent-router", host.skills)
        hook = host.hooks["pre_llm_call"]
        known = dict(is_first_turn=True, platform="cli", session_id="mock-root", parent_session_id="")
        self.assertEqual(hook(**known), {"context": (root / "hooks" / "bootstrap.txt").read_text().strip()})
        for key in known:
            with self.subTest(missing=key):
                self.assertIsNone(hook(**{k: v for k, v in known.items() if k != key}))
        failures = {
            "is_first_turn": [False, None, "true", 1],
            "platform": [None, "", "unknown", "subagent", "desktop"],
            "session_id": [None, "", "   ", 12],
            "parent_session_id": [None, "mock-parent", 0],
        }
        for key, values in failures.items():
            for value in values:
                with self.subTest(key=key, value=value):
                    self.assertIsNone(hook(**{**known, key: value}))


if __name__ == "__main__":
    unittest.main()
