# First-run setup

Walk the manager through these steps once per computer. Ask before creating
anything. Steps marked **manager** are done by the manager, outside the
conversation.

## Where live refresh works

| Where the manager uses Claude | Live refresh | Reports and dashboard |
|---|---|---|
| Claude Desktop **Code** tab, or Claude Code | Yes, once the key is in `agentloft-key.env` or the environment | Yes |
| Claude Desktop **chat** or claude.ai | No. Skills have no secret store there, and the key must never be pasted into chat | Yes, from an attached snapshot file |

So a manager who wants fresh data runs refreshes in the Code tab. Chat can
review a snapshot file the manager attaches.

## 1. Check the tools

Run `node --version` (18 or newer) and `python --version`, or `python3 --version`
(3.11 or newer). If either is missing, tell the manager which one to install,
from nodejs.org or python.org. Do not install software without asking.

## 2. Lead-desk folder, config and key file

The private folder is the folder this session is working in. Claude can read
and write there without extra approvals, and nowhere else.

- **Working folder is empty, or only holds lead-desk files:** use it.
- **Working folder holds other work** (a code project, for example): ask the
  manager to make a folder just for this, such as `Documents\agentloft-lead-desk`
  on Windows or `~/Documents/agentloft-lead-desk` on a Mac, then start a new
  Code tab session in that folder and say "Set up my AgentLoft lead desk" again.

Ask the manager for two things:

- `scope_id`: a short, stable label for this business, such as `smith-team`
  (lowercase letters, numbers and hyphens). Changes are only compared between
  snapshots that share it.
- `timezone`: their timezone, such as `America/New_York`.

Then, with the manager's okay, run this one command. Do not create these files
by hand.

`python <skill>/scripts/setup_folder.py --folder <private> --scope-id <label> --timezone <timezone>`

It creates only what is missing and never overwrites anything:

1. `snapshots/`
2. `config.json`, from `config.example.json`, with the label and timezone.
   `self_owner_id` and `owners` stay empty until step 5. `slack` is used only
   if the manager connects Slack later ([slack.md](slack.md)).
3. `agentloft-key.env`, holding only the placeholder `al_live_your_key_here`.
4. Rules in `.claude/settings.json` that stop Claude from opening or changing
   the key file. If that file already exists, the rules are added to it.
5. `CLAUDE.md`, a short note Claude reads in every session here: this folder is
   a lead desk, so "What can you do?" or "help" shows the **Things you can ask**
   list. An existing `CLAUDE.md` is kept as it is.

Tell the manager what it created and what it kept. If it reports a problem
with `.claude/settings.json`, show them the rules it names so they can add them.

Snapshots contain customer contact details. They stay in this folder, and the
manager decides how long to keep them.

## 3. The key (manager)

The primary manager creates an API key in the AgentLoft
admin app, on the **API Keys** page under **Account**. AgentLoft shows it only once,
so it goes straight into the key file. Never create, rotate or revoke keys from
Claude.

1. Offer to open the key file in a text editor: Windows `notepad "<private>\agentloft-key.env"`,
   macOS `open -e "<private>/agentloft-key.env"`. If the manager declines, give
   them the full path.
2. The manager replaces `al_live_your_key_here` with their key and saves the file.
3. Check it without showing it:
   `python <skill>/scripts/collect.py --config <private>/config.json --check-key`
   It prints only whether a usable key is set and where it came from. If it says
   the placeholder is still there or the key looks incomplete, ask the manager
   to fix the file. Never open it yourself.

While the manager gets their key, mention they can say *Show me a demo* to see
the reports with made-up leads.

Never ask for the key in the conversation. If the manager pastes it into the
chat anyway, do not repeat it. Suggest revoking that key in AgentLoft and
putting a new one in the file.

**Alternative: an environment variable.** `AGENTLOFT_CRM_API_KEY` in the
environment takes priority over the file. On Windows it is a user environment
variable (Start, "Edit environment variables for your account"), followed by
fully quitting and reopening Claude Desktop. In Claude Code on macOS it can go
in the `env` block of `~/.claude/settings.json`; never open or print that file
while using this skill.

## 4. First collection

Run the collector from SKILL.md step 1 and read the summary aloud. If any list is
partial, say which list and why before reporting anything.

## 5. Name the owners (optional, recommended)

AgentLoft's API returns owner IDs only. To set up My Leads and readable names, run:

`node <skill>/scripts/owners.cjs <snapshot>`

It lists each owner ID with its lead count and up to three example leads. Ask the
manager which ID is theirs, and optionally the names of the others. Save these in
`config.json` as `self_owner_id` and in `owners` as `{"12345": "Jordan"}`.

If only one owner is listed (apart from Unassigned), ask whether that is the
manager and whether they work alone. A solo agent needs only `self_owner_id`
and one label for themselves, such as `{"7": "You"}`.

Optionally, ask which of their stage names mean a lead is archived or no longer
active, and save them as `archived_stages`, such as `["Closed Out"]`. Fresh
activity on those leads is then flagged as a reactivation candidate. Leave it
empty if they don't use such a stage.

These are the manager's own labels, not verified by the API. Each collection
copies them into its snapshot, so they apply from the next refresh. Until then,
`report.cjs --owner mine --self-owner <id>` gives My Leads on the current snapshot.

When setup is done (after this step, or after step 4 if the manager skips
naming owners), show the **Things you can ask** list in SKILL.md section 6.

## 6. Day to day

- Refresh only when the manager asks. There is no schedule and nothing runs on its own.
- Every refresh writes a new snapshot file. The `changes` mode compares
  against the latest older one with the same `scope_id`.
- To stop using it, the manager revokes the key in AgentLoft, deletes
  `agentloft-key.env` (or removes the environment variable), and deletes the
  private folder if they want.
