# The Knights Of Light: Power Rush

A VR (and on-screen) action game for **Meta Quest 3 / 3S**, built as a single web page with
[three.js](https://threejs.org/) and WebXR. Play as Nick, Morgen, James and Ray, climb a 60-floor tower of
masked criminals using Gorilla Tag-style arm movement, and rip open vent covers with your grapple to reach the
next floor.

> Fan project. The knights are based on characters from @PlatnumplayerYT's *Knights of Light* series; the stats
> and looks here are placeholders. No license is included yet: add one before accepting contributions.

## Play it

| How | Steps |
| --- | --- |
| **Quest Browser** | Host the repo with GitHub Pages (run the *Deploy to GitHub Pages* workflow), open the address in the Quest Browser, tap **Enter VR**. Use the browser's *Install* option to keep it as an app. |
| **Android APK** | Push to `main`. The *Android APK* workflow builds `app-debug.apk` (artifact `power-rush-apk`). Install with `adb install app-debug.apk`. The APK shows the game in Android's web view, which probably has **no WebXR**, so use it for on-screen play. |
| **On a computer** | Serve the folder with any static server (`npx serve .`) and open it. Needs internet for three.js. |

## Modes

- **Story**: Dispatch reports a crime boss raiding Apex Tower. Sewer tutorial, vent crawl, then 60 floors with boss fights and cutscenes.
- **Raid the tower**: endless floors with elevators.
- **Knights HQ hub**: walk around the rooftop HQ; step on a pad to start a mode.
- **Sandbox**: drive cars, fly planes, and spawn enemies with the spawn gun.
- **Tutorial**: sewers, grapple and vent practice.
- **Multiplayer**: private codes or public lobbies, shared enemies, voice chat.

## Controls

| | VR (Quest) | On screen |
| --- | --- | --- |
| Move | Push your hands off the floor, walls and desks (Gorilla Tag style). Menu option for thumbstick walking | WASD |
| Look / turn | Head, right stick | Click once, then mouse (Esc releases) |
| Jump | A / X, or launch with your arms | Space |
| Attack | Swing your weapon (right hand), punch (left hand) | Click |
| Shockwave | Grip | E |
| Grapple | Hand to hip + grip, aim, trigger. Hooks vent covers, computers, walls and ceilings (trigger again to let go) | G |
| Grab / throw | Trigger near an object, release to throw | F |
| Eat | Bring food to your mouth | n/a |
| Switch character (solo) | B / Y | C |
| Mute voice chat | Click a stick | V |
| Vehicles | A / X beside one to get in or out | Enter |
| Spawn gun (sandbox) | Hip + grip twice; trigger spawns, B / Y changes type, grip clears | Q, click, R, Backspace |

## Project layout

```
index.html            the whole game (one file)
manifest.json, sw.js  installable web app + offline cache
icons/                app icons
app/, *.gradle        Android wrapper that bundles index.html into an APK
tools/smoke-test.cjs  runs every mode against a stand-in for three.js (no browser needed)
tools/record-trailer.mjs  records real gameplay footage to an MP4 (Playwright + ffmpeg)
.github/workflows/    ci.yml (tests), android.yml (APK), pages.yml (optional website)
```

## Development

```bash
node tools/smoke-test.cjs index.html     # fast sanity check, also runs in CI
cd tools && npm install && npx playwright install chromium
npm run trailer                           # writes trailer-gameplay.mp4 (needs ffmpeg; slow without a GPU)
```

The smoke test catches typos and runtime errors but renders nothing, so test changes in a headset too.

## Notes

- Progress (skins, unlocks, name) is saved in the browser's local storage on each device.
- Multiplayer runs on the claude.ai lobby service, so it only works while the page is opened from a claude.ai
  artifact link by signed-in users. A copy hosted elsewhere plays solo.
- Voice lines use the browser's built-in text-to-speech, not recorded actors.
- three.js r128 is loaded from cdnjs (the Android workflow bundles it into the APK).
