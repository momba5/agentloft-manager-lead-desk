import importlib.util
from pathlib import Path
import unittest
import urllib.error

spec = importlib.util.spec_from_file_location("collector", Path(__file__).parents[1] / "skills" / "agentloft-manager-lead-desk" / "scripts" / "collect.py")
collector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)


class CollectorTests(unittest.TestCase):
    def test_only_fixed_routes_and_filters(self):
        for route in ["https://evil.invalid/people", "/leads", "/people/1", "/../people"]:
            with self.assertRaises(ValueError):
                collector.request_url(route, {})
        with self.assertRaises(ValueError):
            collector.request_url("/people", {"assigned_user_id": 7})
        self.assertTrue(collector.request_url("/people", {"cursor": "opaque/+="}).startswith(collector.BASE + "/people?"))

    def test_pages_deduplicate_and_preserve_cursor_filter(self):
        calls = []
        def read(route, params, key):
            calls.append(dict(params))
            return {"data": [{"id": 1, "version": len(calls)}], "_metadata": {"has_more": len(calls) == 1, "next_cursor": "opaque"}}
        rows, complete, reason = collector.collect_pages("/people", {"limit": 100, "created_at_after": "date"}, "test-only", reader=read, pause=lambda _: None)
        self.assertTrue(complete)
        self.assertEqual(rows[0]["version"], 2)
        self.assertEqual(calls[1], {"limit": 100, "created_at_after": "date", "cursor": "opaque"})

    def test_later_failure_is_partial_not_empty_success(self):
        calls = []
        def read(route, params, key):
            if calls:
                raise urllib.error.HTTPError("redacted", 429, "rate limited", {}, None)
            calls.append(1)
            return {"data": [{"id": 1}], "_metadata": {"has_more": True, "next_cursor": "next"}}
        rows, complete, reason = collector.collect_pages("/people", {}, "test-only", reader=read, pause=lambda _: None)
        self.assertFalse(complete)
        self.assertEqual(len(rows), 1)
        self.assertEqual(reason, "HTTP 429")

    def test_repeated_cursor_and_page_bound_stop(self):
        read = lambda *args: {"data": [{"id": 1}], "_metadata": {"has_more": True, "next_cursor": "repeat"}}
        self.assertFalse(collector.collect_pages("/people", {}, "test-only", reader=read, pause=lambda _: None)[1])
        self.assertIn("bound", collector.collect_pages("/people", {}, "test-only", max_pages=1, reader=read, pause=lambda _: None)[2])

    def test_missing_pagination_is_not_complete(self):
        self.assertFalse(collector.collect_pages("/people", {}, "test-only", reader=lambda *args: {"data": [], "_metadata": {}}, pause=lambda _: None)[1])

    def test_uncertain_mls_references_do_not_join(self):
        data = {"saves": [{"id": 1, "listing_id": "123", "mls": ""}], "comments": [{"id": 2, "listing_id": "123", "mls": ""}], "inquiries": [{"id": 3, "listing_id": "123", "value": {}}]}
        snapshot = collector.normalize(data, {"scope_id": "test"}, "date", {})
        self.assertEqual(len(snapshot["properties"]), 3)

    def test_inquiry_text_is_the_submitted_fields_without_contact_details(self):
        # The take-a-tour example from AgentLoft's API docs.
        tour = {"id": 2675, "type": "take-a-tour", "listing_id": "2412345", "value": {
            "full_name": "Jane Doe", "email": "jane@example.invalid", "phone": "555-0100",
            "tour_date": "2026-11-22", "tour_time": "11:00 AM"}}
        self.assertEqual(collector.inquiry_text(tour), "tour date: 2026-11-22; tour time: 11:00 AM")
        self.assertEqual(collector.inquiry_text({"type": "property-question", "value": {"full_name": "Jane Doe", "note": " Is there an HOA? "}}), "Is there an HOA?")
        self.assertEqual(collector.inquiry_text({"type": "basic-contact", "value": {"email": "jane@example.invalid"}}), "Submitted the basic-contact form.")
        self.assertEqual(collector.inquiry_text({"value": None}), "Submitted the website form.")

    def test_page_views_and_stages_carry_no_assumed_values(self):
        data = {"views": [{"id": 1, "person_id": 2, "page_url": "https://www.example.invalid/homes/123-main-st"}]}
        snapshot = collector.normalize(data, {"scope_id": "test", "archived_stages": ["Closed Out"]}, "date", {})
        self.assertEqual(set(snapshot["views"][0]) - set(data["views"][0]), {"url", "property"})
        self.assertEqual(snapshot["archived_stages"], ["Closed Out"])
        self.assertEqual(collector.normalize({}, {"scope_id": "test"}, "date", {})["archived_stages"], [])

    def test_redirects_are_refused(self):
        with self.assertRaises(ValueError):
            collector.NoRedirect().redirect_request(None, None, 302, "redirect", {}, "https://evil.invalid")

    def test_named_stage_references_are_normalized_for_the_dashboard(self):
        data = {"people": [{"id": 1, "full_name": "Sample", "stage": {"id": 11, "name": "Example Stage"}, "emails": []}]}
        result = collector.normalize(data, {"scope_id": "test"}, "date", {})
        self.assertEqual(result["people"][0]["stage"], "Example Stage")


if __name__ == "__main__":
    unittest.main()
