# Velocity module (RepOne VBT fork)

Adds RepOne sensor velocity tracking and set video to Ischys.

## What it does

- **Sensor strip** at the top of an active workout: sensor status (tap to connect), a **Record** button, and while a set is filling, a countdown to the end-set timeout (tap to end now).
- **Reps fill the next set.** Each sensor rep goes into the set Ischys already treats as next (`src/lib/nextSet.ts`, superset-aware). The rep count is written through the screen's own `editReps`.
- **End-set timeout** (default 30 s, set in the sensor screen): when no rep comes for that long, the set is ticked through the screen's own `toggleDone`. The rest timer, effort prompt, Live Activity and Watch behave as if you ticked it by hand.
- **Velocity under each set**: best mean velocity (coloured by velocity loss: under 10 % green, under 20 % amber, otherwise red), average ROM and loss %. Stock Ischys rows are unchanged for sets without sensor data.
- **Camera** (`/velocity/camera`): records the next set with a live overlay, stops by itself when the set ends, then opens playback.
- **Playback** (`/velocity/video/[setId]`): each rep's velocity appears at the moment it happened. You can share or delete the video.
- **Export with data** (Android): re-encodes the set video with the velocity card burned into every frame (local module `modules/velo-burn`, Media3 Transformer, same Media3 version as expo-video), saves it to the gallery and offers to share it.
- **Voice** (sensor screen: Off / Stop warning / Every rep + stop): text-to-speech (`expo-speech`, `src/velocity/voice.ts` + `speak.ts`) says each rep's mean velocity as it lands ("0.72"), and "Stop. 22 percent slower." / "Stop. Under 0.30." when the velocity stop fires (with the buzz and banner; never on warm-ups). The newest callout replaces anything still queued. A ▶ Test button plays a sample.
- **CSV / JSON export** (Settings → export): CSV rows gain velocity columns after `rpe` (kept reps, mean velocity avg / best / first / last, loss %, peak-end, peak, ROM, PKH, and each rep's mean and peak velocity separated by `;`), blank for sets without sensor reps. JSON sets with reps gain a `velocity` object: the summary plus every rep as the sensor sent it, thrown-out and misread reps marked (`src/velocity/exportVelocity.ts`). A JSON import restores each set's reps; a CSV import reads past the velocity columns. Videos aren't exported.
- **Gallery**: each finished recording is also saved to the phone's gallery / photo roll (write-only access on Android, the same way Ischys saves share images). The app keeps its own copy for playback.
- **Demo sensor** in the sensor screen, to try the flow without hardware.
- **25 kg bar** added to Bar & plates (`src/domain/plateMath.ts`).

## Where it lives

| Path | What |
| --- | --- |
| `src/velocity/` | protocol, maths (+ tests), sensor service, state, storage, workout hook, components |
| `app/velocity/` | `device`, `camera`, `video/[setId]` screens |
| `app/workout/[id].tsx` | `useWorkoutVelocity`, `<SensorStrip>`, `setFooter` (marked "VeloTrack fork") |
| `src/components/workout/ExerciseCard.tsx` | optional `setFooter` prop |

Per-set data is stored in a `velo_sets` table in each profile's database. It is created with `CREATE TABLE IF NOT EXISTS`, not a Drizzle migration, so upstream migrations merge cleanly. It is not yet included in Ischys backups or exports. Videos are kept in the app's documents folder (`velocity-videos/`).

## App identity

The Android package is `nz.velotrack.reponevbt` and the app name is "RepOne VBT", so this fork installs next to Play Store Ischys. Side effects of that:

- The Wear OS companion (`wear/`) pairs by the `app.ischys.mobile` id, so it does not pair with this build.
- Both apps register the `ischys://` link scheme, so Android may ask which one to open.

The iOS identifiers are unchanged.

## Licence

Ischys is MIT. The RepOne BLE protocol (`src/velocity/protocol.ts`) is derived from [RepOnePersonal](https://github.com/squatsandsciencelabs/RepOnePersonal), licensed [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0). The velocity module is therefore for **personal, noncommercial use only**.
