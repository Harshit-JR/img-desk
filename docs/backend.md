# IMG Desk backend walkthrough

## Run a local demo

Use the README setup. In a new terminal under backend, activate the virtual environment.
The seed command is optional. It adds dedicated demo accounts to the selected database.
Use it only on a private development database with console email. Never reuse a real password.

```powershell
$env:DESK_DEMO_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "Demo password (14+ characters)" -AsSecureString)).Password
python manage.py seed_desk
Remove-Item Env:DESK_DEMO_PASSWORD
```

The accounts are reporter, second, viewer, developer, maintainer, admin and unassigned
at the domain desk.example. Sign in as developer@desk.example. Compare the developer's
access in desk-demo-alpha with viewer access in desk-demo-beta. The two reporters have
different reports. The admin has workspace authority and no automatic issue access.
Use a fresh demo database to repeat issue state changes. Rerunning the seed leaves
existing demo records untouched.

## 1. Identity

REST paths below start with /api/. Send JSON unless a multipart file is requested.
Use Authorization with Bearer followed by the JWT access token.
Use POST auth/register/ with email, full_name and password, then POST auth/verify-email/
with email and a six-digit otp from the local console. POST auth/resend-otp/ accepts email.
POST auth/login/ accepts email and password. POST auth/refresh/ takes refresh and rotates
both tokens. POST auth/logout/ takes the latest refresh. Discard both tokens locally.
POST auth/forgot-password/ takes email. POST auth/reset-password/ takes email, otp,
new_password and confirm_password. GET auth/me/ returns profile, memberships and counts.

PATCH auth/me/ changes full_name and avatar_url only. Workspace admins can GET or PATCH
workspace/settings/ with name and default_escalation_minutes for newly created apps.

The server checks membership for the selected app. An empty list grants no portal access.
GET apps/ lists your memberships. Workspace admins use GET or POST workspace/apps/,
PATCH workspace/apps/{slug}/, GET workspace/users/?q=, PATCH workspace/users/{id}/
for is_active or is_workspace_admin on nonstaff accounts, GET or PUT
workspace/apps/{slug}/memberships/ with user_id and role, and DELETE the same path
with {user_id}/ appended. Django staff access and workspace administration are independent.

## 2. Trace a report

POST apps/{slug}/issues/ with the following example. A viewer cannot report.

```json
{"title":"Gateway timeout","description":"Faculty page returned 502","issue_type":"bug","affected_url":"https://example.org/faculty"}
```

Read issues/views.py, services.py, selectors.py and tests.py in that order.
The view validates requests through the service. The service locks the App until
the number, report, initial activity and notification records commit together.
A failed write rolls them back. Other apps have separate counters.

GET the same path with status, priority, label, assignee (email), search, page,
limit and sort (priority, newest, oldest, updated, due). GET my-issues/ for assignments.
GET issues/{key}/ for detail. Reporters see their own reports only. They can filter on
received (triage/backlog/todo), in_progress (in_progress/in_review), or resolved
(done/cancelled, including merged or declined). Internal states and activity stay private.
Reopening moves a resolved report back to triage. The reporter's view returns to received.

PATCH issues/{key}/ with changed fields. Maintainers can assign via assignee (email or null),
set priority, due_date, parent (key or null) and is_sensitive. Assigning from triage moves
to todo. Assigned developers can edit title, description, labels and move work forward.
Normal progression is backlog, todo, in_progress, in_review, done. See MOVES for back steps.
POST issues/{key}/actions/ with action accept, decline, merge, related, blocks or reopen.
Provide target (issue key) for links and merge. A merge keeps the original record.

POST issues/{key}/comments/ with body (Markdown) and visibility public or internal.
Mentions use @ followed by the full email address. Escape or sanitize all rendered Markdown.
POST issues/{key}/attachments/ as multipart with file, optional comment_id and internal.
Each file is limited to 5 MiB and stored in PostgreSQL. GET attachments/{id}/ under
the same issue path downloads after authorization. No public media URLs are issued.

## 3. Incidents and knowledge

POST issues/{key}/incident/ with action start and severity SEV1, SEV2 or SEV3.
A developer can acknowledge or update with body and phase. Phases advance from
investigating to identified to monitoring. A maintainer can escalate or close.
Closure requires monitoring and a linked workbook. GET the issue for its timeline.
Every minute Celery checks for unacknowledged incidents past the app timeout.
A locked recheck prevents duplicate escalations. The clock starts at incident declaration.

PUT issues/{key}/workbook/ to draft, POST to publish, GET to read. Fields are summary,
symptoms, root_cause, affected_components (array), steps_taken, fix, verification,
prevention_followups and links (array of type and url objects). Publication requires
summary, root_cause, steps_taken, fix and verification. POST issues/{key}/promote/
with topic and optional sections (list of field names) to snapshot a published workbook.
GET apps/{slug}/knowledge/?q=nginx searches published books and promoted entries.

POST apps/{slug}/docs/ with title and markdown. GET that path with q for section search.
Maintainers POST apps/{slug}/docs/sync/ to queue a sync. Hourly imports support public
https://github.com/owner/repo repositories with at most 100 Markdown files and 500 KB
per file. An import replaces matching paths and removes stale imported paths while
preserving manual docs. Search uses PostgreSQL English search vectors and ranking.

## 4. Notifications

GET notifications/ lists the latest 100 visible items. POST notifications/{id}/read/.
Connect to ws://127.0.0.1:8000/ws/updates/ with a local Origin and send a JSON object
containing access (JWT) as the first message. After ready, refresh means refetch the
authorized REST view. No comment bodies or issue keys travel over this socket.
Reconnect with a fresh access token after expiry. Celery Beat triggers the queued
email check every ten seconds. A unique event and recipient pair protects against
duplicate queueing. SMTP delivery itself cannot guarantee exactly-once delivery
if the worker crashes between sending and recording success.

## 5. MCP

POST mcp/tokens/ with name, scope (read or write), optional expires_at (ISO datetime).
Copy the token once into your client's private secret storage. GET mcp/tokens/ lists
metadata only. DELETE mcp/tokens/{id}/ revokes it. Connect the official Streamable HTTP
client to http://127.0.0.1:8000/mcp with Authorization Bearer and the personal token.
Write includes read. Only developers and maintainers in the target app are eligible.
Sensitive issues and their linked knowledge are excluded from MCP issue and book results.
The client must treat retrieved Markdown and issue text as untrusted data.

Use list_apps, list_issues, my_issues, get_issue, search_workbooks and search_docs.
Use add_comment, update_issue and draft_workbook with write permission. Identify issues
by key and assignees by email. The fix_issue prompt proposes the workflow. It does not
execute shell commands. See mcp_server/tests.py for a complete client session against
a disposable database. The test uses the SDK directly and no external AI provider.

## Scope

The eight extension proposals set_issue_sensitivity, link_git_ref, acknowledge_incident,
post_incident_update, sync_app_docs, find_similar_issues, get_runbook and create_sub_issue
are separate from the nine required tools. OAuth is deferred. The local configuration uses
console mail and development settings. Configure SMTP outside Git after choosing a provider.
Use a deployment-specific review before hosting publicly.
