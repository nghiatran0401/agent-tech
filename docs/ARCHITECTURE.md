# Architecture

## Initial concept

`agent-tech` starts as an **AI engineering control plane**:

- chat-driven task intake
- multi-agent execution
- code + review loops
- optional external integrations later

## Agent roles

### Alice
- orchestrator
- human-facing interface
- task routing
- summary and decision layer

### Bob
- implementation specialist
- coding-heavy workflows
- senior engineer / tech lead / hands-on CTO posture

### Future roles
- research specialist
- ops / runtime specialist

## Execution loop

1. Human sends request
2. Alice triages
3. Bob implements when coding is required
4. Reviewer/ops can be added later
5. Result is summarized back to human

## Repo shape

- `apps/` — products and interfaces
- `services/` — backends, jobs, workers
- `packages/` — reusable libraries
- `scripts/` — operational utilities
- `docs/` — architecture and decision records

## Design principles

- local-first development
- automation with review gates
- small reversible changes
- explicit docs for decisions
- keep infrastructure understandable
