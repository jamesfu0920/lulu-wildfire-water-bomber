"use strict";
/* Scooping, the dropped arc and the splash. Water leaves with the
   aeroplane's speed, falls under gravity and drifts with the wind,
   so altitude, speed and wind all move the impact point. */
WB.Water = (function () {
  const drops = [];    // falling water particles, world space
  const splashes = []; // expanding rings where water landed
  const spray = [];    // scoop spray behind the hull, screen-space life
  const rand = WB.rng(777);

  function reset() { drops.length = 0; splashes.length = 0; spray.length = 0; }

  /* Release a stream while the tank drains. Called each frame dropping. */
  function release(a, dt, env) {
    const f = WB.Aircraft.forward(a);
    const ms = a.speedKt * 0.514;
    const n = Math.round(240 * dt);
    for (let i = 0; i < n; i++) {
      drops.push({
        x: a.x - f.x * 14 + (rand() - 0.5) * 16,
        z: a.z - f.z * 14 + (rand() - 0.5) * 16,
        y: a.altFt * 0.3048,
        vx: f.x * ms * (0.92 + rand() * 0.1),
        vz: f.z * ms * (0.92 + rand() * 0.1),
        vy: -4 - rand() * 5,
        r: 2.2 + rand() * 3.4
      });
    }
    if (drops.length > 2600) drops.splice(0, drops.length - 2600);
  }

  function addSpray(dt, intensity) {
    const n = Math.round(160 * dt * intensity);
    for (let i = 0; i < n; i++) {
      spray.push({
        side: rand() < 0.5 ? -1 : 1,
        t: 0, life: 0.5 + rand() * 0.6,
        spread: rand(), rise: rand()
      });
    }
    if (spray.length > 700) spray.splice(0, spray.length - 700);
  }

  /* Advance particles. onLand(x, z) fires once per landed particle. */
  function update(dt, env, onLand) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      p.vy -= 9.8 * dt * 1.35;                // slightly gamey gravity, readable arc
      p.vx += (env.windX - p.vx * 0.06) * dt; // wind takes hold as it falls
      p.vz += (env.windZ - p.vz * 0.06) * dt;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      if (p.y <= 0) {
        drops.splice(i, 1);
        if (onLand) onLand(p.x, p.z);
        if (rand() < 0.10) splashes.push({ x: p.x, z: p.z, t: 0, r: 26 + rand() * 46 });
      }
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      splashes[i].t += dt;
      if (splashes[i].t > 1.5) splashes.splice(i, 1);
    }
    for (let i = spray.length - 1; i >= 0; i--) {
      spray[i].t += dt;
      if (spray[i].t > spray[i].life) spray.splice(i, 1);
    }
  }

  return {
    drops: drops, splashes: splashes, spray: spray,
    reset: reset, release: release, addSpray: addSpray, update: update
  };
})();
