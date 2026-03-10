# Operating Model

## Purpose

`agent-tech` should operate as a lightweight project operating system:

- **Slack** = task intake and thread updates
- **Calendar** = scheduled execution blocks and milestone timing
- **Notion** = project planning, kanban, progress log, decisions
- **GitHub** = code delivery and source of truth for implementation
- **Alice** = orchestrator that keeps these systems aligned with minimal noise

## System of record

### GitHub
Use GitHub as the source of truth for:
- code
- commits
- branches
- pull requests
- shipped features

### Notion
Use Notion as the source of truth for:
- roadmap
- project board / kanban
- feature status
- decision log
- milestone notes

### Google Calendar
Use Calendar only for:
- work blocks
- milestones
- deadlines
- review sessions
- high-value reminders

Do **not** put every task in Calendar.

## Workflow

### 1. Intake
Requests enter from:
- Slack
- direct chat
- manual planning

Output:
- a tracked task or project item

### 2. Planning
Large work is broken into:
- feature slice
- outcome
- status
- owner
- next action

Primary home:
- Notion board

### 3. Scheduling
Only work that needs time commitment gets scheduled into Calendar:
- feature implementation block
- review block
- milestone checkpoint

### 4. Delivery
When a meaningful feature slice is done:
- commit locally
- push to GitHub
- update Notion progress
- notify Kai in one short line

## Notification style

Alice should keep updates brief:
- one line for GitHub push
- one line for Notion update
- one line for milestone completion

## Minimum viable operating cadence

### Per feature slice
1. implement
2. test
3. update docs if needed
4. push to GitHub
5. update Notion status
6. brief notify

### Per planning cycle
1. review roadmap in Notion
2. choose next slice
3. optionally schedule focused work block in Calendar
4. execute

## Notion structure recommendation

### Database: Project Board
Properties:
- Title
- Status (`Backlog`, `Ready`, `In Progress`, `Blocked`, `Review`, `Done`)
- Area (`Slack`, `Calendar`, `Notion`, `GitHub`, `Infra`, `Product`)
- Priority (`P0`, `P1`, `P2`, `P3`)
- Owner
- Planned Date
- GitHub Ref
- Notes

### Database: Decision Log
Properties:
- Title
- Date
- Context
- Decision
- Consequence

### Optional page: Progress Log
- short milestone updates
- links to commits/PRs
- links to board items

## Immediate next operating upgrades

1. create / document Notion board schema
2. define GitHub update trigger after feature slices
3. define Calendar scheduling rule for milestone/work blocks
4. later: automate Notion updates and Calendar event creation from the plan
