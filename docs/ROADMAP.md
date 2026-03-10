# Roadmap

## Current completed slices

### Slack plumbing v1
Status: Done

Includes:
- Slack event intake
- signature verification
- retry dedup
- task creation/persistence
- thread-aware responses
- optional outbound acknowledgments and task updates

### Calendar v1
Status: Done

Includes:
- today / next / upcoming / reminder APIs
- morning agenda
- free-at check
- schedule context
- proactive reminder check with dedup
- real Google Calendar validation

## Next slices

### 1. Project operating model integration
Status: Ready

Goal:
- make Notion, GitHub, and Calendar work together as one planning/delivery loop

Deliverables:
- documented operating model
- Notion schema definition
- GitHub update cadence
- Calendar scheduling rules

### 2. Notion integration v1
Status: Planned

Goal:
- sync roadmap/progress into Notion project board

Deliverables:
- create/update project items
- progress update flow
- decision log updates

### 3. GitHub sync cadence
Status: Planned

Goal:
- push meaningful feature slices and announce briefly

Deliverables:
- branch/commit/push workflow
- one-line completion notifications

### 4. Calendar scheduling v2
Status: Planned

Goal:
- move from awareness to execution scheduling

Deliverables:
- create work blocks
- schedule milestone reviews
- planned feature execution windows

### 5. Gmail integration v1
Status: Planned

Goal:
- inbox triage and proactive email awareness

Deliverables:
- urgent unread detection
- concise inbox summaries
- later: drafting assistance

## Recommended sequence

1. operating model
2. Notion integration
3. GitHub sync cadence
4. Calendar scheduling
5. Gmail
