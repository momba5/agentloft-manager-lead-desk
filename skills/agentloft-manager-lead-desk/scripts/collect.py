"""Bounded AgentLoft CRM snapshot.

The key comes from the AGENTLOFT_CRM_API_KEY environment variable or, if that
is not set, from agentloft-key.env in the manager's lead-desk folder (the folder
that holds config.json). It is never printed, logged or written anywhere else.

AgentLoft Manager Lead Desk. Another Fabulous Creation by Omnishun.com, built for AgentLoft users. https://omnishun.com/
"""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://api.agentloft.com/v1"
ROUTES = {"people": "/people", "views": "/page-views", "inquiries": "/inquiries",
          "saves": "/saved-properties", "searches": "/saved-searches", "comments": "/property-comments"}
ALLOWED_FILTERS = {"limit", "cursor", "created_at_after", "updated_at_after", "person_id"}
# The lead's own contact fields in a submitted form, as in AgentLoft's documented inquiry example.
CONTACT_FIELDS = {"full_name", "first_name", "last_name", "email", "phone"}
KEY_FILE = "agentloft-key.env"
PLACEHOLDER = "al_live_your_key_here"
# AgentLoft's API docs: a key is al_live_ followed by 64 hex characters.
KEY_PATTERN = re.compile(r"al_live_[0-9a-fA-F]{64}")
KEY_PROBLEMS = {
    "missing": "No AgentLoft key found. Paste it into " + KEY_FILE + " in your lead-desk folder, "
               "or set the AGENTLOFT_CRM_API_KEY environment variable.",
    "placeholder": KEY_FILE + " still holds the placeholder. Replace " + PLACEHOLDER + " with your key and save the file.",
    "malformed": "The key in the {source} does not look like an AgentLoft key (al_live_ followed by 64 letters "
                 "and numbers). Check for a partial copy or extra characters.",
}


def find_key(folder):
    """Returns (key, source, problem). The environment wins; otherwise the key file in the lead-desk folder."""
    value, source = os.environ.get("AGENTLOFT_CRM_API_KEY", "").strip(), "AGENTLOFT_CRM_API_KEY environment variable"
    if not value:
        source = KEY_FILE
        try:
            lines = (folder / KEY_FILE).read_text(encoding="utf-8-sig").splitlines()
        except OSError:
            lines = []
        for line in lines:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            name, sep, rest = line.partition("=")
            if sep and name.strip() == "AGENTLOFT_CRM_API_KEY":
                value = rest.strip().strip('"').strip("'").strip()
            elif not sep and line.startswith("al_live_"):
                value = line  # a key pasted on its own line also works
    if not value:
        return None, None, "missing"
    if value == PLACEHOLDER:
        return None, source, "placeholder"
    if not KEY_PATTERN.fullmatch(value):
        return None, source, "malformed"
    return value, source, None


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError("Redirect refused; the API address is fixed.")


def request_url(route, params):
    if route not in ROUTES.values() or set(params) - ALLOWED_FILTERS:
        raise ValueError("Unsupported route or filter.")
    return BASE + route + "?" + urllib.parse.urlencode(params)


def read_page(route, params, api_key):
    req = urllib.request.Request(request_url(route, params), method="GET",
                                 headers={"Authorization": "Bearer " + api_key, "Accept": "application/json", "User-Agent": "Omnishun-CRM-Dashboard/0.1"})
    opener = urllib.request.build_opener(NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    with opener.open(req, timeout=15) as response:
        if response.status != 200:
            raise ValueError("Unexpected response status.")
        document = json.load(response)
    if not isinstance(document.get("data"), list) or not isinstance(document.get("_metadata"), dict):
        raise ValueError("Unexpected response envelope.")
    return document


def collect_pages(route, params, api_key, max_pages=10, reader=read_page, pause=time.sleep):
    rows, seen = {}, set()
    for page_number in range(max_pages):
        try:
            document = reader(route, params, api_key)
        except urllib.error.HTTPError as error:
            reason = "HTTP " + str(error.code)
            error.close()
            return list(rows.values()), False, reason
        except (OSError, ValueError, json.JSONDecodeError):
            return list(rows.values()), False, "Read failed or response invalid"
        if not isinstance(document, dict) or not isinstance(document.get("data"), list):
            return list(rows.values()), False, "Invalid page"
        meta = document.get("_metadata", {})
        if not isinstance(meta.get("has_more"), bool):
            return list(rows.values()), False, "Missing pagination completeness"
        for row in document["data"]:
            if not isinstance(row, dict) or row.get("id") is None:
                return list(rows.values()), False, "Missing native record ID"
            rows[str(row["id"])] = row
        if not meta["has_more"]:
            return list(rows.values()), True, None
        cursor = meta.get("next_cursor")
        if not isinstance(cursor, str) or not cursor or cursor in seen:
            return list(rows.values()), False, "Missing or repeated cursor"
        seen.add(cursor)
        params = {**params, "cursor": cursor}
        pause(0.65)
    return list(rows.values()), False, "Configured page bound reached"


def listing_reference(row, kind):
    if row.get("mls") and row.get("listing_id"):
        return "mls:" + str(row["mls"]) + ":listing:" + str(row["listing_id"])
    # Empty MLS and inquiry references stay separate; never guess an MLS join.
    return "unresolved:" + kind + ":" + str(row["id"])


def normalize(data, config, stamp, coverage):
    properties = {}
    output = {"sample": False, "scope_id": config["scope_id"], "collected_at": stamp,
              "timezone": config.get("timezone", "America/New_York"), "self_owner_id": config.get("self_owner_id"),
              "owners": config.get("owners", {}), "archived_stages": config.get("archived_stages", []),
              "coverage": coverage, "properties": properties}
    output["people"] = [{**r, "stage": r.get("stage", {}).get("name", "Unknown") if isinstance(r.get("stage"), dict) else r.get("stage") or "Unknown", "name": r.get("full_name") or " ".join(filter(None, [r.get("first_name"), r.get("last_name")])) or "Lead #" + str(r["id"]),
                         "email": next((e.get("email") for e in r.get("emails", []) if e.get("is_primary")), next((e.get("email") for e in r.get("emails", [])), None))}
                        for r in data.get("people", [])]
    output["views"] = [{**r, "url": r.get("page_url"), "property": None} for r in data.get("views", [])]
    for collection in ["saves", "comments"]:
        output[collection] = []
        for row in data.get(collection, []):
            reference = listing_reference(row, collection)
            properties[reference] = {"title": "Listing " + str(row.get("listing_id", "unknown")) + (" · " + row["mls"] if row.get("mls") else " · MLS unresolved")}
            output[collection].append({**row, "listing_id": reference, "source_listing_id": row.get("listing_id")})
    output["searches"] = [{**r, "criteria": json.dumps(r.get("search", {}), sort_keys=True, ensure_ascii=False),
                           "frequency": r.get("email_frequency") or "Unspecified"} for r in data.get("searches", [])]
    output["inquiries"] = []
    for row in data.get("inquiries", []):
        reference = listing_reference(row, "inquiry") if row.get("listing_id") else None
        if reference:
            properties[reference] = {"title": "Listing " + str(row["listing_id"]) + " · MLS unresolved"}
        output["inquiries"].append({**row, "listing_id": reference, "source_listing_id": row.get("listing_id"), "message": inquiry_text(row)})
    return output


def inquiry_text(row):
    """The submitted form fields, as entered, without the lead's name, email and phone.

    AgentLoft's docs say only that `value` holds the submitted fields and that they
    depend on the form type, so no field name is assumed here.
    """
    values = row.get("value") if isinstance(row.get("value"), dict) else {}
    entered = [(k, v.strip()) for k, v in values.items() if k not in CONTACT_FIELDS and isinstance(v, str) and v.strip()]
    if len(entered) == 1:
        return entered[0][1]
    if entered:
        return "; ".join(k.replace("_", " ") + ": " + v for k, v in entered)
    return "Submitted the " + str(row.get("type") or "website") + " form."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--max-pages", type=int, default=10)
    parser.add_argument("--check-key", action="store_true",
                        help="Say whether a usable key is set, without showing it, then stop. No network request.")
    args = parser.parse_args()
    if not 1 <= args.max_pages <= 100:
        parser.error("max-pages must be 1 to 100")
    package = Path(__file__).resolve().parents[1]
    folder = args.config.resolve().parent
    if folder.is_relative_to(package):
        parser.error("Keep config.json and " + KEY_FILE + " in your own lead-desk folder, outside the skill folder.")
    api_key, source, problem = find_key(folder)
    if args.check_key:
        print("key set (from " + source + ")" if api_key else "key not usable: " + KEY_PROBLEMS[problem].format(source=source))
        raise SystemExit(0 if api_key else 1)
    if args.output is None:
        parser.error("--output is required")
    if args.output.resolve().is_relative_to(package):
        parser.error("Customer snapshots must be outside the distributable package.")
    if not args.output.parent.is_dir():
        parser.error("Choose an existing private output directory.")
    if args.output.exists():
        parser.error("Use a new snapshot filename; an existing baseline is never overwritten.")
    if problem:
        parser.error(KEY_PROBLEMS[problem].format(source=source))
    try:
        config = json.loads(args.config.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        parser.error("Config file is missing or is not valid JSON: " + str(args.config))
    if not isinstance(config, dict) or not isinstance(config.get("scope_id"), str) or not config["scope_id"]:
        parser.error("Config needs a stable local scope_id for this installation.")
    end = dt.datetime.now(dt.timezone.utc)
    stamp = end.isoformat().replace("+00:00", "Z")
    after = (end - dt.timedelta(days=30, seconds=1)).isoformat().replace("+00:00", "Z")
    data, coverage = {}, {}
    denied = False
    for name, route in ROUTES.items():
        if denied:
            data[name], complete, reason = [], False, "Stopped after access refusal"
        else:
            params = {"limit": 100}
            if name in ["views", "inquiries"]:
                params["created_at_after"] = after
            data[name], complete, reason = collect_pages(route, params, api_key, args.max_pages)
            denied = reason in ["HTTP 401", "HTTP 403", "HTTP 429"]
            time.sleep(0.65)
        coverage[name] = {"complete": complete, "reason": reason, "from": after if name in ["views", "inquiries"] else None, "to": stamp}
    snapshot = normalize(data, config, stamp, coverage)
    # Exclusive creation avoids silently overwriting a prior baseline.
    with args.output.open("x", encoding="utf-8") as destination:
        json.dump(snapshot, destination, ensure_ascii=False, indent=2)
    print(json.dumps({"complete": all(v["complete"] for v in coverage.values()),
                      "collections": {name: {"count": len(data[name]), "complete": v["complete"], "reason": v["reason"]} for name, v in coverage.items()}}))


if __name__ == "__main__":
    main()
