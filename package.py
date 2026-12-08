"""Validate the Claude skill folder and build the upload zip.

Usage: python package.py [--check]
--check validates only. Without it, also writes dist/agentloft-manager-lead-desk.zip.
"""
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SKILL = "agentloft-manager-lead-desk"
SKILL_DIR = ROOT / "skills" / SKILL
# Keys claude.ai accepts in uploaded SKILL.md frontmatter; any other key is a hard upload error.
ALLOWED_KEYS = {"name", "description", "license", "compatibility", "metadata", "allowed-tools"}
SKIP_PARTS = {"__pycache__", ".git", "node_modules"}
SKIP_SUFFIXES = {".pyc", ".zip"}
# The only AgentLoft addresses the package may name: the API and its docs.
AGENTLOFT_HOSTS = {"api.agentloft.com", "api-docs.agentloft.com"}
REPO_DOCS = ["README.md", ".claude-plugin/plugin.json", ".claude-plugin/marketplace.json"]


def frontmatter(text):
    if not text.startswith("---\n"):
        raise ValueError("SKILL.md must start with a --- frontmatter line")
    end = text.find("\n---\n", 4)
    if end < 0:
        raise ValueError("SKILL.md frontmatter is not closed")
    fields, current = {}, None
    for line in text[4:end].split("\n"):
        if not line.strip():
            continue
        if line[0] in " \t":
            if current != "metadata":
                raise ValueError("Only metadata may have nested lines: " + line)
            key, _, value = line.strip().partition(":")
            fields["metadata"][key.strip()] = value.strip().strip('"')
            continue
        key, sep, value = line.partition(":")
        if not sep:
            raise ValueError("Bad frontmatter line: " + line)
        current = key.strip()
        fields[current] = {} if current == "metadata" and not value.strip() else value.strip().strip('"')
    return fields, text[end + 5:]


def files():
    for path in sorted(SKILL_DIR.rglob("*")):
        if path.is_file() and not SKIP_PARTS & set(path.parts) and path.suffix not in SKIP_SUFFIXES:
            yield path


def validate():
    errors = []
    text = (SKILL_DIR / "SKILL.md").read_text(encoding="utf-8").replace("\r\n", "\n")
    try:
        fields, body = frontmatter(text)
    except ValueError as error:
        return [str(error)]
    extra = set(fields) - ALLOWED_KEYS
    if extra:
        errors.append("Frontmatter keys claude.ai rejects: " + ", ".join(sorted(extra)))
    name = fields.get("name", "")
    if not re.fullmatch(r"[a-z0-9-]{1,64}", name) or re.search(r"claude|anthropic", name):
        errors.append("name must be 1-64 lowercase letters, digits or hyphens, without reserved words")
    if name != SKILL_DIR.name:
        errors.append("name must match the folder name")
    description = fields.get("description", "")
    if not 1 <= len(description) <= 200:
        errors.append("description must be 1-200 characters for claude.ai (now %d)" % len(description))
    if re.search(r"[<>]", description):
        errors.append("description must not contain angle brackets")
    if len(fields.get("compatibility", "")) > 500:
        errors.append("compatibility must be 500 characters or fewer")
    if len(body.split("\n")) > 500:
        errors.append("SKILL.md body should stay under 500 lines")
    # The license ships inside the zip, matches the repository's copy and is named in the frontmatter.
    license_file = SKILL_DIR / "LICENSE.md"
    if not license_file.is_file():
        errors.append("LICENSE.md is missing from the skill folder")
    elif (ROOT / "LICENSE.md").is_file() and license_file.read_bytes() != (ROOT / "LICENSE.md").read_bytes():
        errors.append("the skill folder's LICENSE.md must match the repository's LICENSE.md")
    if "LICENSE.md" not in fields.get("license", ""):
        errors.append("frontmatter license must point to LICENSE.md")
    # The linked Omnishun.com credit must stay in the dashboard's bottom footer.
    dashboard = (SKILL_DIR / "assets" / "dashboard.html").read_text(encoding="utf-8")
    if not re.search(r'<footer[^>]*>.*href="https://omnishun\.com/"[^>]*>Another Fabulous Creation by Omnishun\.com', dashboard):
        errors.append("dashboard footer must keep the linked Omnishun.com attribution")
    for path in files():
        rel = path.relative_to(SKILL_DIR).as_posix()
        content = path.read_text(encoding="utf-8", errors="replace")
        if re.search(r"openai|chatgpt", content, re.I):
            errors.append(rel + ": names another AI platform; this package is for Claude only")
        # No key ever ships: only the placeholder template, agentloft-key.env.example.
        if re.search(r"al_live_[a-f0-9]{16,}|Bearer [A-Za-z0-9_\-]{20,}", content, re.I):
            errors.append(rel + ": looks like a credential")
        if path.name.startswith(".env") or path.name == "agentloft-key.env":
            errors.append(rel + ": key or environment file must not ship")
        if path.suffix == ".md":
            for target in re.findall(r"\]\(([^)#\s]+)\)", content):
                if not re.match(r"[a-z]+:", target) and not (path.parent / target).resolve().is_file():
                    errors.append(rel + ": broken link " + target)
        errors.extend(agentloft_host_errors(rel, content))
    for name in REPO_DOCS:
        path = ROOT / name
        if path.is_file():
            errors.extend(agentloft_host_errors(name, path.read_text(encoding="utf-8", errors="replace")))
    return errors


def agentloft_host_errors(rel, content):
    return [rel + ": AgentLoft address not on the package's list: " + host
            for host in sorted({h.lower() for h in re.findall(r"[a-z0-9.-]+\.agentloft\.com", content, re.I)})
            if host not in AGENTLOFT_HOSTS]


def build(destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in files():
            archive.write(path, SKILL + "/" + path.relative_to(SKILL_DIR).as_posix())
    return destination


def main():
    errors = validate()
    if errors:
        print("\n".join("FAIL " + e for e in errors))
        return 1
    print("Skill folder valid.")
    if "--check" not in sys.argv:
        out = build(ROOT / "dist" / (SKILL + ".zip"))
        print("Built %s (%d bytes)." % (out, out.stat().st_size))
    return 0


if __name__ == "__main__":
    sys.exit(main())
