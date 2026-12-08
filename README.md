# AgentLoft Manager Lead Desk for Claude

A Claude skill for AgentLoft **primary managers**, whether you run a team or
work on your own. Ask Claude *"What should I look at today?"* and get:

- who asked for something
- which leads to talk about first, and why
- each agent's lead book and its gaps (or just yours, if you work alone)
- a brief and draft follow-up for any lead
- saved-search coverage
- 14-day activity, and what changed since your last check

An optional dashboard shows the same results. If you connect Slack, Claude can
also send each agent their own active leads, after you approve the messages.
Slack is optional; everything else works without it.

It reads your CRM through AgentLoft's **read-only API**, using
your own key. It never changes anything in AgentLoft, never reassigns leads or
creates tasks, and never messages your leads. Drafts are for you to review and
send yourself.

## What you need

- An **AgentLoft primary manager** login. [AgentLoft's API docs](https://api-docs.agentloft.com/) say a user with
  the **Administer System** permission creates API keys, and a key sees the
  leads its creator sees. Create yours as the primary manager, so it sees every lead.
  Working on your own? If you set up your AgentLoft account yourself, you are
  most likely its primary manager. If you don't see **Account → API Keys**,
  ask AgentLoft support who the primary manager is.
- **Claude Desktop with the Code tab**, or Claude Code. The Code tab is part of
  paid Claude plans.
- **Node.js 18+** and **Python 3.11+** on your computer. Claude checks for both
  on the first run and tells you if one is missing.

## Quickest way: let Claude set it up

1. Make an empty folder for your lead desk, such as `Documents\agentloft-lead-desk`
   on Windows or `Documents/agentloft-lead-desk` on a Mac, and open it in
   Claude Desktop's **Code** tab.
2. Say:

   > Install the AgentLoft Manager Lead Desk from https://github.com/momba5/agentloft-manager-lead-desk, then set it up.

3. When Claude says to, start a new Code tab session in the same folder and
   say **"Set up my AgentLoft lead desk."**

Claude asks before each step. The one part only you can do is creating your
AgentLoft key and pasting it into the file Claude opens for you
([Step 3](#step-3-create-your-agentloft-key-and-paste-it-in)). Never paste it
into the chat. Want a look first? Say **"Show me a demo."** It uses made-up leads.

Steps 1 to 4 below are the same setup, done by hand.

## Step 1: Install the skill

**Claude Desktop Code tab or Claude Code (recommended)**

In a terminal (PowerShell on Windows, Terminal on Mac), run:

```powershell
claude plugin install agentloft-manager-lead-desk --marketplace momba5/agentloft-manager-lead-desk
```

In Claude Code you can type the same thing as a command:
`/plugin install agentloft-manager-lead-desk --marketplace momba5/agentloft-manager-lead-desk`

If the `claude` command isn't available on your computer, install by hand:

1. Download `agentloft-manager-lead-desk.zip` from this repository's **Releases** page.
2. Unzip it so the folder sits at:
   - Windows: `%USERPROFILE%\.claude\skills\agentloft-manager-lead-desk\`
   - Mac: `~/.claude/skills/agentloft-manager-lead-desk/`
3. Start a new Code tab session.

**Claude chat (optional, review only)**

1. In Claude, go to **Customize → Skills → + → Create skill → Upload a skill**.
2. Choose the zip from **Releases**. Code execution must be turned on.

Chat cannot refresh your CRM, because there is no safe place there for your
key. To review data in chat, attach a snapshot file made in the Code tab.

## Step 2: Make your lead-desk folder

1. Make a folder just for this, such as `Documents\agentloft-lead-desk` on
   Windows or `Documents/agentloft-lead-desk` on a Mac. Your settings, your key
   and your lead snapshots will live here.
2. In Claude Desktop, open the **Code** tab and choose that folder for the
   session. In a terminal, run `claude` from inside the folder.
3. Say:

> Set up my AgentLoft lead desk.

Claude checks Node.js and Python. Then, with your okay, it creates:

- `config.json`, with a short name for your business and your timezone
- `snapshots/`, where each CRM read is saved
- `agentloft-key.env`, the place for your AgentLoft key, holding the
  placeholder `al_live_your_key_here` until you paste your key in
- `.claude/settings.json`, a rule that stops Claude from opening your key file
- `CLAUDE.md`, a short note that tells Claude this folder is your lead desk, so
  *What can you do?* here gets you the list of things to ask

It then offers to open `agentloft-key.env` in Notepad (TextEdit on a Mac).

## Step 3: Create your AgentLoft key and paste it in

1. Sign in to the AgentLoft admin app as the primary manager.
2. Open the **API Keys** page under **Account**.
3. Create a key and name it something like *Claude lead desk*.
4. **Copy the key right away.** It starts with `al_live_` and AgentLoft shows it
   only once. If you lose it, revoke it and create a new one.
5. In `agentloft-key.env`, replace `al_live_your_key_here` with your key and save.
6. Tell Claude *Done*. It checks the key is there without showing it.

Good to know:

- A key sees what its creator sees. As primary manager, that is every lead.
- A company can have up to 10 active keys. Give each tool its own key, so you
  can revoke one without breaking the others.
- A key stops working when you revoke it, or if the user who created it is
  deleted, deactivated or loses the Administer System permission.
- Never paste the key into a Claude chat, an email or a text. If it ends up
  somewhere it shouldn't, revoke it in AgentLoft and put a new one in the file.

<details>
<summary>Prefer an environment variable?</summary>

If `AGENTLOFT_CRM_API_KEY` is set in your environment, it is used instead of the file.

- **Windows:** open Start and search **"Edit environment variables for your
  account"**. Under *User variables*, choose **New…**, set the name to
  `AGENTLOFT_CRM_API_KEY` and paste your key as the value. Choose **OK**, then
  fully quit Claude Desktop, including the icon near the clock, and open it again.
- **Mac (Claude Code):** add `"AGENTLOFT_CRM_API_KEY": "<your key>"` inside the
  `"env"` section of `~/.claude/settings.json`, then restart Claude.

</details>

## Step 4: Finish setup

Once the key checks out, Claude:

1. Reads your CRM for the first time and tells you if anything came back incomplete.
2. Lists the owner IDs it found, with a few example leads each. Tell it which
   one is you so **My Leads** works, and name your agents if you like.
   AgentLoft's API gives owner numbers, not names. If you work alone, there is
   just one owner: you.

## Every day

Open the Code tab in your lead-desk folder and try:

- *What should I look at today?*
- *Who asked for something in the last 24 hours, and who owns them?*
- *Which leads should we talk about first, and why?*
- *How are my agents' lead books looking?* or *Just my leads.*
- *Tell me about lead 12345 and draft a follow-up.*
- *Who's interested in this listing?*
- *Which active buyers don't have a saved search?*
- *What changed since I last checked?*
- *Show me the dashboard.*

Ask *What can you do?* in your lead-desk folder any time, and Claude shows this list.

**Working alone?** Once Claude knows the only owner is you, it talks about your
leads instead of a team, skips agent comparisons, and the dashboard shows
*All leads* and *Lead book & gaps* instead of team views. If you add an agent
later, it notices the second owner and switches back.

Claude reads fresh data only when you ask. Nothing runs on a schedule. Each
refresh saves a new snapshot in your private folder, which is how *what
changed* works.

## Optional: send leads to Slack

Each morning, ask Claude:

> Send my agents their hot leads on Slack.

Each agent gets a direct message about their own leads that were active in the
last 24 hours. It covers what they asked for or looked at, their saved search,
a talking point and their email. If you like, the same leads also go in a team
channel thread, where agents react ✅ once they've reached out. Later you can
ask *Who has reached out?*

**Working alone?** You don't need Slack. If you already get alerts there, ask
*Put my hot leads in Slack*. Claude posts the list in the channel where your
alerts land, or in your own DMs if you prefer. It comes from your own account,
so Slack may not ping you for it; your existing alerts still do that. Contact
details go in that channel only if you're the only one in it.

Claude shows you every message and who it goes to, and sends nothing until you
say yes. Messages come from your own Slack account. On a team, contact details
go only to that lead's own agent, never to the channel. Demo data is never sent.

**To connect Slack (once):**

1. Your Slack workspace must allow the Claude app. Your Slack admin may need to
   approve it.
2. In a terminal, run:

   ```powershell
   claude mcp add --transport http --scope user --client-id 1601185624273.8899143856786 --callback-port 3118 slack https://mcp.slack.com/mcp
   ```

3. Run `claude`, type `/mcp`, choose **slack**, and sign in to Slack in the
   browser that opens. Then close that terminal.
4. In your lead-desk folder, say *Set up Slack for my lead desk.* Claude
   matches each agent to their Slack account, and you confirm each one. Working
   alone, it asks which channel or DM to use instead.

This is Slack's official server, used through Claude's Slack app. If your
company has Claude Team or Enterprise with the Slack connector turned on, it
may already be available.

## What it can't tell you

AgentLoft's API doesn't include these, so Claude reports them as unknown
rather than guessing:

- calls, emails and meetings
- response times
- sales outcomes and lead source
- current listing inventory or prices
- whether a request has already been handled

The priority ranking is an explainable review aid, with its points shown. It is
not a prediction or an agent score.

## Privacy

- **Read-only.** AgentLoft's API is GET-only and cannot change your account.
- **Your key stays in one place:** `agentloft-key.env` in your lead-desk folder,
  or your environment settings. Claude is set not to open that file, and the key
  never goes into snapshots, the dashboard, the chat or Slack. Nothing here ships
  with a key; you add your own.
- **Your data stays local.** Snapshots and the dashboard contain your leads'
  contact details. They stay in the private folder you choose. The dashboard
  is an offline file; keep it to yourself.
- **Rate limits.** A refresh reads at most 10 pages per list, spaced out to stay
  under AgentLoft's rate limit.
- **Slack, if you connect it.** Messages you approve leave your computer and
  stay in Slack under your workspace's rules. Nothing goes to Slack unless you
  ask and approve it.

## Stop using it

1. Revoke the key in AgentLoft under **Account → API Keys**. This takes effect immediately.
2. Delete `agentloft-key.env` from your lead-desk folder, or remove the
   `AGENTLOFT_CRM_API_KEY` environment variable if you used one.
3. Uninstall with `claude plugin uninstall agentloft-manager-lead-desk`, or
   delete the skill folder.
4. Delete your private data folder if you no longer want the snapshots.
5. If you connected Slack, remove it with `claude mcp remove slack --scope user`.

## For developers

```text
python package.py            # check the skill against Claude's upload rules, then build dist/*.zip
node --test tests/*.test.cjs
python -m unittest discover -s tests -p "test_*.py"
claude plugin validate .
```

To release an update, raise `version` in `.claude-plugin/plugin.json`,
`.claude-plugin/marketplace.json` and `SKILL.md` together. Installed copies only
update when the version changes. Then attach the new `dist/` zip to a GitHub
release. Managers update with `claude plugin update agentloft-manager-lead-desk`,
or by downloading the new zip.

## License

Free to use under the [PolyForm Shield License 1.0.0](LICENSE.md). In plain
terms: you can use it, change it for your business and share it, but not to
offer a product that competes with it. It comes as is, with no warranty. To use
it in a way the license doesn't cover, contact [Omnishun.com](https://omnishun.com/).

---

Another Fabulous Creation by [Omnishun.com](https://omnishun.com/), built for AgentLoft users. Not an official AgentLoft product.
