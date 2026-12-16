# agent-town

A tiny pixel town of AI citizens with goals, secrets and grudges. You are their god.

Claude writes each town day (who does what, who lies, who wins the election). When a citizen invents something, Codex builds it as real code, and it shows up in the town.

## Try the demo

```bash
npm start   # python3 -m http.server 8000
```

Open http://localhost:8000/demo/ai-town.html. It plays by itself. Use the god powers (flood, lightning, rumor, swap minds, aliens, stranger) and answer prayers. (Opening the file directly won't work, because browsers block modules on `file://`.)

The day plays from `state/events.json`, written by hand for now. No AI runs in it yet.

## Repo

| Path | What |
|---|---|
| `demo/ai-town.html` | Page shell for the town |
| `src/engine.js` | Validates and applies events; shared by Node and the browser |
| `src/render.js` | Pixel town, citizens, god powers, event player |
| `state/world.json` | Town state: citizens, places, mayor, inventions |
| `state/events.json` | Today's events (the Director writes this from M2) |
| `demo/orca-workflow.html` | How the agents run on a remote Orca server, animated |
| `docs/plan.html` | Milestones |
| `docs/high-level-design.html` | Parts and how they connect |
| `docs/low-level-design.html` | Data, prompts, events, commands |
| `docs/decisions.md` | Decision log |
| `tests/` | Engine tests, plus a headless smoke run of 400 simulated seconds |

## Test

```bash
npm test
```

Needs Node 18+. No dependencies.
