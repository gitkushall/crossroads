# Gameplay progress (Claude's side)

Codex's work (graphics, buildings, weather, vehicle models, map and GPS) is not listed here.

## Phase 1: driving, walking, crashes, speed

### What the audit found
| Fault | State |
|---|---|
| Cars turned in jerks on 90, 120 and 144 Hz screens (the position was smoothed, the turning was not) | Fixed |
| Braking and turning together used about 40% more grip than the tyres have | Fixed |
| Pedals went from nothing to full in 1/60 s | Fixed |
| The body leaned from a formula: no springs, no reaction to a kerb under one side | Fixed |
| A spinning car's corners had no speed of their own, so side blows felt wrong; a flat hit could spin the car | Fixed |
| A walker reached running speed at once and ran backwards as fast as forwards | Fixed |
| The outside camera jumped when a wall came and went; the first-person view jumped at kerbs | Fixed |
| Every wall in the city was checked for every part of every loose car | Fixed |
| One error while drawing a picture froze the whole game for good | Fixed |

### Done
- [x] Tyres with a grip limit shared by braking, power and cornering; weight moves between the axles
- [x] Front-, rear- and four-wheel drive; stability control; handbrake slides; help with catching a slide
- [x] Steering that is quick in a car park and calm at speed
- [x] Springs: dive, squat, lean, kerbs felt wheel by wheel
- [x] Crashes between solid bodies with weight, spin, bounce and scraping
- [x] Walking with weight; even motion on every screen; smoother cameras
- [x] Tyre squeal
- [x] `tests/physics.mjs`

### Left for later
- [ ] Wheels drawn at their own height on kerbs, and body heave (needs Codex: see AGENTS.md)
- [ ] Skid marks and tyre smoke (needs Codex: `car.skid` is ready)
- [ ] Frame rate measured on the user's own screen, plugged in

## Phones (done 18 Dec)
- [x] Touch controls: a stick that appears under the left thumb, buttons on the right, drag anywhere to look
- [x] Tap the hint ("E Get in") to use it; buttons change between walking and driving
- [x] Full screen and sideways on Android; Home Screen icon and full screen on iPhone; "turn your phone sideways"
- [x] Fewer cars and people on phones
- [x] `tests/phone.mjs`
- [x] Tried on a real phone: it lags (graphics too heavy). Phones are on hold; touch controls stay in
- [ ] Lighter graphics on phones, if needed (Codex)
- [ ] The Controls page on the title screen still lists keys

## Things to do in the city (done 18 Dec)
- [x] Faster running (5.2 m/s, was 3.7)
- [x] J opens a job board with seven kinds of work
- [x] On foot: Delivery, Errands (buy a shopping list in real shops), Tourist guide (they follow your footsteps), Photo tour
- [x] At the wheel: Passengers, Courier run (three stops), Time trial (five checkpoints, medals)
- [x] Jobs done and medals are saved; `tests/work.mjs`
- [ ] Ideas for later: night shifts that pay more, a ranking of best time-trial times, jobs that unlock with experience

## Fuel (done 18 Dec)
- [x] Five gas stations around the island, $3 a gallon at all of them
- [x] Cars burn fuel as they drive, more with the pedal down; tanks of 8 to 14 gallons last about 7 to 10 km
- [x] Fuel gauge beside the speed; a warning and a marker to the nearest station below 20%
- [x] Stop at a pump, E: fill the tank, all you can afford, or $10 / $20 of fuel
- [x] Empty tank: no power; T calls roadside help (2 gallons, $20 or what you have)
- [x] Each car keeps its own tank in the save; `tests/fuel.mjs`
- [ ] Pump icons on the big island map (Codex)

## Voices (19 Dec)
- [x] Recorded voices played from where the speaker is (3D sound: ahead or behind, left or right, near or far), following a moving car
- [x] Muffled inside a car, clear once a driver leans out; muffled when you are inside your own car
- [x] Drivers lean out of the window to shout: head and shoulders out, turned to you, fist shaking; then sit back
- [x] Every line has a feeling (furious, startled, in pain, calm...), and each person keeps the same voice (men, women, older people; children lighter)
- [x] `tools/voices.mjs` records all 47 lines in 6 voices with ElevenLabs; `tests/voices.mjs`
- [ ] Record the voices (needs the user's ElevenLabs key); until then the browser's own voice is used
- [ ] Walkers could also turn and point when they shout

## Saves and settings (19 Dec)
- [x] Three save slots: Continue, New game, Delete (asks first); money, car, jobs, time played and when it was saved on each
- [x] Back up all saves to a file, and load them back (keeps them safe when the browser is cleared, moves them to another computer)
- [x] The old single save becomes slot 1
- [x] Pause > Settings: sound, volume, look speed, invert up/down, graphics Low / Medium / High; remembered
- [x] Graphics: Low has no shadows, a softer picture and fewer cars and people; Medium caps sharpness; phones start on Low
- [x] Pause > Restart: start this save over (asks first), or switch to another save
- [x] `tests/slots.mjs`, `tests/menus.mjs`
- [ ] Saves in the cloud, with an account (later)

## Beginner's guide (19 Dec)
- [x] New games teach walking, getting in, driving, fuel and a first job, one step at a time; saved with the slot; can be skipped from the pause menu
- [x] Controls page: the missing keys (T, H, Q, R), and a list of its own for touch screens
- [x] Phones: tapping the hint for roadside help or a tow truck now calls it (it made you get out of the car)
- [x] `tests/lessons.mjs`
- [ ] Try it in Safari and Firefox, and on a weaker computer

## Freezes when starting, getting in and at night (19 Dec)
- [x] Shaders are built behind the loading screen, side by side (`graphics/core/warm.js`); night and rain in the background
- [x] `tests/smooth.mjs`
- [x] Drivers hold the steering wheel: shouting drivers no longer let their arms hang behind the seat, hands stay on the rim in turns
- [ ] Safari draws slower than Chrome in general (about 20-30 ms a picture): find out what costs most

## Motorbike in free roam (19 Dec)
- [x] Everybody owns one: choose it in the menu or swap at any garage; older saves get it too
- [x] Getting on and off, leaning into bends, a foot down at stops, helmet, rider's view; `tests/bike.mjs`
- [x] A hard crash throws you off; the bike lies on its side until you get back on
- [ ] Ideas: a passenger on the back, bikes in traffic

## Cleaner interface (19 Dec)
- [x] One palette for menus and game; styles split by screen in `src/styles/`
- [x] Cut: key hints on the dash, map button with keys, subtitles, explanations, signal timers and counters
- [x] Speed, fuel and money by the map; a condition bar only when damaged
- [x] Pause menu: Controls page, time of day and rain in Settings, Main menu goes to the title

## Lock-ups found and fixed (19 Dec, `tests/stuck.mjs`)
- [x] A left-turner that rolled past the line at amber waited in the main junction for good, and the whole centre queued behind it
- [x] Hit at a side junction, the ambulance left you standing in the other road

## Next phases (not started)
- [ ] Phase 2: traffic and people: driving behaviour, daily routines, talking to people and using objects
- [ ] Phase 3: player and people: animations, faces, clothes, character customization
- [ ] Phase 4: money: jobs, missions, progression, bank, shops, fuel, car parts, property
- [ ] Phase 5: police, traffic laws, ambulances, buses and other public transport
- [ ] Phase 6: menus, settings, save slots, phone and controller support

## Polish: traffic, people, steering, saves, interiors (19 Dec)
- [x] Drivers go round a car that stands in their lane, reversing first if they are too close; nobody waits behind it for ever
- [x] Left turns and amber lights: emergency stops fell from 5-7 to 0-2 in five minutes
- [x] People jump aside when a car comes at them
- [x] Calmer steering at speed; quick hands still work with the handbrake
- [x] Touch: the stick and the buttons let go when a finger slips off the screen; gentler steering; the city waits while the phone is upright
- [x] Saves: a spare copy of every slot, used if the first one is damaged; also saved when the page is hidden
- [x] Real interiors in the garage: seats, dashboard, wheel, floor and door panels instead of a black lid
- [x] `tests/detour.mjs`

## Car jobs with a twist, and a start at the wheel (19 Dec)
- [x] New jobs: a rush fare (beat the clock, half pay when late) and fragile cargo (bumps, kerbs and hard braking break it; in pieces means no pay)
- [x] Courier run: a clock on every parcel, double pay when all three are on time
- [x] The job board lists the five car jobs first, then the four on foot; keys 1 to 9
- [x] Clocks follow the roads, with extra time when the route goes through the lights in the middle (ordinary traffic needs about 57 s for 200 m there)
- [x] A game begins at the wheel on the busiest shopping street, in the right-hand lane with clear space around; a wrecked or empty car waits at home as before
- [x] The beginner's guide starts with driving and ends with walking
- [x] Two cars could wait for each other for ever behind a parked car: fixed
- [x] The garage menu prepares its graphics while loading
- [x] `tests/begin.mjs`; `tests/work.mjs` covers the new jobs
- [x] On the bike, the board starts with the jobs a bike can do; the ones that need a car come last and say so
- [x] The first crash on the bike no longer builds its graphics while riding

## Polish: a walk through every screen (20 Dec)
- [x] The outside camera looks down over a bus, truck or van that stops behind you; it used to end up inside it
- [x] J closes the job board as well as opening it
- [x] Watch city always opens over the crossroads, not above the roof where the last game ended
- [x] The mechanic's list: key 0 gets you out of the car, and the Close hint stays in view
- [x] "Buy · $45" has its space back (the font draws the middle dot with almost no width)
- [x] Low graphics on a phone is sharper (1 pixel instead of .8 per point); it still drops by itself when the phone is slow
- [x] Tab icon, and an empty list of voices, so the browser no longer reports missing files
- [x] `tests/camera.mjs`; `tests/menus.mjs` covers the board, the mechanic and Watch city
- [x] The save screen is three cards: the vehicle's picture, money, jobs, time played and when you last played; an empty slot is "+ New game"; the last one played is marked. Back up and Restore are small links
- [x] A new player (no save yet) goes from Free Roam straight to the vehicles; the save cards appear once there is a save
