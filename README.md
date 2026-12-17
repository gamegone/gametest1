# Neon Drift

A small endless runner built with Three.js. No build step, no install — the browser loads
`game/vendor/three.module.js` directly.

Steer a glowing craft down a neon corridor, collect gold orbs for combo points, and dodge red
blocks. Speed ramps up the longer you survive.

## Play

Serve the `game/` folder on port 12000:

```bash
python3 game/serve.py --bind 0.0.0.0
```

Then open <http://localhost:12000/>.

## Controls

| Action | Keys |
| --- | --- |
| Steer left / right | `A` / `D` or `←` / `→` |
| Start / retry | `Space` or `Enter` |
| Pause | `P` or `Esc` |
| Mobile | tap left/right half, or swipe |

## Scoring

- Distance adds score continuously; velocity rises with distance.
- Each orb raises the combo multiplier (max x8) and pays `20 x combo`.
- Combo decays after 2.6 s without a pickup, and resets on a hit.
- Three hits ends the run. Best score is kept in `localStorage`.

## Files

| Path | Purpose |
| --- | --- |
| `game/index.html` | Markup, HUD, and neon styling |
| `game/game.js` | Scene, gameplay, input, audio |
| `game/vendor/three.module.js` | Three.js r160, vendored |
| `game/serve.py` | Static server with ETags and gzip |
