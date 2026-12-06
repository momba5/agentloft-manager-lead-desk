import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SKILL = Path(__file__).parents[1] / "skills" / "agentloft-manager-lead-desk"
SCRIPT = SKILL / "scripts" / "setup_folder.py"
DENY = ["Read(./agentloft-key.env)", "Edit(./agentloft-key.env)"]


def run(folder, *extra):
    args = [sys.executable, "-I", str(SCRIPT), "--folder", str(folder), "--scope-id", "pat-homes",
            "--timezone", "America/New_York", *extra]
    return subprocess.run(args, capture_output=True, text=True, timeout=30)


class SetupFolderTests(unittest.TestCase):
    def test_empty_folder_gets_everything_with_only_the_placeholder_key(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = run(tmp)
            self.assertEqual(r.returncode, 0, r.stderr)
            folder = Path(tmp)
            self.assertTrue((folder / "snapshots").is_dir())
            config = json.loads((folder / "config.json").read_text(encoding="utf-8"))
            self.assertEqual((config["scope_id"], config["timezone"], config["self_owner_id"]), ("pat-homes", "America/New_York", None))
            self.assertEqual((folder / "agentloft-key.env").read_text(encoding="utf-8"),
                             (SKILL / "agentloft-key.env.example").read_text(encoding="utf-8"))
            rules = json.loads((folder / ".claude" / "settings.json").read_text(encoding="utf-8"))
            self.assertEqual(rules["permissions"]["deny"], DENY)
            note = (folder / "CLAUDE.md").read_text(encoding="utf-8")
            self.assertIn("Things you can ask", note)
            self.assertIn("agentloft-manager-lead-desk", note)
            self.assertEqual(len(json.loads(r.stdout)["created"]), 5)

    def test_rerun_keeps_a_pasted_key_and_merges_existing_settings(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            pasted = "AGENTLOFT_CRM_API_KEY=al_live_" + "0" * 64 + "\n"
            (folder / "agentloft-key.env").write_text(pasted, encoding="utf-8")
            (folder / ".claude").mkdir()
            (folder / ".claude" / "settings.json").write_text(
                json.dumps({"model": "x", "permissions": {"allow": ["Bash(node:*)"], "deny": ["Read(./other)"]}}), encoding="utf-8")
            (folder / "CLAUDE.md").write_text("My own notes.\n", encoding="utf-8")
            r = run(folder)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual((folder / "agentloft-key.env").read_text(encoding="utf-8"), pasted)
            self.assertNotIn("0" * 20, r.stdout + r.stderr)
            rules = json.loads((folder / ".claude" / "settings.json").read_text(encoding="utf-8"))
            self.assertEqual(rules["model"], "x")
            self.assertEqual(rules["permissions"]["allow"], ["Bash(node:*)"])
            self.assertEqual(rules["permissions"]["deny"], ["Read(./other)"] + DENY)
            self.assertEqual((folder / "CLAUDE.md").read_text(encoding="utf-8"), "My own notes.\n")
            again = json.loads(run(folder).stdout)
            self.assertEqual(again["created"], [])

    def test_refuses_the_skill_folder_and_bad_labels(self):
        self.assertEqual(run(SKILL).returncode, 2)
        with tempfile.TemporaryDirectory() as tmp:
            bad = subprocess.run([sys.executable, "-I", str(SCRIPT), "--folder", tmp, "--scope-id", "Pat Homes!",
                                  "--timezone", "America/New_York"], capture_output=True, text=True, timeout=30)
            self.assertEqual(bad.returncode, 2)
            self.assertEqual(list(Path(tmp).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
