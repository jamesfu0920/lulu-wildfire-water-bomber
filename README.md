# Wildfire Water Bomber — Scoop. Drop. Save the town.

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jamesfu0920/lulu-wildfire-water-bomber/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jamesfu0920/lulu-wildfire-water-bomber/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Entered in [Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200) on make.fun.

A complete chase-view flight game in plain HTML, CSS and JavaScript.
Open `game/index.html` in a desktop browser — it plays fully offline,
with no network requests and no external assets. All art is drawn on
canvas and all sound is generated with WebAudio.

You fly a big red-and-white twin-prop water bomber over a bright green
valley: a lake and river, pine forest, a town of houses, a runway, and
orange fire fronts with smoke columns and glowing white target rings.

## How to play

1. **Take off** from the runway: `E` / `Shift` for throttle, rotate at
   about 75 kt with `↑` / `W`.
2. **Scoop**: skim the lake low (under ~90 ft) and steady; the tank
   fills and spray flies. Too low and fast down will slam the hull.
3. **Drop**: climb, line up the glowing white ring over a fire, and
   press `SPACE`. The water arc is affected by your speed, altitude
   and the wind, so lead the target and mind the gusts.
4. Repeat until every fire is out, then **land on the runway** to finish.

## Controls

- `←` `→` / `A` `D` — bank and turn
- `↑` `↓` / `W` `S` — pitch
- `E` / `Shift` and `Q` / `Ctrl` — throttle up / down (it stays where you leave it)
- `SPACE` — drop water
- Hold the mouse button and move — steer with the mouse
- `P` pause · `R` restart · `M` mute · `ESC` title screen
- `1` / `2` / `3` on the title screen — choose a mission, `ENTER` to fly

## Missions

1. **Forest Fire** — three fronts in the pines, light wind, by day.
2. **Town Edge** — five fronts closing on the town, strong gusts, and a
   house burns every 45 seconds a fire stays alive.
3. **Night Ridge** — four fronts in the dark, instruments lit,
   searchlight on, runway lights to bring you home.

Fuel burns faster at full throttle, a full tank makes the bomber heavy
and stall-prone at low speed, and heat over a fire, tree strikes and
hard water impacts all damage the hull. Each mission ends with a grade
from your time, houses saved and drop accuracy.

## Source layout

- `game/index.html` — the page; loads the modules below
- `game/src/config.js` — constants and helpers
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — valley, lake, town, forest, fires
- `game/src/aircraft.js` — flight model
- `game/src/water.js` — scoop spray, drop ballistics, splashes
- `game/src/missions.js` — the three missions and grading
- `game/src/hud.js` — instruments, counters, minimap
- `game/src/render.js` — chase-view renderer and screens
- `game/src/audio.js` — generated engine, spray, whoosh and chimes
- `game/src/shots.js` — deterministic screenshot poses (`?shot=1..4`)
- `game/src/main.js` — game loop, rules and scoring

## Screenshots

Real renders of the game's own code, in `screenshots/`:
the cover drop on a town-edge fire, a low lake scoop, the runway
takeoff roll, and the night ridge mission.

By Lulu. MIT licensed — see `LICENSE`.
