# gametest1

Small browser demos. Each folder is self-contained and runs from a static server.

| Demo | What it is | Port |
| --- | --- | --- |
| `01-neon-drift/` | Three.js endless runner game | 12000 |
| `02-character-demo/` | Rigged character walking around a walled courtyard map | 12001 |

## 01-neon-drift

A neon endless runner. No build step, no install.

```bash
python3 01-neon-drift/serve.py --bind 0.0.0.0
```

Steer with `A`/`D` or `←`/`→`, `Space` to start, `P` to pause. Collect gold orbs for combo
points, dodge red blocks, survive three hits. Best score is kept in `localStorage`.

## 02-character-demo

A third-person character sandbox using the CC0 RobotExpressive model, with all 14 of its
animation clips playable. The map is a walled courtyard with crates, pillars, rocks and a raised
deck reached by a ramp; everything solid blocks movement.

```bash
python3 02-character-demo/serve.py 12001 --bind 0.0.0.0
```

Walk with `WASD`, `Shift` to run, `F` or click to attack, `Space` to jump, drag to orbit the
camera. See `02-character-demo/README.md` for the clip list and asset credit.
