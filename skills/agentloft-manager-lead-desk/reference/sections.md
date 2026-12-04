# Section guides

Each section uses `node <skill>/scripts/report.cjs --input <snapshot> --mode <mode>`
with the requested owner scope and window. All sections share one snapshot and the
rules in [workflow.md](workflow.md).

## daily: Daily manager review

`--mode daily --days 1`. Use the requested period and owner, for Whole Team or My Leads.

Lead with explicit requests, then a short list of evidence-backed conversations,
then current-owner gaps. Make each suggested next step useful to the manager.
Show the collection time, the window and any material coverage gaps. Keep the
counts consistent with the dashboard. For a single section, use that section's
mode on the same snapshot; do not collect again.

## requests: Submitted requests ("Act now")

`--mode requests --days 1`.

Show the request type, the submitted details and date, the current owner and a
proposed next step. Put showing requests first, but never claim an appointment
is available. A seller or valuation form is a request. It does not verify
ownership, equity or intent to list. Keep unassigned requests visible as
ownership questions. Several requests from one lead stay inspectable without
inflating the distinct-lead count.

Request age is not response time, and whether a request was handled is unknown.
Never label the panel unanswered, missed, overdue or an SLA. Nothing is sent or assigned.

## opportunities: Ranked lead opportunities

`--mode opportunities --days 1`.

Return a focused ranked list: lead, current owner, evidence and date, opportunity
type, the score explanation and a useful talking point. Keep requests and
signals labeled apart, with one primary opportunity per lead. When asked why
someone ranks highly, show the point contributions and caps. An unsave, a sent
alert, or a search or comment by an agent is not fresh buyer behavior.

Recent activity on a lead in one of the manager's archived stages
(`archived_stages` in `config.json`) is a review candidate. Stage names belong
to each business, so with no `archived_stages` there is no archived check. To say someone
"came back after a quiet period", you need evidence covering the quiet period. A
repeated exact page is not automatically a verified listing. Buying readiness,
unanswered status and conversion probability are unknown.

## team: Team lead books and gaps

`--mode team --days 1`.

Compare each current owner's visible lead-book size, distinct active leads,
request leads, opportunities and saved-search coverage. Keep unassigned owners
separate from unlabeled ones. Count the manager's personal leads once in team
totals, and support the personal subset. A labeled owner can show zero visible
leads. An agent missing from the API is not proof they are off the team.

Turn gaps into review questions. Who should own this conversation? Does this
active buyer need a search? Is the contact information enough? Do not infer
agent effort, neglect, capacity, calls, response times, conversion or
commissions. Never balance or reassign lead books automatically.

With `solo: true` there is one lead book, the manager's own. Describe its
coverage and gaps as review questions, without comparing agents.

## book: All leads in scope

`--mode book --owner mine` or `--owner <id>`, with `--limit N` (default 100).

List the leads with their stage, priority, latest activity and counts, highest
priority first. Report `total` against `shown`; when it is capped, say how many
are left and offer to narrow the scope. A lead with no recorded activity in the
data has no latest date; that does not mean the lead is inactive in real life.

## digest: Each agent's active leads, for Slack

`--mode digest --days 1`, with `--per-owner N` (default 5).

Groups the ranked leads by current owner, requests first, with view counts,
the lead's own saved searches, the talking point and the email. `total` is the
owner's full count; say when it is more than the leads shown. It feeds the
Slack messages in [slack.md](slack.md). The email belongs only in that owner's
own message. Unassigned leads form their own group for the manager. With
`solo: true` the only owner group is the manager's own.

## Opportunity types

Each lead's `opportunity.kind` is `request` (the lead submitted something) or
`signal` (recorded activity). `type` is the model's label:

- **Requests:** *Showing request*, *Seller inquiry* and other submitted forms.
- **Signals:**
  - *Reactivation candidate:* fresh activity on a lead in one of the
    manager's `archived_stages`.
  - *New search:* the lead created a search.
  - *Home saved:* a new current save.
  - *Search refinement:* the lead wrote a comment on a listing, which may mean
    their search needs adjusting.
  - *Repeat property interest* or *Repeat page interest:* the same known listing,
    or the same exact page, viewed on more than one date.
- **Changes mode:** *Newly returned lead*, *No longer returned*, *Owner changed*,
  *Stage changed*, *Saved state changed* and *Search setup changed*.

Explain a type from its `why` and source record, never from the label alone.

## lead: Lead brief, draft and handoff

`--mode lead --person <native-id>`. Use a lead ID the report returned. Never
guess a person from a shared email.

Give the current stage and owner, submitted requests, dated views, save and search
state, lead versus agent comments, and the opportunity and score explanation.
Separate recorded facts from questions to clarify.

The output includes a starter `draft`. Improve it from the returned request
and search context into an editable message or talking points. Never present
tracking counts as a past conversation, invent prior contact or promise
availability. A handoff carries the evidence plus the open conversations and
appointments to confirm with the owner. Do not send it, create tasks or reassign.

## property: Recorded property interest

`--mode property --property <reference>`. Take the reference from earlier
report output, such as `mls:<mls>:listing:<id>`, or one the manager supplies
that appears in the snapshot.

Show the leads and their current owners, dated views, current saves, submitted
questions and actual comments. Keep lead feedback apart from agent notes.
Summarize themes only from text actually returned, and keep disagreements and
source record IDs.

Use only known MLS and listing joins or exact recorded-page context. An empty
MLS value, or an inquiry without MLS, does not establish the same listing across
lists. Do not invent an inventory lookup, a buyer-to-new-listing match, a
price or status, physical condition or market sentiment. No bulk outreach.

## searches: Saved-search setup and coverage

`--mode searches`.

Show unique leads with searches over the visible lead total, each configured
criteria and frequency, and whether the lead or an agent created it. Several
searches from one lead do not change the total. Explain incomplete coverage
before giving a percentage. Active leads with no returned search are review
questions.

For aggregate buyer-search questions, group only explicit stored fields and
count distinct leads. Location IDs and missing budgets stay unknown. These are
visible leads' stored searches, not market demand or confirmed buying power.
Configuration and send counts do not establish delivery, opens, consent, alert
quality or which agent created a search. No search edits or sends.

## trends: 14-day activity

`--mode trends`.

Compare known daily active leads, page views, requests, newly created current saves
and new lead-created searches. The 14-day chart is separate from a 24-hour
summary. Use the same timezone and definitions as the model. Explain a change
with its records; do not invent causes.

Unknown history is not zero. The current save state is not a full save/unsave
history. Searches created by agents and sent alerts are not lead activity.
Grouping by today's owner is not the agent who owned a past event. Do not infer
lead-source ROI, sales conversion or agent performance.

## changes: Since the previous review

`--mode changes --previous <older-snapshot>`. Use the manager's existing local
snapshots; do not create a new history store.

Requires an older snapshot from the same `scope_id` with the required lists
complete. On the first review, say this snapshot is the baseline and no
comparison exists yet. Show observed owner, stage and subscription changes,
criteria and frequency changes, save-state changes, and newly returned leads,
searches and saves. Connect them to useful manager questions, with native IDs
and observation times.

Do not invent who made a change, the exact edit time, assignment history or
intermediate states. A missing record may reflect visibility; it is not proof
of deletion. A newly returned record does not establish a website signup or a lead source.
