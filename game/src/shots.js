"use strict";
/* Deterministic screenshot poses (?shot=1..4). Each pose is a real
   moment of the game's own simulation state, rendered by the same
   code the player sees: cover drop, lake scoop, runway takeoff,
   night ridge. */
WB.Shots = (function () {
  function seedDropArc(g, fire) {
    const a = g.plane;
    const f = WB.Aircraft.forward(a);
    const rand = WB.rng(1234);
    const distToFire = Math.sqrt(WB.dist2(a.x, a.z, fire.x, fire.z));
    for (let i = 0; i < 340; i++) {
      const t = i / 340;
      const along = 110 + t * Math.max(300, distToFire - 190);
      const x = a.x + f.x * along + (rand() - 0.5) * (20 + t * 130);
      const z = a.z + f.z * along + (rand() - 0.5) * (20 + t * 130);
      const y = Math.max(2, a.altFt * 0.3048 * (1 - t * t * 1.12) + (rand() - 0.5) * 9);
      WB.Water.drops.push({
        x: x, z: z, y: y,
        vx: f.x * 62, vz: f.z * 62, vy: -18 * t,
        r: 2.4 + rand() * 3.6
      });
    }
    for (let i = 0; i < 7; i++) {
      WB.Water.splashes.push({
        x: fire.x + (rand() - 0.5) * 190, z: fire.z + (rand() - 0.5) * 190,
        t: 0.25 + rand() * 0.7, r: 44 + rand() * 60
      });
    }
  }

  function seedSpray() {
    const rand = WB.rng(555);
    for (let i = 0; i < 260; i++) {
      WB.Water.spray.push({
        side: rand() < 0.5 ? -1 : 1,
        t: rand() * 0.85, life: 0.9,
        spread: rand(), rise: rand()
      });
    }
  }

  function apply(g, n, startMission) {
    if (n === 1) {
      startMission(1);
      const a = g.plane;
      /* Approaching the town-edge fire from the east, so the arc is
         short and honest and the town sits beyond the target ring. */
      a.x = 2200; a.z = 20; a.heading = 241; a.altFt = 490;
      a.speedKt = 139; a.throttle = 0.82; a.tank = 41; a.pitch = 1;
      a.bank = 8; a.onGround = false; a.dropping = 1; a.propAngle = 0.7;
      g.fires[0].out = true; g.fires[0].health = 0;
      g.fires[1].health = 58;
      g.fires[2].health = 44;
      g.housesSaved = 5; g.score = 1450; g.time = 168;
      g.message = "DIRECT HIT — FIRE DYING"; g.messageT = 99;
      seedDropArc(g, g.fires[2]);
    } else if (n === 2) {
      startMission(0);
      const a = g.plane;
      a.x = WB.LAKE.x - 180; a.z = WB.LAKE.z - 260; a.heading = 34;
      a.altFt = 44; a.speedKt = 113; a.throttle = 0.9; a.tank = 57;
      a.pitch = 2; a.bank = 5; a.onGround = false; a.scooping = true;
      a.propAngle = 1.9; g.time = 74; g.score = 300;
      g.message = "SCOOPING — TANK FILLING"; g.messageT = 99;
      seedSpray();
    } else if (n === 3) {
      startMission(0);
      const a = g.plane;
      a.x = WB.RUNWAY.x; a.z = -1980; a.heading = 1; a.altFt = 0;
      a.speedKt = 88; a.throttle = 1; a.tank = 0; a.pitch = 6;
      a.bank = 0; a.onGround = true; a.vsFpm = 0; a.propAngle = 2.6;
      g.time = 14; g.message = "ROLLING — ROTATE AT 75 KT"; g.messageT = 99;
    } else if (n === 4) {
      startMission(2);
      const a = g.plane;
      a.x = 430; a.z = 1820; a.heading = 138; a.altFt = 720;
      a.speedKt = 134; a.throttle = 0.78; a.tank = 82; a.pitch = 0;
      a.bank = 9; a.onGround = false; a.propAngle = 1.2;
      g.fires[0].out = true; g.fires[0].health = 0;
      g.fires[2].out = true; g.fires[2].health = 0;
      g.housesSaved = 8; g.score = 1750; g.time = 212;
      g.message = "SEARCHLIGHT ON THE RIDGE FIRE"; g.messageT = 99;
    } else {
      return false;
    }
    g.state = "playing";
    g.frozen = true;
    g.computeObjective();
    return true;
  }

  return { apply: apply };
})();
