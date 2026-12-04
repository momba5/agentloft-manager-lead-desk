import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).parents[1] / "skills" / "agentloft-manager-lead-desk" / "scripts" / "collect.py"
FAKE = "al_live_" + "0" * 64  # well-formed but not a real key


def run(env_key, config, output=None, *extra):
    env = {k: v for k, v in os.environ.items() if k != "AGENTLOFT_CRM_API_KEY"}
    if env_key is not None:
        env["AGENTLOFT_CRM_API_KEY"] = env_key
    args = [sys.executable, "-I", str(SCRIPT), "--config", str(config)] + (["--output", str(output)] if output else []) + list(extra)
    return subprocess.run(args, capture_output=True, text=True, env=env, timeout=30)


def check(folder, env_key=None):
    return run(env_key, Path(folder) / "config.json", None, "--check-key")


class CollectorStartupTests(unittest.TestCase):
    """These all stop before any network request."""

    def test_key_is_checked_before_config(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = run(None, Path(tmp) / "missing.json", Path(tmp) / "s.json")
        self.assertEqual(r.returncode, 2)
        self.assertIn("No AgentLoft key found", r.stderr)

    def test_whitespace_key_counts_as_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = run("   ", Path(tmp) / "missing.json", Path(tmp) / "s.json")
        self.assertIn("No AgentLoft key found", r.stderr)

    def test_key_file_in_the_lead_desk_folder_is_used_and_never_shown(self):
        template = (SCRIPT.parents[1] / "agentloft-key.env.example").read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as tmp:
            key_file = Path(tmp) / "agentloft-key.env"
            key_file.write_text(template, encoding="utf-8")
            r = check(tmp)
            self.assertEqual(r.returncode, 1)
            self.assertIn("still holds the placeholder", r.stdout)
            key_file.write_text(template.replace("al_live_your_key_here", FAKE), encoding="utf-8-sig")
            r = check(tmp)
            self.assertEqual(r.returncode, 0)
            self.assertEqual(r.stdout.strip(), "key set (from agentloft-key.env)")
            key_file.write_text(FAKE + "\n", encoding="utf-8")
            self.assertEqual(check(tmp).returncode, 0)
            key_file.write_text("AGENTLOFT_CRM_API_KEY=" + FAKE[:40], encoding="utf-8")
            r = check(tmp)
            self.assertEqual(r.returncode, 1)
            self.assertIn("does not look like an AgentLoft key", r.stdout)
            self.assertIn("environment variable", check(tmp, "al_live_" + "1" * 64).stdout)
            for r in [check(tmp), check(tmp, "al_live_" + "1" * 64)]:
                self.assertNotIn("0" * 20, r.stdout + r.stderr)
                self.assertNotIn("1" * 20, r.stdout + r.stderr)

    def test_config_and_key_must_live_outside_the_skill_folder(self):
        r = run(FAKE, SCRIPT.parents[1] / "config.json", None, "--check-key")
        self.assertEqual(r.returncode, 2)
        self.assertIn("outside the skill folder", r.stderr)

    def test_missing_or_broken_config_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            broken = Path(tmp) / "broken.json"
            broken.write_text("{not json", encoding="utf-8")
            for config in [Path(tmp) / "missing.json", broken]:
                r = run(FAKE, config, Path(tmp) / "s.json")
                self.assertEqual(r.returncode, 2)
                self.assertIn("Config file is missing or is not valid JSON", r.stderr)
                self.assertNotIn("Traceback", r.stderr)
            self.assertFalse((Path(tmp) / "s.json").exists())


if __name__ == "__main__":
    unittest.main()
