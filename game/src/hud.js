"use strict";
/* Clean, transparent instruments with big numbers: heading tape,
   altitude / speed / vertical speed, tank, fuel and hull bars,
   mission counters, wind arrow and a minimap strip. */
WB.HUD = (function () {
  function panel(ctx, x, y, w, h, night) {
    ctx.fillStyle = night ? "rgba(6,18,30,0.62)" : "rgba(8,34,52,0.48)";
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill(); ctx.stroke();
  }
  function label(ctx, text, x, y, size, color, align, weight) {
    ctx.fillStyle = color || "#ffffff";
    ctx.font = (weight || 700) + " " + size + "px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.shadowColor = "rgba(4,26,42,0.65)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 1.5;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
  function bar(ctx, x, y, w, h, frac, color, night) {
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color;
    const fw = Math.max(0, Math.min(1, frac)) * w;
    if (fw > 2) { ctx.beginPath(); ctx.roundRect(x, y, fw, h, h / 2); ctx.fill(); }
    ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
  }

  function compass(ctx, heading, night) {
    const cx = WB.W / 2, y = 34, w = 430;
    panel(ctx, cx - w / 2, 10, w, 48, night);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - w / 2 + 4, 12, w - 8, 44); ctx.clip();
    for (let d = -60; d <= 60; d += 5) {
      const hdg = WB.wrapHeading(Math.round((heading + d) / 5) * 5);
      const off = WB.headingDelta(hdg, heading);
      const x = cx + off * 3.4;
      const major = hdg % 30 === 0;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = major ? 2.4 : 1.2;
      ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, major ? 30 : 37); ctx.stroke();
      if (major) {
        const names = { 0: "N", 90: "E", 180: "S", 270: "W" };
        label(ctx, names[hdg] || String(hdg / 10), x, 21, 15, "#ffffff", "center", 800);
      }
    }
    ctx.restore();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.moveTo(cx - 9, 58); ctx.lineTo(cx + 9, 58); ctx.lineTo(cx, 46);
    ctx.closePath(); ctx.fill();
    label(ctx, WB.pad3(heading) + "°", cx, y + 42, 17, "#ffd23f", "center", 800);
  }

  function minimap(ctx, g, night) {
    const x = 22, y = WB.H - 168, w = 212, h = 146;
    panel(ctx, x, y, w, h, night);
    label(ctx, "VALLEY", x + 12, y + 16, 12, "rgba(255,255,255,0.75)", "left", 800);
    const sx = function (wx) { return x + 10 + (wx + 2400) / 4800 * (w - 20); };
    const sz = function (wz) { return y + h - 10 - (wz + 2400) / 4800 * (h - 38); };
    ctx.fillStyle = "#2e7fc2";
    ctx.beginPath();
    ctx.ellipse(sx(WB.LAKE.x), sz(WB.LAKE.z), WB.LAKE.rx / 4800 * (w - 20),
                WB.LAKE.rz / 4800 * (h - 38), 0, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, "LAKE", sx(WB.LAKE.x), sz(WB.LAKE.z), 10, "#dff2ff", "center", 800);
    ctx.fillStyle = "#f3e6cf";
    ctx.fillRect(sx(WB.TOWN.x) - 13, sz(WB.TOWN.z) - 10, 26, 20);
    label(ctx, "TOWN", sx(WB.TOWN.x), sz(WB.TOWN.z) + 20, 9, "#ffffff", "center", 800);
    ctx.fillStyle = "#dfe6ea";
    ctx.fillRect(sx(WB.RUNWAY.x) - 3, sz(WB.RUNWAY.z + WB.RUNWAY.len / 2), 6,
                 WB.RUNWAY.len / 4800 * (h - 38));
    for (const f of g.fires) {
      ctx.fillStyle = f.out ? "#7ee08a" : "#ff6a1a";
      ctx.beginPath(); ctx.arc(sx(f.x), sz(f.z), f.out ? 4 : 6, 0, Math.PI * 2); ctx.fill();
      if (!f.out) {
        ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(sx(f.x), sz(f.z), 10, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const a = g.plane;
    ctx.save();
    ctx.translate(sx(a.x), sz(a.z));
    ctx.rotate(WB.rad(a.heading));
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#c1272d"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, g) {
    const a = g.plane, night = g.mission.sky === "night";
    compass(ctx, a.heading, night);

    /* Mission counters, top centre, readable at a glance. */
    const out = g.fires.filter(function (f) { return f.out; }).length;
    panel(ctx, WB.W / 2 - 205, 92, 410, 54, night);
    label(ctx, "FIRES OUT  " + out + " / " + g.fires.length, WB.W / 2, 112, 30, "#ffffff", "center", 900);
    label(ctx, "HOUSES SAVED " + g.housesSaved + "   ·   SCORE " + g.score,
          WB.W / 2, 136, 15, "#ffe9a8", "center", 800);

    /* Left flight instruments. */
    panel(ctx, 22, 92, 196, 196, night);
    label(ctx, "ALT", 40, 116, 14, "rgba(255,255,255,0.75)", "left", 800);
    label(ctx, Math.round(a.altFt) + "", 200, 118, 36, "#ffffff", "right", 900);
    label(ctx, "ft", 200, 142, 13, "rgba(255,255,255,0.7)", "right", 700);
    label(ctx, "SPD", 40, 168, 14, "rgba(255,255,255,0.75)", "left", 800);
    label(ctx, Math.round(a.speedKt) + "", 200, 170, 36,
          a.stall ? "#ff5a4e" : "#ffffff", "right", 900);
    label(ctx, "kt", 200, 194, 13, "rgba(255,255,255,0.7)", "right", 700);
    label(ctx, "V/S", 40, 222, 14, "rgba(255,255,255,0.75)", "left", 800);
    const vs = Math.round(a.vsFpm / 10) * 10;
    label(ctx, (vs > 0 ? "+" : "") + vs, 200, 224, 26,
          vs < -700 ? "#ff5a4e" : "#bfe8ff", "right", 900);
    label(ctx, "THR " + Math.round(a.throttle * 100) + "%", 40, 258, 16, "#ffd23f", "left", 900);
    bar(ctx, 118, 250, 84, 13, a.throttle, "#ffd23f", night);

    /* Right aircraft state. */
    panel(ctx, WB.W - 252, 92, 230, 196, night);
    label(ctx, "WATER", WB.W - 234, 116, 15, "#bfe8ff", "left", 900);
    label(ctx, Math.round(a.tank) + "%", WB.W - 40, 116, 20, "#ffffff", "right", 900);
    bar(ctx, WB.W - 234, 132, 194, 20, a.tank / 100, "#2ea8ff", night);
    label(ctx, "FUEL", WB.W - 234, 172, 15, "#ffe9a8", "left", 900);
    label(ctx, Math.round(a.fuel) + "%", WB.W - 40, 172, 20,
          a.fuel < 18 ? "#ff5a4e" : "#ffffff", "right", 900);
    bar(ctx, WB.W - 234, 188, 194, 16, a.fuel / 100, a.fuel < 18 ? "#ff5a4e" : "#ffb02e", night);
    label(ctx, "HULL", WB.W - 234, 224, 15, "#c9f2c9", "left", 900);
    label(ctx, Math.round(a.hull) + "%", WB.W - 40, 224, 20,
          a.hull < 40 ? "#ff5a4e" : "#ffffff", "right", 900);
    bar(ctx, WB.W - 234, 240, 194, 16, a.hull / 100, a.hull < 40 ? "#ff5a4e" : "#57c96b", night);

    /* Objective guidance and wind, bottom right. */
    panel(ctx, WB.W - 252, WB.H - 168, 230, 146, night);
    label(ctx, g.objective.label, WB.W - 150, WB.H - 146, 16, "#ffd23f", "center", 900);
    const rel = WB.headingDelta(g.objective.bearing, a.heading);
    ctx.save();
    ctx.translate(WB.W - 190, WB.H - 96);
    ctx.rotate(WB.rad(rel));
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(15, 16); ctx.lineTo(0, 6); ctx.lineTo(-15, 16);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, (g.objective.dist / 1000).toFixed(1) + " km", WB.W - 190, WB.H - 44, 17, "#ffffff", "center", 900);
    label(ctx, "WIND", WB.W - 96, WB.H - 128, 13, "rgba(255,255,255,0.75)", "center", 800);
    const windTo = WB.wrapHeading(g.windFrom + 180);
    ctx.save();
    ctx.translate(WB.W - 96, WB.H - 96);
    ctx.rotate(WB.rad(WB.headingDelta(windTo, a.heading)));
    ctx.strokeStyle = "#bfe8ff"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = "#bfe8ff";
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(9, -14); ctx.lineTo(-9, -14);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, Math.round(g.windKt) + " kt", WB.W - 96, WB.H - 52, 16, "#bfe8ff", "center", 900);
    label(ctx, WB.fmtTime(g.time), WB.W - 96, WB.H - 34, 14, "rgba(255,255,255,0.8)", "center", 800);

    minimap(ctx, g, night);

    /* Centre messages and warnings. */
    if (g.message && g.messageT > 0) {
      label(ctx, g.message, WB.W / 2, 196, 30, "#ffffff", "center", 900);
    }
    let wy = 238;
    if (a.stall) { label(ctx, "STALL — NOSE DOWN, ADD POWER", WB.W / 2, wy, 24, "#ff5a4e", "center", 900); wy += 34; }
    if (a.fuel < 18 && a.fuel > 0) { label(ctx, "LOW FUEL", WB.W / 2, wy, 22, "#ffb02e", "center", 900); wy += 32; }
    if (a.scooping) { label(ctx, "SCOOPING…", WB.W / 2, wy, 24, "#7fd4ff", "center", 900); wy += 34; }
    if (g.allOut && !a.onGround) {
      label(ctx, "ALL FIRES OUT — LAND ON THE RUNWAY", WB.W / 2, wy, 24, "#7ee08a", "center", 900);
    }
    if (g.muted) label(ctx, "MUTED (M)", WB.W / 2, WB.H - 24, 14, "rgba(255,255,255,0.75)", "center", 800);
  }

  return { draw: draw, panel: panel, label: label, bar: bar };
})();
