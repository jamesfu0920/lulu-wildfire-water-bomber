"use strict";
/* Three missions over the same valley: a gentle forest fire by day,
   a gusty town-edge fire against the clock, and a night ridge fire. */
WB.Missions = [
  {
    name: "1  FOREST FIRE",
    brief: "Three fire fronts in the pines. Light wind. Learn the scoop, the climb and the drop.",
    sky: "day", windKt: 6, windFrom: 270, gust: 0,
    houseTimer: 0, fuel: 100,
    fires: [
      { x: -1500, z: 1150, radius: 200, houses: 4 },
      { x: -350, z: 1550, radius: 190, houses: 4 },
      { x: 650, z: 1050, radius: 200, houses: 4 }
    ]
  },
  {
    name: "2  TOWN EDGE",
    brief: "Five fronts closing on the town. Strong gusts push every drop. A house burns every 45 seconds a fire lives.",
    sky: "golden", windKt: 14, windFrom: 250, gust: 7,
    houseTimer: 45, fuel: 100,
    fires: [
      { x: 500, z: -150, radius: 185, houses: 5 },
      { x: 1050, z: 250, radius: 190, houses: 5 },
      { x: 1750, z: -250, radius: 185, houses: 5 },
      { x: 800, z: 800, radius: 200, houses: 4 },
      { x: 1900, z: 550, radius: 195, houses: 4 }
    ]
  },
  {
    name: "3  NIGHT RIDGE",
    brief: "Four fronts on the dark ridge. Instruments lit, searchlight on, runway lights to bring you home.",
    sky: "night", windKt: 10, windFrom: 300, gust: 4,
    houseTimer: 0, fuel: 100,
    fires: [
      { x: -1800, z: 1500, radius: 200, houses: 4 },
      { x: -700, z: 1900, radius: 195, houses: 4 },
      { x: 350, z: 1650, radius: 200, houses: 4 },
      { x: 1350, z: 1300, radius: 190, houses: 4 }
    ]
  }
];

WB.gradeFor = function (g) {
  const savedRatio = g.housesTotal ? g.housesSaved / g.housesTotal : 1;
  const acc = g.drops ? g.dropsHit / g.drops : 0;
  let pts = savedRatio * 55 + acc * 25 + Math.max(0, 20 - g.time / 45);
  if (g.hull < 40) pts -= 8;
  if (pts >= 88) return "S";
  if (pts >= 76) return "A";
  if (pts >= 62) return "B";
  if (pts >= 46) return "C";
  return "D";
};
