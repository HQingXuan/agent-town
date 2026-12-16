# agent-town

A tiny pixel town of AI citizens with goals, secrets and grudges. You are their god.

Claude writes each town day (who does what, who lies, who wins the election). When a citizen invents something, Codex builds it as real code, and it shows up in the town.

## Try the demo

Open `demo/ai-town.html` in a browser. It plays by itself. Use the god powers (flood, lightning, rumor, swap minds, aliens, stranger) and answer prayers.

The demo's story is scripted. No AI runs in it yet.

## Repo

| Path | What |
|---|---|
| `demo/ai-town.html` | Playable demo, one self-contained file |
| `demo/orca-workflow.html` | How the agents run on a remote Orca server, animated |
| `docs/plan.html` | Milestones |
| `docs/high-level-design.html` | Parts and how they connect |
| `docs/low-level-design.html` | Data, prompts, events, commands |
| `docs/decisions.md` | Decision log |
| `tests/smoke.js` | Runs the demo headless for 400 simulated seconds |

## Test

```bash
node tests/smoke.js
```

Needs Node 18+. No dependencies.
