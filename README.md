# Aurora Granite — Night Sheet Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/joyrichh/makefun-best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/joyrichh/makefun-best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match on a night sheet under aurora light, built for the
[make.fun best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125):
top-down pebbled ice, a painted house, crimson and amber granite, and a
scoreboard that always shows the end, the hammer and the score.

## The game

1. **Real ends** — 8 stones per team, alternating deliveries, hammer throws
   last and passes to the team that did not score; a blank end keeps it.
2. **Shot-making** — mouse aim with a predicted curl path, a weight meter in
   named zones (Guard / Draw / Hit / Peel), in-turn and out-turn spin.
3. **Curl physics** — friction, late-slide curl, elastic stone collisions:
   draws, freezes, hit-and-rolls, doubles and peels all play honestly.
4. **Sweeping** — scrub the mouse (or mash ←/→) and two sweepers work the
   ice ahead of the stone, extending and straightening the line and leaving
   a frost brush trail.
5. **Rules enforced** — hog-line removal, free-guard-zone protection for the
   first five deliveries, back-line and side-board outs, house scoring.
6. **AI skip** — reads the house, calls guards, draws, freezes and
   hit-and-rolls, and proves each candidate by simulating it on the same
   physics; three difficulties (Club / Provincial / World).
7. **Modes** — 2/4/8-end matches vs the AI, 2P hotseat, and a Shot Lab with
   graded practice setups (draw to the button, peel the guard, hit and roll).
8. **Sound** — procedural WebAudio: granite rumble, collision clacks, house
   chime. No assets, no network, pure canvas.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Mouse aims, wheel sets weight, Q/E choose the curl, Space delivers,
scrubbing sweeps. `main.ts` is the hand-in program: it copies `game/` and
`screenshots/` to `/output` and writes `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=tyaaecq3&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
