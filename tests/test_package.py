import importlib.util
import tempfile
import unittest
import zipfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("package", Path(__file__).parents[1] / "package.py")
package = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package)


class PackageTests(unittest.TestCase):
    def test_skill_folder_meets_claude_upload_rules(self):
        self.assertEqual(package.validate(), [])

    def test_zip_has_one_root_folder_and_no_build_debris(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = package.build(Path(tmp) / "skill.zip")
            names = zipfile.ZipFile(out).namelist()
        self.assertIn("agentloft-manager-lead-desk/SKILL.md", names)
        self.assertTrue(all(n.startswith("agentloft-manager-lead-desk/") for n in names))
        self.assertFalse(any("__pycache__" in n or n.endswith(".pyc") for n in names))
        for required in ["scripts/report.cjs", "scripts/collect.py", "scripts/owners.cjs", "scripts/build-preview.cjs", "scripts/setup_folder.py",
                         "shared/report-model.cjs", "shared/sample.json", "assets/dashboard.html",
                         "reference/setup.md", "reference/sections.md", "reference/workflow.md", "config.example.json",
                         "agentloft-key.env.example", "LICENSE.md"]:
            self.assertIn("agentloft-manager-lead-desk/" + required, names)

    def test_build_refuses_a_real_key_or_key_file(self):
        import shutil
        original = package.SKILL_DIR
        with tempfile.TemporaryDirectory() as tmp:
            copy = Path(tmp) / original.name
            shutil.copytree(original, copy)
            package.SKILL_DIR = copy
            try:
                self.assertEqual(package.validate(), [])
                (copy / "agentloft-key.env.example").write_text("AGENTLOFT_CRM_API_KEY=al_live_" + "AB12" * 16, encoding="utf-8")
                self.assertTrue(any("looks like a credential" in e for e in package.validate()))
                (copy / "agentloft-key.env.example").write_text("AGENTLOFT_CRM_API_KEY=al_live_your_key_here", encoding="utf-8")
                (copy / "agentloft-key.env").write_text("placeholder", encoding="utf-8")
                self.assertTrue(any("must not ship" in e for e in package.validate()))
            finally:
                package.SKILL_DIR = original
        template = (original / "agentloft-key.env.example").read_text(encoding="utf-8")
        self.assertIn("AGENTLOFT_CRM_API_KEY=al_live_your_key_here", template)

    def test_license_ships_with_its_required_notice(self):
        text = (package.ROOT / "LICENSE.md").read_text(encoding="utf-8")
        self.assertTrue(text.startswith("Required Notice: Copyright 2026 TAK Marketing, LLC (https://omnishun.com/)"))
        self.assertIn("# PolyForm Shield License 1.0.0", text)
        self.assertEqual((package.SKILL_DIR / "LICENSE.md").read_bytes(), (package.ROOT / "LICENSE.md").read_bytes())

    def test_only_listed_agentloft_addresses_may_appear(self):
        self.assertEqual(package.agentloft_host_errors("x", "https://api.agentloft.com/v1"), [])
        self.assertEqual(package.agentloft_host_errors("x", "see https://api-docs.agentloft.com/"), [])
        self.assertTrue(package.agentloft_host_errors("x", "https://www.agentloft.com/"))
        self.assertTrue(package.agentloft_host_errors("x", "WWW.AgentLoft.com"))

    def test_frontmatter_rejects_keys_claude_ai_refuses(self):
        fields, _ = package.frontmatter("---\nname: x\nargument-hint: y\n---\nbody")
        self.assertIn("argument-hint", set(fields) - package.ALLOWED_KEYS)


    def test_dashboard_footer_attribution_is_required(self):
        html = (package.SKILL_DIR / "assets" / "dashboard.html").read_text(encoding="utf-8")
        self.assertIn(">Another Fabulous Creation by Omnishun.com", html)
        # The header names the product, not AgentLoft, so it does not read as an official AgentLoft page.
        self.assertIn('<span class="md-wordmark">Lead Desk</span><span class="md-brandlabel">for AgentLoft</span>', html)
        self.assertNotIn('md-wordmark">AgentLoft', html)
        footer = html[html.index("<footer"):html.index("</footer>")]
        self.assertIn('href="https://omnishun.com/"', footer)
        for name in ["scripts/report.cjs", "scripts/collect.py", "scripts/owners.cjs", "scripts/build-preview.cjs", "shared/report-model.cjs"]:
            head = (package.SKILL_DIR / name).read_text(encoding="utf-8")[:400]
            self.assertIn("Another Fabulous Creation by Omnishun.com", head, name)


if __name__ == "__main__":
    unittest.main()
