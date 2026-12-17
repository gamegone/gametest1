# Character Demo — RobotExpressive

A third-person character sandbox: a rigged, animated robot you can walk around a walled neon
courtyard, make punch, jump, wave, dance, and more. Every animation clip in the model is exposed
as a button.

## Run

```bash
python3 serve.py 12001 --bind 0.0.0.0
```

Then open <http://localhost:12001/>.

## Controls

| Action | Keys |
| --- | --- |
| Walk | `W` `A` `S` `D` or arrow keys |
| Run | hold `Shift` while walking |
| Attack | `F` or `J`, or click the scene |
| Jump | `Space` |
| Wave / Dance | `E` / `Q` |
| Orbit camera | drag |
| Zoom | mouse wheel |
| Play any clip | the buttons along the bottom |

Movement is camera-relative: the robot turns toward the direction you steer. Clicking a clip
button plays it directly, which is the easiest way to inspect the rig.

## Map

A 60 × 60 walled courtyard. The perimeter walls, crates, pillars, rocks and the raised deck all
block the robot. The deck on the east side has a ramp: you can walk up the slope but not climb
its vertical sides, and walking off the edge drops you back to the floor. The camera pulls in
when a wall gets between it and the robot.

The layout is plain data in `map.js` (walls, crates, pillars, rocks, posts, platform, ramp) and
the same data drives the meshes in `map-view.js` and the colliders, so moving or adding a crate
is a one-line edit. `heightAt()` returns the floor height at any point; the model follows it.

## Animation clips

`Idle`, `Walking`, `Running`, `Jump`, `WalkJump`, `Punch`, `Wave`, `Dance`, `ThumbsUp`, `Yes`,
`No`, `Sitting`, `Standing`, `Death`.

Three kinds of playback:

- **Locomotion** (`Idle`, `Walking`, `Running`) is chosen automatically from your input.
- **One-shot** clips (`Punch`, `Jump`, `Wave`, `ThumbsUp`, `Yes`, `No`, `Death`, `WalkJump`) play
  once, then blend back to whatever locomotion state is current.
- **Emotes** (`Dance`, `Sitting`, `Standing`) loop until you move or pick another clip.

All transitions cross-fade, so nothing snaps.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Layout, HUD, clip buttons, import map |
| `main.js` | Scene, character loading, animation state machine, movement, orbit camera |
| `map.js` | Map layout data, ground height, collision and camera-clip math |
| `map-view.js` | Builds the map meshes from `map.js` |
| `assets/RobotExpressive.glb` | The character and its 14 clips |
| `vendor/three.module.js` | Three.js r160 |
| `vendor/jsm/loaders/GLTFLoader.js` | glTF loader |
| `vendor/jsm/utils/BufferGeometryUtils.js` | Loader dependency |
| `serve.py` | Static server |

## Notes

**Asset credit.** `RobotExpressive.glb` comes from the three.js examples
(`threejs.org/examples/models/gltf/RobotExpressive/`), created by Tomás Laulhé and released
under CC0, with modifications by Don McCurdy. CC0 means you can reuse it freely.

**Scale.** This asset ships with skinned meshes whose bind-pose bounding boxes are far larger
than the visible model, so `Box3.setFromObject()` reports a height of about 149 units when the
robot is really about 3. The demo therefore measures the skeleton's bone positions instead and
scales that to a fixed height. Keep that in mind before swapping in another character: if it
appears microscopic or gigantic, check how you measure it, not the asset.
