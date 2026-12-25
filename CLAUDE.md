# Car Town: rules for anyone changing this project

Read `README.md` and the newest entries in `docs/decisions.md` first. Trust them over `docs/plan.html`, `docs/car-town-plan.md` and `docs/story-bible.md`, which describe earlier versions.

The goal is a game that stays fun after the first few minutes. Every change should give the player something better to do, see or decide.

## Game rules the owner has decided

- The player is never punished. For example, missing an order costs nothing.
- Cars stay parked until the player gives them work.
- There are no human characters, not even as statues, signs or silhouettes. Passengers are only counted.
- Races run by themselves. The player's choices are the car, the tires and the sponsor.
- All names, art, cars, sounds and music are original. No real brands, and nothing copied from other games.

If a request conflicts with one of these, ask which one wins.

## How to work

- For a new feature, first describe in a few lines what changes for the player, and wait for a yes. Do not add features nobody asked for.
- Make the smallest change that fully does the job, and reuse what is there.
- Work on a new branch. Merge or push to `main` only after the owner says yes. `main` is also the online game: every push to it is published.
- Never delete branches or rewrite history without a yes.
- The scenery for the town projects (park, balloon field, ice garden and so on) is being drawn on a branch that is not here yet. Do not start it, and leave `DRAWN` in `src/goals-view.js` alone.

## Code

- Plain ES modules. No build step, no new packages, no downloads, no AI service inside the game.
- `src/engine.js` decides money, races and rules, and never touches the page. The display code only shows the result.
- Older saves must keep loading. Never change the save key or the meaning of a saved field without a migration and a test.
- All luck in the rules comes from `town.seed`, and scenery uses the seeded `rng()`, so results repeat.
- Escape any text before it goes into the page. Keep the flat map for browsers without WebGL working.
- Keep it usable at 390 px wide, by touch and by keyboard. Motion respects `prefers-reduced-motion`.

## Before you say it is done

1. Add or update a test for each rule you change. Never delete or weaken a test to make it pass.
2. Run `npm test`.
3. Open the game in a browser if you can, try the change and look for console errors. Say plainly what you could not test.
4. Update `README.md` if the player would notice the change. Add one bullet with its cost to `docs/decisions.md` for a real design decision.

This repository is public. Put no secrets, private details or session links in files, commit messages or pull requests.
