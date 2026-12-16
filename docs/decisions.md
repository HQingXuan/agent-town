# Decisions

- **One Claude call per town day, not one per citizen.** Keeps 10 citizens inside Claude Pro limits. Cost: citizens are less independent.
- **Events are a fixed list of data types.** The Director can't run code; the engine drops anything unknown. Cost: new behavior needs a new event type.
- **Git files instead of a database.** Free history and undo on a 4 GB box. Cost: no queries; fine at town size.
- **Orca orchestration for inventions, plain script as fallback.** Orca shows the agents' work and diffs. Cost: it's beta.
- **Demo is one self-contained HTML file.** Easy to open and share. Cost: must be split into modules at M1.
