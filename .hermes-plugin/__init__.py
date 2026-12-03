from pathlib import Path
import re

def register(ctx):
    root = Path(__file__).resolve().parent.parent
    if not (root / "skills").is_dir():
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
    def pre_llm_call(is_first_turn=None, platform=None, **kwargs):
        if is_first_turn and platform != "subagent":
            return {"context": bootstrap}
        return None
    ctx.register_hook("pre_llm_call", pre_llm_call)
