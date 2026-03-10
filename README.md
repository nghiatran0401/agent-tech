# agent-tech

Current v1 includes:
- task intake, tracking, events
- Alice/Bob orchestration endpoints
- safe Slack bridge endpoint
- Slack task-intent classifier

### Local run
- default port: `3001`
- override with `PORT=<port>` if needed

```bash
npm run dev
```

### Smoke test
Builds the app, starts it on port `3001`, and verifies the main intake/orchestration flow.

```bash
npm run smoke
```

### Key endpoints
- `GET /calendar/today`
- `GET /calendar/next`
- `GET /calendar/morning-agenda`
- `GET /calendar/upcoming?hours=24`
- `GET /calendar/reminder?minutes=30`
- `GET /calendar/proactive-check?minutes=30`
- `GET /calendar/free-at?at=<iso>`
- `GET /calendar/context`
- `POST /notion/project-items`
- `POST /notion/decisions`
- `POST /notion/progress`
- `POST /github/update`
- `POST /calendar/work-blocks`
- `GET /gmail/summary`
- `GET /gmail/urgent`
- `GET /gmail/search`
- `POST /planning/slices`
- `POST /slack/classify`
- `POST /slack/intake`
- `POST /slack/events`
- `POST /tasks/:id/orchestrate`
- `POST /tasks/:id/complete`

### Calendar v1
Read-only calendar awareness with both real Google Calendar access via `gog` and mock-backed local testing.

Endpoints:
- `GET /calendar/today` → today summary + events + next event + free blocks
- `GET /calendar/next` → next upcoming event
- `GET /calendar/morning-agenda` → concise agenda lines for the day
- `GET /calendar/upcoming?hours=24` → upcoming events in a window
- `GET /calendar/reminder?minutes=30` → next event needing a reminder soon
- `GET /calendar/proactive-check?minutes=30` → one-shot proactive reminder candidate (deduped)
- `GET /calendar/free-at?at=<iso>` → free/busy check for a specific instant
- `GET /calendar/context` → compact schedule-aware helper context

Runtime options:
- real mode: configure `GOG_ACCOUNT` and `GOOGLE_CALENDAR_ID` (default `primary`)
- mock mode: set `CALENDAR_MOCK_FILE` for local testing without Google auth
- `CALENDAR_FAKE_NOW` can pin time for tests/debugging

Local calendar smoke test:

```bash
npm run smoke:calendar
```

### Slack events
`POST /slack/events` supports a minimal Slack Events API shape:
- `url_verification` → echoes `challenge`
- `event_callback` with `event.type=message` → routes through existing Slack intake logic
- ignores bot/system messages safely
- deduplicates retries when Slack sends the same `event_id` again
- preserves reply target metadata (`channelId`, `threadTs`) for later outbound posting
- optionally posts acknowledgments back to Slack when outbound delivery is enabled
- verifies `X-Slack-Signature` and `X-Slack-Request-Timestamp` when `SLACK_SIGNING_SECRET` is configured

If `SLACK_SIGNING_SECRET` is set, unsigned or invalid requests are rejected with `401`.
If `SLACK_ENABLE_OUTBOUND=true`, the service will try to post back to Slack using `SLACK_BOT_TOKEN_ALICE` (or `SLACK_BOT_TOKEN_BOB` when wired for Bob). By default outbound delivery is skipped safely.

### Slack task lifecycle updates
For Slack-origin tasks, these endpoints also use the stored thread/channel target for outbound updates:
- `POST /tasks/:id/orchestrate` → progress update (`in_progress`)
- `POST /tasks/:id/complete` → completion update (`done`)

Slack intake now also creates a linked planning slice when task creation succeeds.
If the Slack message mentions planning/scheduling cues like `tomorrow`, `schedule`, `plan`, or `block`, it also schedules a default work block.

### Notion integration v1
Endpoints:
- `POST /notion/project-items` → create a project board item
- `POST /notion/decisions` → create a decision log entry
- `POST /notion/progress` → create a progress update entry

Runtime options:
- live mode: set `NOTION_API_TOKEN` and target database/page ids
- mock mode: set `NOTION_MOCK=true` for local validation

Local Notion smoke test:

```bash
npm run smoke:notion
```

### GitHub + scheduling integration v1
Endpoints:
- `POST /github/update` → stage/commit and optionally push a feature slice
- `POST /calendar/work-blocks` → schedule a work block or milestone

Runtime options:
- GitHub push requires a configured git remote and credentials on the machine
- Calendar scheduling uses real `gog` by default or `CALENDAR_SCHEDULING_MOCK=true` for local tests

Local ops smoke test:

```bash
npm run smoke:ops
```

### Gmail integration v1
Endpoints:
- `GET /gmail/summary` → inbox summary + urgent/important counts
- `GET /gmail/urgent` → urgent + important candidate threads
- `GET /gmail/search` → safe inbox search wrapper with triage labels

Runtime options:
- live mode uses `gog` Gmail access with `GOG_ACCOUNT`
- mock mode uses `GMAIL_MOCK_FILE`

Local Gmail smoke test:

```bash
npm run smoke:gmail
```

### Planning loop v1
Endpoint:
- `POST /planning/slices` → create Notion project item and optionally schedule a Calendar work block in one call

Local planning smoke test:

```bash
npm run smoke:planning
```

### Project operating model
See:
- `docs/OPERATING_MODEL.md`
- `docs/ROADMAP.md`

Current recommendation:
- Slack = intake / thread updates
- Calendar = awareness + scheduled execution blocks
- Notion = roadmap / kanban / progress / decisions
- GitHub = code delivery
