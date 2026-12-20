"use strict";
/* The valley: lake, river, pine forest, town, runway and fire fronts.
   Everything is generated from fixed seeds, so the world is identical
   on every load and in every screenshot. */
WB.World = (function () {
  const rand = WB.rng(20261220);
  const trees = [];
  const houses = [];
  const fields = [];

  function inLake(x, z, pad) {
    const dx = (x - WB.LAKE.x) / (WB.LAKE.rx + (pad || 0));
    const dz = (z - WB.LAKE.z) / (WB.LAKE.rz + (pad || 0));
    return dx * dx + dz * dz < 1;
  }
  function nearRunway(x, z, pad) {
    return Math.abs(x - WB.RUNWAY.x) < WB.RUNWAY.wid / 2 + (pad || 0) &&
           Math.abs(z - WB.RUNWAY.z) < WB.RUNWAY.len / 2 + (pad || 0);
  }
  function nearTown(x, z, pad) {
    return WB.dist2(x, z, WB.TOWN.x, WB.TOWN.z) < (620 + (pad || 0)) * (620 + (pad || 0));
  }

  /* Pine forest: dense on the west and north ridges, thinning to meadow. */
  for (let i = 0; i < 2600; i++) {
    const x = (rand() * 2 - 1) * WB.MAP;
    const z = (rand() * 2 - 1) * WB.MAP;
    const forestBias = (x < 200 ? 0.85 : 0.3) + (z > 900 ? 0.25 : 0);
    if (rand() > forestBias) continue;
    if (inLake(x, z, 60) || nearRunway(x, z, 90) || nearTown(x, z, 0)) continue;
    trees.push({ x: x, z: z, h: 26 + rand() * 30, tone: rand() });
  }

  /* Town: streets of houses east of the runway, church tower in the middle. */
  const roofTones = ["#c8553d", "#a84a3a", "#d97b4f", "#8c5a44", "#b5654d"];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 8; col++) {
      if (rand() < 0.14) continue;
      const x = WB.TOWN.x - 420 + col * 118 + (rand() - 0.5) * 26;
      const z = WB.TOWN.z - 360 + row * 118 + (rand() - 0.5) * 26;
      houses.push({
        x: x, z: z, w: 44 + rand() * 22, d: 40 + rand() * 20,
        h: 22 + rand() * 20, roof: roofTones[Math.floor(rand() * roofTones.length)],
        wall: rand() < 0.5 ? "#f3e6cf" : "#e8d9bd", lost: false
      });
    }
  }
  houses.push({ x: WB.TOWN.x, z: WB.TOWN.z + 40, w: 46, d: 46, h: 96,
                roof: "#7a4a3a", wall: "#f7efdd", tower: true, lost: false });

  /* Meadow field patches in a loose grid, for ground-speed reading. */
  for (let gx = -6; gx <= 6; gx++) {
    for (let gz = -6; gz <= 6; gz++) {
      fields.push({ x: gx * 520, z: gz * 520, tone: rand() });
    }
  }

  const river = [
    { x: -2600, z: 2400 }, { x: -1900, z: 1500 }, { x: -1500, z: 700 },
    { x: -1150, z: 250 }, { x: -700, z: -350 }, { x: -150, z: -650 },
    { x: 420, z: -1050 }, { x: 700, z: -1900 }, { x: 620, z: -2800 }
  ];

  function makeFires(defs) {
    return defs.map(function (d, i) {
      return {
        id: i, x: d.x, z: d.z, radius: d.radius || 190,
        health: 100, out: false, houses: d.houses || 4,
        phase: rand() * Math.PI * 2, smoke: []
      };
    });
  }

  /* Houses threatened by a fire are the nearest standing ones. */
  function threaten(fire) {
    let best = null, bestD = Infinity;
    for (const h of houses) {
      if (h.lost || h.tower) continue;
      const d = WB.dist2(h.x, h.z, fire.x, fire.z);
      if (d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  return {
    trees: trees, houses: houses, fields: fields, river: river,
    inLake: inLake, nearRunway: nearRunway, nearTown: nearTown,
    makeFires: makeFires, threaten: threaten,
    resetHouses: function () { for (const h of houses) h.lost = false; }
  };
})();
