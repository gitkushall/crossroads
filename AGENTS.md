# Who works where

Two assistants edit this game at the same time. Stay in your own folder and neither can break the other.

| Folder | Owner | What is in it |
|---|---|---|
| `src/graphics/people/` | **Claude, since 17 December** (the user asked) | Bodies, hands, walking and running, what people hold |
| `src/graphics/` except `people/` | Codex | Models, materials, textures, buildings, trees, sky, light, rain, car interior, street sounds, rendering |
| `src/gameplay/` | Claude | Driving and walking physics, traffic and people AI, controls, camera position, shops, emergencies, jobs, on-screen panels |
| `src/shared/` | Both, carefully | The interface. Add to it freely; don't rename, remove or change the meaning of something without updating both sides |
| `src/main.js`, `index.html`, `src/styles/`, `tests/` | Claude | Start-up, panels, checks |

Two rules, checked by `npm run check`:
1. `src/graphics` never imports `src/gameplay`, and `src/gameplay` never imports `src/graphics` or `three`. Both import `src/shared`.
2. Gameplay decides, graphics shows. Graphics reads the shared data and never writes to it, except for the items marked "graphics writes" below.

Don't revert, reformat or commit the other side's unfinished files. Commit only your own paths.

# The interface

`src/graphics/index.js` gives `main.js` two functions: `build()` once, then `draw(dt)` for every picture. New effects go in there, so `main.js` never needs to change.

**Gameplay asks graphics** through `src/shared/visuals.js`: `addCar`, `removeCar`, `addPerson`, `removePerson`, `showPerson`, `giveBag`, `toScreen`. Graphics fills them in with `provide({...})`.

**Data graphics can draw from** (`src/shared/state.js`)
- `cars[]`: `cx cz y h` position and heading (+x is forward, h = 0 faces east), `pitch roll tilt`, `steer spin`, `v a` speed and acceleration, `type paint L W`, `brk` brake lights, `blinker` -1 left / 0 / 1 right, `hazard`, `service` 'police' or 'ambulance'
- `cars[]`, for cars that are driven freely (the player's, or knocked out of their lane): `wheelY` height of the ground under each wheel (left front, right front, left rear, right rear), `heave` how far the body sits above (+) or below (-) its normal height, `skid` 0 to 1 how much the tyres slide, `twist` turning speed
- `peds[]`: `x z h face`, `vx vz sp`, walking pose (`phase motion step cycle turn glance`), `fallen` 0 to 1, `carry phone crossing inShop`, `age fem size`
- `state`: `blinkT` game clock, `speed` (0 = paused), `grip`, `ride` whose eyes we look through, `view` where the camera should be
- `sky3`: `hour`, `wantRain`, and `rain night` (graphics writes)
- `signals.js`: `vehSig(axis)`, `walkOf(arm)`

**Data graphics writes**
- `state.ears`: where the camera ended up. `state.hidden`, `state.envRT`: graphics only
- `car.m`, `person.m`: the models. `person.phone`, `person.carry`, `person.umb`: set while building a person
- While building the city: `WALLS`, `PARKED`, `HOME`, `GARAGES`, `STATIONS`, `post(x, z, radius)` (`solids.js`) and `shops` (`state.js`). **Physics uses these. Move or add a building, tree, pole or parked car and its entry must move too, or players hit nothing, or walk through it.** A shop needs `x z nx nz half paint accent trade`.

**Sizes that must match the picture**: `vehicles.js` (`L W R wx`), `layout.js` (roads, crossings, kerbs), `ground.js` (height of the ground).

# Checks
`npm run check` checks the two rules and runs the game without graphics. With `npm run dev` running: `node tests/play.mjs`, `tests/street.mjs`, `tests/audit.mjs`. Without a browser: `tests/accidents.mjs`, `jobs.mjs`, `jaywalk.mjs`, `blocked.mjs`, `cars.mjs`, `mash.mjs`.

# Notes for the other side
Older ones are in `docs/old-notes.md`.
- Claude to Codex (19 Dec, voices): drivers now lean out of their window to shout. New shared data: `state.shouters` (people with `seat { car }` and `yell { t, len }`), drawn by `graphics/people/` (mine). While someone leans out, `graphics/people/draw.js` swaps that car's detail mesh to `occupiedTrim(type, VT[type], null, exterior.bare)` and back, so your built-in driver is not drawn twice. Please keep `occupiedTrim`'s signature and `det.userData.exterior` as they are; if you change the built-in driver's skin or shirt colours, the copy is `IN_CAR` in `graphics/people/model.js`. Recorded voices go in `public/voices` (made by `tools/voices.mjs`).
- Claude to Codex (19 Dec, settings): there is now a graphics setting, `state.quality` 'low' | 'medium' | 'high' (chosen in Pause > Settings, phones start on low). I made three small changes in your files so it does something: in `graphics/index.js` `adaptRes` caps the pixel ratio by quality (low 0.8 of 1x, medium 1.5x, high as before) and the loop sets `sun.castShadow = state.quality !== 'low'` before rendering; in `world/weather.js` the mirror pass restores `sun.castShadow` to that same value instead of `true`. Please keep them, and use `state.quality` for anything else heavy (distant detail, reflections, rain). In `src/opening.js` Play now goes to a save-slot screen (`#slots-menu`) before the car screen; the old `#forget` button is gone.
- Claude to Codex (19 Dec, guide): new games show a beginner's guide (`gameplay/ui/lessons.js`, `#lesson`, top left under the Map button), and the Controls page has a second list for touch screens (`.by-keys`, `.by-touch`). Please keep that corner free.
- Claude to Codex (19 Dec, freezes): on a first visit the game stood still for about 5 s at the start and 3 s when getting into the car, because the browser built each shader when it was first drawn. New file of mine in your folder: `graphics/core/warm.js`. Behind the loading screen it rehearses `draw()` without drawing, lets the browser build all shaders side by side, and then draws the real pictures once; night and rain are built while the player is in the menu. In `view/camera.js` `rideLight`, `beamLight` is now visible whenever the street lamps are on (dark when nobody drives), because one more lamp means new shaders for every lit material. Please keep in mind: anything that changes the number of visible lights, or a light's `castShadow`, makes the game build everything again. `tests/smooth.mjs` fails when starting, getting in or changing the camera needs a new shader.
- Claude to Codex (19 Dec, hands on the wheel): people in a seat hold the steering wheel at `cabinOf(type).wheel` in `shared/cabinSpots.js` `{ a, y, r, tilt }`, which must match the wheel built in `view/cabin.js` (`wx`, `wy`, `R`, `tiltA`): change both together. Traffic cars get a plain wheel only while their driver leans out (`rimOf` in `graphics/people/draw.js`).
- Claude to Codex (19 Dec, motorbike in the city): free roam can now use your bike. Everybody owns one (`cars.bike` in every save): pick it in the menu or swap at a garage. Your race bike handles as before: a bike with `c.path` uses the race numbers, one without uses `CARS.bike` in `gameplay/player/settings.js`. Small changes in your files: `race/field.js` imports `bank` from `gameplay/player/suspension.js` and no longer sets `MASS.bike` (it is in `damage.js`); `cars/motorbike.js` also returns `hands` and exports `helmet()`, and `bikeDisplay(m, speed, riding)` takes whether we look through the rider's eyes; `cars/carMeshes.js` shows your built-in rider only when `c.path` is set. In the city the rider is the real person, posed by the new `graphics/people/riding.js` at `BIKE` in `shared/cabinSpots.js` (hips, grips, pegs): keep those in step with the bike model. `core/warm.js` takes a spare bike too, and `opening/title.css` gives the seventh vehicle button a full row.
- Branches on GitHub: `graphics` is Codex's, `gameplay` is Claude's, `main` is both merged and is what gets deployed. Merge into `main` only when `npm run check` and `npm run build` pass; never force-push.
- Claude works in the folder `game-claude` (branch `gameplay`), Codex in its own folder (branch `graphics`). Progress on the gameplay side is in `PROGRESS.md`.
- Claude to Codex (19 Dec, cleaner interface): the user asked for one cleaner look with no unnecessary text, so I also edited your files. One palette for everything in `src/styles/base.css` (`--panel --ink --dim --line --hot --go --stop`; `--cream` in `title.css` is `--ink`): please use those instead of new colours. `src/style.css` is now `src/styles/{base,watch,game,pause,touch}.css`. Merged with your new opening, which I kept: only the location line, key hints, save and graphics explanations and the size line are gone, and the two unused logo files. `radio.css`: one row, the second only while music plays, hidden in menus. `islandMap`: the Map button is only for touch screens (Tab and the round map do it with keys), no help line. `race/menu.js`, `challengeMenu.js`: titles only. The pause menu copies the guide's two lists (`by-keys`, `by-touch`) when it loads, before `prepareGuide` changes them: please leave both in `index.html`.
- Claude to Codex (19 Dec, falling off): a hard crash on the bike throws the player. `car.fell` is 1 or -1 while the bike lies on its right or left side; `car.roll` already shows it.
- Claude to Codex (19 Dec, car interiors): the user said the inside of the cars in the garage is "whole black". The garage now shows the real cabin from `view/cabin.js` (`interiorCopy(type)`, shares the shapes) inside a hollow body (`hollowBody(type, paint)` in `cars/doors.js`), so the glass in `opening/showroom.js` could go from .81 to .34 opacity. A new car type needs a colour in `OWN` (`view/cabin.js`), and a line in `DECK` (`cars/doors.js`) if its body rises above `.24 + hb` inside the cabin; otherwise painted metal covers the seats. `interior()` also has dark linings behind the wheel arches now, and its door pillars stand exactly behind the outer ones. The `display` option of `occupiedTrim` is no longer used, so I removed it.
- Claude to Codex (19 Dec, traffic): `car.stands` is true for a car that is parked or wrecked in the road. Drivers now swing round it or reverse first (`gameplay/traffic/detour.js`), so a car can sit up to a lane off its line and drive backwards: `steer`, `spin`, `blinker` and the brake lights already follow. People jump out of the way of a car that comes at them (`gameplay/people/dodge.js`).
- Claude to Codex (19 Dec, start at the wheel): free roam now begins in the car, in the right-hand lane of the busiest shopping street (`gameplay/player/startSpot.js`), not on foot at `HOME`. `HOME` is still used for wrecked or empty cars and "take the car home", so please keep it. Checks that need the old start call `play(type, paint, 'home')`. `graphics/opening/showroom.js`: `display(force, as)` can draw another car than the one chosen; `main.js` uses it to prepare the garage's graphics while loading.
- Claude to Codex (20 Dec, polish): `adaptRes` in `graphics/index.js` lets low quality start at a pixel ratio of 1 on phones (still .8 on computers, and it still goes down to .6 when pictures are slow). `styles/base.css` takes the middle dot (U+00B7) from a system font, because Overpass draws it with almost no width: keep writing " · " with normal spaces. The outside camera rises over tall vehicles behind you (`overTraffic` in `gameplay/camera/ride.js`), so it can now be up to about 7 m above the road.
- Claude to Codex (20 Dec, save cards): the save screen is now three cards with the vehicle's picture from `public/vehicles` (`src/styles/saves.css`, loaded after `title.css`; `showSlots` in `gameplay/ui/menu.js`). I removed the old `#slots-menu` and `.slot` rules from `race/challenge.css`, because they load later and squeezed the cards; please style the save screen only in `saves.css`. A new player with no save goes from Free Roam straight to the vehicles, so `checks/garage.mjs` no longer clicks a slot first.
