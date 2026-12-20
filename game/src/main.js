"use strict";
/* Wildfire Water Bomber — game loop and screens.
   Take off, skim the lake to scoop, drop on the white rings until
   every fire is out, then land on the runway to finish. */
(function () {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  WB.Input.attachMouse(canvas);

  const g = {
    state: "title", frozen: false, selected: 0, missionIndex: 0,
    mission: WB.Missions[0], plane: null, fires: [],
    time: 0, score: 0, housesSaved: 0, housesTotal: 0, housesLost: 0,
    drops: 0, dropsHit: 0, allOut: false, muted: false,
    message: "", messageT: 0, windKt: 6, windFrom: 270,
    windX: 0, windZ: 0, objective: { label: "", bearing: 0, dist: 0 },
    houseClock: 0, treeCooldown: 0, heatWarnT: 0, endReason: ""
  };

  function say(text, seconds) {
    g.message = text;
    g.messageT = seconds || 3.2;
  }

  function updateWind() {
    const m = g.mission;
    g.windKt = m.windKt + (m.gust ? Math.sin(g.time * 0.45) * m.gust : 0);
    g.windFrom = m.windFrom + (m.gust ? Math.sin(g.time * 0.21) * 22 : 0);
    const toward = WB.rad(WB.wrapHeading(g.windFrom + 180));
    g.windX = Math.sin(toward) * g.windKt * 0.514;
    g.windZ = Math.cos(toward) * g.windKt * 0.514;
  }

  g.computeObjective = function () {
    const a = g.plane;
    let tx, tz, label;
    if (g.allOut) {
      tx = WB.RUNWAY.x; tz = WB.RUNWAY.z; label = "LAND: RUNWAY";
    } else if (a.tank < 35 && !a.dropping) {
      tx = WB.LAKE.x; tz = WB.LAKE.z; label = "SCOOP AT LAKE";
    } else {
      let best = null, bestD = Infinity;
      for (const f of g.fires) {
        if (f.out) continue;
        const d = WB.dist2(a.x, a.z, f.x, f.z);
        if (d < bestD) { bestD = d; best = f; }
      }
      if (!best) { tx = WB.RUNWAY.x; tz = WB.RUNWAY.z; label = "LAND: RUNWAY"; }
      else { tx = best.x; tz = best.z; label = "DROP ON FIRE"; }
    }
    const dx = tx - a.x, dz = tz - a.z;
    g.objective = {
      label: label,
      bearing: WB.wrapHeading(WB.deg(Math.atan2(dx, dz))),
      dist: Math.sqrt(dx * dx + dz * dz)
    };
  };

  function startMission(index) {
    g.missionIndex = index;
    g.selected = index;
    g.mission = WB.Missions[index];
    WB.World.resetHouses();
    WB.Water.reset();
    g.fires = WB.World.makeFires(g.mission.fires);
    g.plane = WB.Aircraft.fresh(g.mission);
    g.time = 0; g.score = 0;
    g.housesSaved = 0; g.housesLost = 0;
    g.housesTotal = g.fires.reduce(function (s, f) { return s + f.houses; }, 0);
    g.drops = 0; g.dropsHit = 0; g.allOut = false;
    g.houseClock = 0; g.treeCooldown = 0; g.heatWarnT = 0;
    g.endReason = "";
    updateWind();
    g.computeObjective();
    say("THROTTLE UP WITH E — ROTATE AT 75 KT", 4.5);
  }

  function titlePose() {
    startMission(g.selected);
    const a = g.plane;
    a.x = -420; a.z = -1520; a.heading = 24; a.altFt = 880;
    a.speedKt = 132; a.throttle = 0.72; a.tank = 64; a.bank = -8;
    a.onGround = false; a.propAngle = 0.9;
    g.time = 40;
    g.computeObjective();
    g.state = "title";
  }

  function finishMission() {
    const timeBonus = Math.max(0, 900 - Math.floor(g.time) * 2);
    g.score += timeBonus + Math.round(g.plane.hull) * 4;
    g.state = "complete";
    WB.Audio.chime();
  }

  function gameOver(reason) {
    g.endReason = reason;
    g.state = "gameover";
    WB.Audio.thud();
  }

  function onWaterLand(x, z) {
    for (const f of g.fires) {
      if (f.out) continue;
      const d = Math.sqrt(WB.dist2(x, z, f.x, f.z));
      if (d < f.radius) {
        if (g.currentDrop && !g.currentDrop.hit) {
          g.currentDrop.hit = true;
          g.dropsHit++;
        }
        f.health -= 0.88 * (1 - d / f.radius * 0.45);
        g.score += 2;
        if (f.health <= 0) {
          f.health = 0; f.out = true;
          g.housesSaved += f.houses;
          g.score += 500 + f.houses * 60;
          WB.Audio.chime();
          if (g.fires.every(function (o) { return o.out; })) {
            g.allOut = true;
            say("ALL FIRES OUT — LAND ON THE RUNWAY", 5);
          } else {
            say("FIRE OUT!  +" + f.houses + " HOUSES SAVED", 3.6);
          }
          g.computeObjective();
        }
      } else if (d < f.radius * 1.3) {
        f.health -= 0.12;
      }
    }
  }

  function update(dt, synthetic) {
    const a = g.plane;
    g.time += dt;
    if (g.messageT > 0) g.messageT -= dt;
    if (g.treeCooldown > 0) g.treeCooldown -= dt;
    updateWind();

    const input = synthetic || {
      bank: WB.Input.bankAxis(),
      pitch: WB.Input.pitchAxis(),
      throttle: WB.Input.throttleAxis(),
      mouseSteer: WB.Input.mouse.down,
      mouseX: WB.Input.mouse.x,
      mouseY: WB.Input.mouse.y
    };
    const events = WB.Aircraft.update(a, dt, input, g);

    for (const ev of events) {
      if (ev === "takeoff") {
        say(g.allOut ? "AIRBORNE" : "AIRBORNE — SKIM THE LAKE LOW TO SCOOP", 3.4);
      } else if (ev === "stall") {
        say("STALL — NOSE DOWN, ADD POWER", 2.4);
        WB.Audio.warn();
      } else if (ev === "hard") {
        say("HARD LANDING — HULL DAMAGED", 3);
        WB.Audio.thud();
      } else if (ev === "crash") {
        gameOver("The bomber came down too hard.");
        return;
      } else if (ev === "touchdown") {
        const onRunway = WB.World.nearRunway(a.x, a.z, 6);
        const aligned = Math.abs(WB.headingDelta(a.heading, 0)) < 28 ||
                        Math.abs(WB.headingDelta(a.heading, 180)) < 28;
        if (WB.World.inLake(a.x, a.z, 0) && a.speedKt > 55) {
          a.hull -= 16;
          a.onGround = false;
          a.altFt = 26;
          a.vsFpm = 420;
          say("HULL SLAM ON THE WATER!", 3);
          WB.Audio.thud();
        } else if (onRunway && aligned && g.allOut && a.speedKt < 138) {
          finishMission();
          return;
        } else if (onRunway && aligned) {
          say(g.allOut ? "TOO FAST — GO AROUND AND SLOW DOWN"
                       : "FIRES STILL BURNING — BACK INTO THE AIR", 3.4);
        } else if (a.speedKt > 70) {
          a.hull -= 10;
          say("ROUGH GROUND — GET HER BACK UP", 3);
          WB.Audio.thud();
        }
      }
    }

    /* Scooping: low and steady over the lake fills the tank. */
    a.scooping = !a.onGround && WB.World.inLake(a.x, a.z, -40) &&
      a.altFt >= 6 && a.altFt <= 88 && a.speedKt >= 72 && a.speedKt <= 158 &&
      a.tank < 100;
    if (a.scooping) {
      a.tank = Math.min(100, a.tank + 24 * dt);
      WB.Water.addSpray(dt, 1);
      if (a.tank >= 100) say("TANK FULL — CLIMB AND LINE UP THE RING", 3.2);
      g.computeObjective();
    }
    if (!a.onGround && WB.World.inLake(a.x, a.z, 0) && a.altFt < 16 &&
        a.vsFpm < -520) {
      a.hull -= 22 * dt;
      say("TOO LOW, TOO FAST DOWN — EASE HER ON", 1.6);
    }

    /* Dropping: the tank drains as a stream with real ballistics. */
    if (a.dropping) {
      WB.Water.release(a, dt, g);
      a.tank = Math.max(0, a.tank - 52 * dt);
      /* Keep currentDrop alive after the tank empties: the last of
         the water is still falling and must count for accuracy. */
      if (a.tank <= 0) { a.dropping = 0; g.computeObjective(); }
    }
    WB.Water.update(dt, g, onWaterLand);

    /* Fires breathe back a little; town-edge fires eat houses. */
    let nearFire = false;
    for (const f of g.fires) {
      if (f.out) continue;
      f.health = Math.min(100, f.health + 0.22 * dt);
      const d = Math.sqrt(WB.dist2(a.x, a.z, f.x, f.z));
      if (d < f.radius * 1.15) {
        nearFire = true;
        if (!a.onGround && a.altFt < 520) {
          a.hull -= 2.0 * dt;
          if (g.time > g.heatWarnT) {
            say("HEAT OVER THE FIRE — HULL SUFFERING", 2);
            g.heatWarnT = g.time + 4;
          }
        }
      }
    }
    if (g.mission.houseTimer && !g.allOut) {
      g.houseClock += dt;
      if (g.houseClock >= g.mission.houseTimer) {
        g.houseClock = 0;
        const burning = g.fires.filter(function (f) { return !f.out; });
        if (burning.length) {
          const f = burning[Math.floor(Math.random() * burning.length)];
          const house = WB.World.threaten(f);
          if (house) {
            house.lost = true;
            g.housesLost++;
            g.housesTotal = Math.max(g.housesSaved, g.housesTotal - 1);
            g.score = Math.max(0, g.score - 150);
            say("A HOUSE BURNED — HURRY", 3.4);
            WB.Audio.warn();
          }
        }
      }
    }

    /* Tree strikes at canopy height away from lake and runway. */
    if (!a.onGround && a.altFt < 78 && g.treeCooldown <= 0 &&
        !WB.World.inLake(a.x, a.z, 30) && !WB.World.nearRunway(a.x, a.z, 40)) {
      for (const t of WB.World.trees) {
        if (WB.dist2(a.x, a.z, t.x, t.z) < 20 * 20) {
          a.hull -= 18;
          a.altFt = 92;
          a.vsFpm = 520;
          g.treeCooldown = 2.5;
          say("TREE STRIKE — HULL DAMAGED", 3);
          WB.Audio.thud();
          break;
        }
      }
    }

    if (a.hull <= 0) { gameOver("The hull gave out."); return; }
    if (a.fuel <= 0 && a.onGround && a.speedKt < 8 && !g.allOut) {
      gameOver("Out of fuel with fires still burning.");
      return;
    }
    if (a.fuel <= 0 && !a.onGround && a.speedKt < 58 && a.altFt < 60) {
      gameOver("Out of fuel, down in the valley.");
      return;
    }

    g.computeObjective();
    WB.Audio.setEngine(a.throttle, a.speedKt, a.scooping, !!a.dropping, nearFire);
  }

  function dropWater() {
    const a = g.plane;
    if (g.state !== "playing" || a.onGround || a.dropping) return;
    if (a.tank < 6) { say("TANK EMPTY — SCOOP AT THE LAKE FIRST", 2.6); return; }
    a.dropping = 1;
    g.drops++;
    g.currentDrop = { hit: false };
    say("WATER AWAY!", 1.6);
  }

  function handleKeys() {
    const keys = WB.Input.takePressed();
    for (const k of keys) {
      WB.Audio.start();
      if (k === "m") { g.muted = WB.Audio.toggleMute(); continue; }
      if (g.state === "title") {
        if (k === "1" || k === "2" || k === "3") {
          g.selected = Number(k) - 1;
          titlePose();
        } else if (k === "enter" || k === " ") {
          startMission(g.selected);
          g.state = "playing";
        }
      } else if (g.state === "playing") {
        if (k === " ") dropWater();
        else if (k === "p") g.state = "paused";
        else if (k === "r") { startMission(g.missionIndex); g.state = "playing"; }
        else if (k === "escape") titlePose();
      } else if (g.state === "paused") {
        if (k === "p" || k === "enter") g.state = "playing";
        else if (k === "r") { startMission(g.missionIndex); g.state = "playing"; }
        else if (k === "escape") titlePose();
      } else if (g.state === "complete" || g.state === "gameover") {
        if (k === "enter") {
          const next = g.state === "complete" && g.missionIndex < 2
            ? g.missionIndex + 1 : g.missionIndex;
          startMission(next);
          g.state = "playing";
        } else if (k === "r") { startMission(g.missionIndex); g.state = "playing"; }
        else if (k === "escape") titlePose();
      }
    }
  }

  canvas.addEventListener("click", function () {
    WB.Audio.start();
    const m = WB.Input.mouse;
    if (g.state === "title") {
      for (let i = 0; i < 3; i++) {
        const x = 118 + i * 356;
        if (m.x >= x && m.x <= x + 332 && m.y >= 452 && m.y <= 580) {
          if (g.selected === i) { startMission(i); g.state = "playing"; }
          else { g.selected = i; titlePose(); }
          return;
        }
      }
    }
  });

  function render() {
    if (g.state === "title") {
      WB.Render.title(ctx, g, g.selected);
    } else if (g.state === "complete") {
      const last = g.missionIndex === 2;
      WB.Render.endScreen(ctx, g, last ? "TOWN SAVED" : "MISSION COMPLETE",
        last ? "Every fire out, and the bomber is home. The valley sleeps safe."
             : "Every fire out and a clean landing. Fine flying, pilot.");
      WB.HUD.draw(ctx, g);
    } else if (g.state === "gameover") {
      WB.Render.endScreen(ctx, g, "MISSION LOST", g.endReason + " Press R to fly it again.");
      WB.HUD.draw(ctx, g);
    } else {
      WB.Render.scene(ctx, g);
      WB.HUD.draw(ctx, g);
      if (g.state === "paused") {
        ctx.fillStyle = "rgba(4,26,42,0.5)";
        ctx.fillRect(0, 0, WB.W, WB.H);
        WB.HUD.label(ctx, "PAUSED", WB.W / 2, 300, 64, "#ffffff", "center", 900);
        WB.HUD.label(ctx, "P resume · R restart · ESC title · M mute",
                     WB.W / 2, 362, 22, "#dff2ff", "center", 700);
        WB.HUD.label(ctx, "Arrows/WASD pitch & bank · E/Q throttle · SPACE drop · skim the lake to scoop",
                     WB.W / 2, 404, 19, "rgba(255,255,255,0.85)", "center", 700);
      }
    }
  }

  titlePose();

  const params = new URLSearchParams(window.location.search);
  if (params.has("shot")) {
    WB.Shots.apply(g, Number(params.get("shot")), startMission);
  }

  /* Small test hook: lets a headless check fly the simulation. */
  window.__WB = {
    game: g,
    start: function (i) { startMission(i || 0); g.state = "playing"; },
    step: function (seconds, input) {
      const dt = 1 / 60;
      for (let t = 0; t < seconds; t += dt) {
        if (g.state !== "playing") break;
        update(dt, input || { bank: 0, pitch: 0, throttle: 0 });
      }
      render();
      return { state: g.state, altFt: g.plane.altFt, speedKt: g.plane.speedKt,
               tank: g.plane.tank, firesOut: g.fires.filter(function (f) { return f.out; }).length };
    },
    drop: dropWater,
    render: render
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys();
    if (g.state === "playing" && !g.frozen) update(dt);
    else if (g.state === "title") {
      g.time += dt;
      g.plane.propAngle += dt * 30;
      updateWind();
    }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
