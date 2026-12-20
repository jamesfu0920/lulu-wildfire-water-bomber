"use strict";
/* Wildfire Water Bomber - shared constants and small helpers. */
window.WB = window.WB || {};
WB.W = 1280;
WB.H = 720;
WB.MAP = 3200;                 // world half-extent, metres
WB.LAKE = { x: -950, z: -150, rx: 880, rz: 560 };
WB.RUNWAY = { x: 950, z: -1750, len: 980, wid: 96, heading: 0 };
WB.TOWN = { x: 1420, z: -820 };
WB.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
WB.lerp = function (a, b, t) { return a + (b - a) * t; };
WB.deg = function (r) { return r * 180 / Math.PI; };
WB.rad = function (d) { return d * Math.PI / 180; };
WB.wrapHeading = function (h) { h = h % 360; return h < 0 ? h + 360 : h; };
WB.headingDelta = function (a, b) {
  let d = WB.wrapHeading(a - b);
  return d > 180 ? d - 360 : d;
};
WB.dist2 = function (ax, az, bx, bz) {
  const dx = ax - bx, dz = az - bz;
  return dx * dx + dz * dz;
};
/* Deterministic seeded random so terrain and screenshots are stable. */
WB.rng = function (seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
WB.fmtTime = function (sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
};
WB.pad3 = function (n) {
  n = Math.round(WB.wrapHeading(n)) % 360;
  return (n < 100 ? (n < 10 ? "00" : "0") : "") + n;
};
