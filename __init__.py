from pathlib import Path
import re

def register(ctx):
    # Installed from the hermes branch, which also ships offline routing references (scripts/hermes-package.sh).
    root = Path(__file__).resolve().parent
    bootstrap = (root / "hooks" / "bootstrap.txt").read_text(encoding="utf-8").strip()
    for skill in sorted((root / "skills").glob("*/SKILL.md")):
        raw = skill.read_text(encoding="utf-8")
        front = raw.split("---", 2)[1]
        match = re.search(r"(?m)^description:\s*(.*)$", front)
        desc = match.group(1).strip() if match else ""
        if desc in (">", ">-", "|", "|-"):
            lines = []
            for line in front[match.end():].splitlines():
                if not line: continue
                if not line[0].isspace(): break
                lines.append(line.strip())
            desc = " ".join(lines)
        ctx.register_skill(skill.parent.name, skill, description=desc)
    def pre_llm_call(is_first_turn=None, platform=None, session_id=None, parent_session_id=None, **kwargs):
        # The v0.23.4 CLI sends an explicit empty parent for a top-level turn.
        # Keep manual skill access for identities not covered by this contract.
        if (is_first_turn is True and platform == "cli"
                and isinstance(session_id, str) and session_id.strip()
                and parent_session_id == ""):
            return {"context": bootstrap}
        return None
    ctx.register_hook("pre_llm_call", pre_llm_call)
