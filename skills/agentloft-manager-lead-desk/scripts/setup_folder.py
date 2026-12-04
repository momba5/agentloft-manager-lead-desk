"""Set up a lead-desk folder, creating only what is missing.

AgentLoft Manager Lead Desk. Another Fabulous Creation by Omnishun.com, built for AgentLoft users. https://omnishun.com/

Creates snapshots/, config.json (from config.example.json), agentloft-key.env
(from agentloft-key.env.example, holding only the placeholder) and rules in
.claude/settings.json that stop Claude from opening or changing the key file.
Nothing that already exists is overwritten, and no key is ever read or printed.
"""
import argparse
import json
from pathlib import Path
import re

SKILL = Path(__file__).resolve().parents[1]
KEY_FILE = "agentloft-key.env"
DENY = ["Read(./" + KEY_FILE + ")", "Edit(./" + KEY_FILE + ")"]


def write_new(path, text):
    # Exclusive creation: an existing file is never replaced.
    with path.open("x", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--folder", type=Path, required=True, help="the manager's lead-desk folder")
    parser.add_argument("--scope-id", required=True, help="short, stable label for this business, such as smith-team")
    parser.add_argument("--timezone", required=True, help="such as America/New_York")
    args = parser.parse_args()
    folder = args.folder.resolve()
    if not folder.is_dir():
        parser.error("The lead-desk folder does not exist: " + str(folder))
    if folder.is_relative_to(SKILL):
        parser.error("Use your own lead-desk folder, outside the skill folder.")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,62}", args.scope_id):
        parser.error("scope-id: use lowercase letters, numbers and hyphens, such as smith-team.")
    if not re.fullmatch(r"UTC|[A-Za-z_]+(/[A-Za-z0-9_+-]+)+", args.timezone):
        parser.error("timezone: use a name such as America/New_York.")
    created, kept, problems = [], [], []

    snapshots = folder / "snapshots"
    if snapshots.is_dir():
        kept.append("snapshots/")
    else:
        snapshots.mkdir()
        created.append("snapshots/")

    config = folder / "config.json"
    if config.exists():
        kept.append("config.json")
    else:
        data = json.loads((SKILL / "config.example.json").read_text(encoding="utf-8"))
        data.update({"scope_id": args.scope_id, "timezone": args.timezone})
        write_new(config, json.dumps(data, indent=2) + "\n")
        created.append("config.json")

    key = folder / KEY_FILE
    if key.exists():
        kept.append(KEY_FILE)
    else:
        write_new(key, (SKILL / (KEY_FILE + ".example")).read_text(encoding="utf-8"))
        created.append(KEY_FILE + " (placeholder only)")

    settings = folder / ".claude" / "settings.json"
    if settings.exists():
        try:
            data = json.loads(settings.read_text(encoding="utf-8-sig"))
            deny = data.setdefault("permissions", {}).setdefault("deny", [])
            if not isinstance(deny, list):
                raise ValueError
        except (ValueError, AttributeError):
            problems.append(".claude/settings.json is not in the expected format, so it was left unchanged. "
                            "Add these deny rules to it by hand: " + ", ".join(DENY))
        else:
            missing = [rule for rule in DENY if rule not in deny]
            if missing:
                deny.extend(missing)
                settings.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
                created.append(".claude/settings.json rules (added to the existing file)")
            else:
                kept.append(".claude/settings.json rules")
    else:
        settings.parent.mkdir(exist_ok=True)
        write_new(settings, json.dumps({"permissions": {"deny": DENY}}, indent=2) + "\n")
        created.append(".claude/settings.json rules")

    print(json.dumps({"folder": str(folder), "created": created, "kept": kept, "problems": problems}, indent=2))
    raise SystemExit(1 if problems else 0)


if __name__ == "__main__":
    main()
