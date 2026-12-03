"""Mock Hermes v0.23.4 registration; does not start an installed host."""
import importlib.util
from pathlib import Path
import sys
import unittest

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("hermes_adapter", root / ".hermes-plugin" / "__init__.py")
adapter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(adapter)


class MockHost:
    def __init__(self):
        self.hooks = {}
        self.skills = []

    def register_skill(self, name, path, *, description):
        self.skills.append(name)

    def register_hook(self, name, callback):
        self.hooks[name] = callback


class HermesAdapterTest(unittest.TestCase):
    def test_top_level_identity(self):
        host = MockHost()
        adapter.register(host)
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
