"use strict";
/* Chase-view renderer. The valley is projected from behind the bomber:
   sky and ridges, meadow fields, lake and river, runway, town, pines,
   fire fronts with smoke and target rings, then the aircraft itself. */
WB.Render = (function () {
  const FOCAL = 640;

  function projector(g) {
    const a = g.plane;
    const f = WB.Aircraft.forward(a);
    const r = { x: f.z, z: -f.x };
    const camX = a.x - f.x * 72, camZ = a.z - f.z * 72;
    const camY = a.altFt * 0.3048 + 30;
    const horizon = 322 + a.pitch * 5;
    return {
      horizon: horizon,
      project: function (x, y, z) {
        const dx = x - camX, dz = z - camZ;
        const fwd = dx * f.x + dz * f.z;
        if (fwd < 10) return null;
        const right = dx * r.x + dz * r.z;
        const scale = FOCAL / fwd;
        return { x: WB.W / 2 + right * scale, y: horizon + (camY - y) * scale,
                 scale: scale, fwd: fwd };
      },
      forwardOf: function (x, z) {
        return (x - camX) * f.x + (z - camZ) * f.z;
      }
    };
  }

  function poly(ctx, pts, fill, stroke, lineWidth) {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth || 2; ctx.stroke(); }
  }

  function sky(ctx, g) {
    const kind = g.mission.sky;
    const grad = ctx.createLinearGradient(0, 0, 0, WB.H);
    if (kind === "night") {
      grad.addColorStop(0, "#06182e"); grad.addColorStop(0.55, "#0d2c47");
      grad.addColorStop(1, "#173d57");
    } else if (kind === "golden") {
      grad.addColorStop(0, "#7fb2dd"); grad.addColorStop(0.5, "#c9d9e8");
      grad.addColorStop(0.78, "#f6c177"); grad.addColorStop(1, "#f2a65a");
    } else {
      grad.addColorStop(0, "#4fa8dd"); grad.addColorStop(0.55, "#93cdf0");
      grad.addColorStop(1, "#d8f0f7");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WB.W, WB.H);

    if (kind === "night") {
      const rand = WB.rng(42);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < 150; i++) {
        const x = rand() * WB.W, y = rand() * 300;
        ctx.globalAlpha = 0.35 + rand() * 0.65;
        ctx.fillRect(x, y, rand() < 0.12 ? 2.4 : 1.4, 1.4);
      }
      ctx.globalAlpha = 1;
    }
    /* Sun or moon, placed by bearing so turning moves it honestly. */
    const bodyBearing = kind === "night" ? 40 : 150;
    const off = WB.headingDelta(bodyBearing, g.plane.heading);
    if (Math.abs(off) < 95) {
      const x = WB.W / 2 + off * 7.2;
      const y = kind === "golden" ? 250 : 104;
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 120);
      glow.addColorStop(0, kind === "night" ? "rgba(220,235,255,0.85)" : "rgba(255,244,190,0.95)");
      glow.addColorStop(1, "rgba(255,244,190,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 120, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = kind === "night" ? "#e8f1fb" : "#fff3b0";
      ctx.beginPath(); ctx.arc(x, y, kind === "night" ? 27 : 36, 0, Math.PI * 2); ctx.fill();
      if (kind === "night") {
        ctx.fillStyle = "rgba(160,180,205,0.5)";
        ctx.beginPath(); ctx.arc(x - 9, y - 5, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 8, y + 10, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    /* Drifting clouds by day. */
    if (kind !== "night") {
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      for (let i = 0; i < 7; i++) {
        const base = ((i * 397 - g.plane.heading * 6 - g.time * 4) % 1700 + 1700) % 1700 - 210;
        const y = 44 + (i % 3) * 34;
        for (let j = 0; j < 4; j++) {
          ctx.beginPath();
          ctx.ellipse(base + j * 38, y + Math.sin(j * 1.7 + i) * 6, 42 - j * 6, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function ridges(ctx, g, horizon) {
    const night = g.mission.sky === "night";
    const layers = [
      { amp: 96, base: horizon + 6, color: night ? "#10283e" : "#6f9db8", snow: !night, speed: 3.2 },
      { amp: 62, base: horizon + 14, color: night ? "#14324a" : "#4d8563", snow: false, speed: 5.4 }
    ];
    for (const layer of layers) {
      const shift = ((g.plane.heading * layer.speed) % 320 + 320) % 320;
      ctx.beginPath();
      ctx.moveTo(-40, layer.base);
      for (let x = -40; x <= WB.W + 40; x += 40) {
        const px = x + shift;
        const peak = Math.abs(Math.sin(px * 0.011)) * layer.amp +
                     Math.abs(Math.sin(px * 0.004 + 2)) * layer.amp * 0.5;
        ctx.lineTo(x, layer.base - peak);
      }
      ctx.lineTo(WB.W + 40, layer.base);
      ctx.closePath();
      ctx.fillStyle = layer.color;
      ctx.fill();
      if (layer.snow) {
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        for (let x = -40; x <= WB.W + 40; x += 40) {
          const px = x + shift;
          const peak = Math.abs(Math.sin(px * 0.011)) * layer.amp +
                       Math.abs(Math.sin(px * 0.004 + 2)) * layer.amp * 0.5;
          if (peak > layer.amp * 1.18) {
            ctx.beginPath();
            ctx.moveTo(x - 15, layer.base - peak + 17);
            ctx.lineTo(x, layer.base - peak);
            ctx.lineTo(x + 15, layer.base - peak + 17);
            ctx.lineTo(x + 5, layer.base - peak + 12);
            ctx.lineTo(x, layer.base - peak + 18);
            ctx.lineTo(x - 6, layer.base - peak + 11);
            ctx.closePath(); ctx.fill();
          }
        }
      }
    }
  }

  function ground(ctx, g, P) {
    const night = g.mission.sky === "night";
    const golden = g.mission.sky === "golden";
    ctx.fillStyle = night ? "#17402e" : (golden ? "#5d9c46" : "#63b04b");
    ctx.fillRect(0, P.horizon, WB.W, WB.H - P.horizon);

    /* Meadow field patches give the ground its speed. */
    const dayTones = ["#6fbb52", "#57a544", "#7cc45c", "#4f9c40", "#8ac96a"];
    const nightTones = ["#1a4633", "#153b2b", "#1e4f38", "#123526", "#21543c"];
    for (const fld of WB.World.fields) {
      const fwd = P.forwardOf(fld.x, fld.z);
      if (fwd < 60 || fwd > 4600) continue;
      const s = 258;
      const corners = [
        P.project(fld.x - s, 0, fld.z - s), P.project(fld.x + s, 0, fld.z - s),
        P.project(fld.x + s, 0, fld.z + s), P.project(fld.x - s, 0, fld.z + s)
      ];
      if (corners.indexOf(null) >= 0) continue;
      const tones = night ? nightTones : dayTones;
      poly(ctx, corners, tones[Math.floor(fld.tone * tones.length)]);
    }

    /* River ribbon. */
    ctx.lineCap = "round";
    for (let i = 0; i < WB.World.river.length - 1; i++) {
      const a = WB.World.river[i], b = WB.World.river[i + 1];
      const pa = P.project(a.x, 0, a.z), pb = P.project(b.x, 0, b.z);
      if (!pa || !pb) continue;
      ctx.strokeStyle = night ? "#1d5f8f" : "#35a3dd";
      ctx.lineWidth = WB.clamp(90 * (pa.scale + pb.scale) / 2, 2, 44);
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }

    /* The lake: sand shore, blue water, sun glints. */
    const shore = [], water = [];
    for (let i = 0; i < 56; i++) {
      const t = i / 56 * Math.PI * 2;
      const wob = 1 + Math.sin(t * 3 + 1) * 0.05;
      const sx = WB.LAKE.x + Math.cos(t) * WB.LAKE.rx * 1.045 * wob;
      const sz = WB.LAKE.z + Math.sin(t) * WB.LAKE.rz * 1.06 * wob;
      const wx = WB.LAKE.x + Math.cos(t) * WB.LAKE.rx * wob;
      const wz = WB.LAKE.z + Math.sin(t) * WB.LAKE.rz * wob;
      const ps = P.project(sx, 0, sz), pw = P.project(wx, 0, wz);
      if (ps) shore.push(ps);
      if (pw) water.push(pw);
    }
    if (shore.length > 8) poly(ctx, shore, night ? "#8a7a55" : "#e6d29a");
    if (water.length > 8) poly(ctx, water, night ? "#155e96" : "#1f9be0");
    const rand = WB.rng(99);
    ctx.strokeStyle = night ? "rgba(180,220,255,0.5)" : "rgba(255,255,255,0.65)";
    for (let i = 0; i < 26; i++) {
      const x = WB.LAKE.x + (rand() * 2 - 1) * WB.LAKE.rx * 0.8;
      const z = WB.LAKE.z + (rand() * 2 - 1) * WB.LAKE.rz * 0.8;
      const p = P.project(x, 1, z);
      if (!p || p.fwd > 3800) continue;
      const w = WB.clamp(46 * p.scale, 2, 42);
      ctx.lineWidth = WB.clamp(2.4 * p.scale, 1, 3);
      ctx.beginPath(); ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x + w, p.y); ctx.stroke();
    }

    runway(ctx, g, P);
    targetRings(ctx, g, P);
  }

  function runway(ctx, g, P) {
    const R = WB.RUNWAY, night = g.mission.sky === "night";
    /* Drawn in segments so the strip still renders when its near
       threshold is behind the camera during the takeoff roll. */
    for (let z = R.z - R.len / 2; z < R.z + R.len / 2; z += 70) {
      const seg = [
        P.project(R.x - R.wid / 2, 0, z),
        P.project(R.x + R.wid / 2, 0, z),
        P.project(R.x + R.wid / 2, 0, z + 70),
        P.project(R.x - R.wid / 2, 0, z + 70)
      ];
      if (seg.indexOf(null) >= 0) continue;
      poly(ctx, seg, night ? "#2c343b" : "#454e55");
      for (const side of [-1, 1]) {
        const edge = [
          P.project(R.x + side * R.wid / 2, 0.4, z),
          P.project(R.x + side * (R.wid / 2 - 4), 0.4, z),
          P.project(R.x + side * (R.wid / 2 - 4), 0.4, z + 70),
          P.project(R.x + side * R.wid / 2, 0.4, z + 70)
        ];
        if (edge.indexOf(null) < 0) poly(ctx, edge, "#f4f7f8");
      }
    }
    /* Threshold piano keys and centreline dashes. */
    for (let i = 0; i < 6; i++) {
      const x0 = R.x - R.wid / 2 + 8 + i * (R.wid - 16) / 6;
      const quad = [
        P.project(x0, 0.4, R.z - R.len / 2 + 14),
        P.project(x0 + 8, 0.4, R.z - R.len / 2 + 14),
        P.project(x0 + 8, 0.4, R.z - R.len / 2 + 86),
        P.project(x0, 0.4, R.z - R.len / 2 + 86)
      ];
      if (quad.indexOf(null) < 0) poly(ctx, quad, "#f4f7f8");
    }
    for (let z = R.z - R.len / 2 + 130; z < R.z + R.len / 2 - 60; z += 110) {
      const quad = [
        P.project(R.x - 3.2, 0.4, z), P.project(R.x + 3.2, 0.4, z),
        P.project(R.x + 3.2, 0.4, z + 58), P.project(R.x - 3.2, 0.4, z + 58)
      ];
      if (quad.indexOf(null) < 0) poly(ctx, quad, "#f4f7f8");
    }
    if (night) {
      for (let z = R.z - R.len / 2; z <= R.z + R.len / 2; z += 82) {
        for (const side of [-1, 1]) {
          const p = P.project(R.x + side * (R.wid / 2 + 7), 2, z);
          if (!p) continue;
          const r = WB.clamp(3.4 * p.scale, 1.6, 6);
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
          glow.addColorStop(0, "rgba(255,214,120,0.95)");
          glow.addColorStop(1, "rgba(255,214,120,0)");
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffe6a3";
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function ringPoints(P, x, z, radius, y) {
    const pts = [];
    for (let i = 0; i < 44; i++) {
      const t = i / 44 * Math.PI * 2;
      const p = P.project(x + Math.cos(t) * radius, y || 1.5, z + Math.sin(t) * radius);
      if (p) pts.push(p);
    }
    return pts;
  }

  function targetRings(ctx, g, P) {
    for (const f of g.fires) {
      const pts = ringPoints(P, f.x, f.z, f.radius);
      if (pts.length < 10) continue;
      const centre = P.project(f.x, 0, f.z);
      const pulse = 0.72 + Math.sin(g.time * 3.4 + f.phase) * 0.28;
      if (!f.out) poly(ctx, pts, "rgba(255,110,20," + (0.10 + 0.05 * pulse) + ")");
      ctx.save();
      ctx.shadowColor = f.out ? "#7ee08a" : "#ffffff";
      ctx.shadowBlur = f.out ? 6 : 18 * pulse;
      poly(ctx, pts, null, f.out ? "rgba(126,224,138,0.75)" : "rgba(255,255,255," + pulse + ")",
           centre ? WB.clamp(7 * centre.scale, 2.5, 9) : 4);
      ctx.restore();
      if (!f.out && centre && centre.fwd < 3200) {
        WB.HUD.label(ctx, Math.ceil(f.health) + "%", centre.x, centre.y + 16,
                     WB.clamp(19 * centre.scale + 9, 13, 26), "#ffffff", "center", 900);
      }
    }
  }

  function drawTree(ctx, p, tree, night) {
    const h = tree.h * p.scale;
    if (h < 3) return;
    const w = h * 0.62;
    ctx.fillStyle = "#5a4030";
    ctx.fillRect(p.x - w * 0.06, p.y - h * 0.16, w * 0.12, h * 0.16);
    const tones = night ? ["#0f3d2a", "#12472f", "#0c3524"] : ["#1e6b3c", "#27804a", "#185c33"];
    ctx.fillStyle = tones[Math.floor(tree.tone * 3)];
    for (let i = 0; i < 3; i++) {
      const baseY = p.y - h * (0.10 + i * 0.27);
      const half = w * (0.5 - i * 0.13);
      ctx.beginPath();
      ctx.moveTo(p.x - half, baseY);
      ctx.lineTo(p.x, baseY - h * 0.42);
      ctx.lineTo(p.x + half, baseY);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawHouse(ctx, p, house, night) {
    const w = house.w * p.scale, h = house.h * p.scale;
    if (w < 2.5) return;
    ctx.fillStyle = house.lost ? "#4a4038" : house.wall;
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.fillStyle = house.lost ? "#33291f" : house.roof;
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - h);
    ctx.lineTo(p.x, p.y - h - w * 0.42);
    ctx.lineTo(p.x + w * 0.62, p.y - h);
    ctx.closePath(); ctx.fill();
    if (house.tower) {
      ctx.fillStyle = "#5d7d8c";
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.4, p.y - h - w * 0.4);
      ctx.lineTo(p.x, p.y - h - w * 1.5);
      ctx.lineTo(p.x + w * 0.4, p.y - h - w * 0.4);
      ctx.closePath(); ctx.fill();
    }
    if (w > 17 && !house.lost) {
      ctx.fillStyle = night ? "#ffd98a" : "#33566b";
      const cols = Math.max(1, Math.floor(w / 20));
      const rows = Math.max(1, Math.floor(h / 22));
      for (let cx = 0; cx < cols; cx++) {
        for (let cy = 0; cy < rows; cy++) {
          ctx.fillRect(p.x - w / 2 + 5 + cx * (w - 12) / Math.max(1, cols - 0.4),
                       p.y - h + 6 + cy * (h - 14) / Math.max(1, rows - 0.4),
                       Math.max(2.5, w * 0.13), Math.max(3, h * 0.14));
        }
      }
    }
    if (house.lost) {
      ctx.fillStyle = "rgba(40,36,32,0.75)";
      ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.7, w * 0.55, h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawFire(ctx, g, P, f) {
    const night = g.mission.sky === "night";
    const base = P.project(f.x, 0, f.z);
    if (!base) return;
    if (f.out) {
      const pts = ringPoints(P, f.x, f.z, f.radius * 0.72);
      if (pts.length > 8) poly(ctx, pts, "rgba(38,34,30,0.55)");
      return;
    }
    const scorch = ringPoints(P, f.x, f.z, f.radius * 0.8);
    if (scorch.length > 8) poly(ctx, scorch, "rgba(46,32,24,0.65)");

    /* Smoke column drifting with the wind. */
    for (let i = 0; i < 9; i++) {
      const t = (g.time * 0.10 + i / 9 + f.phase) % 1;
      const sx = f.x + g.windX * t * 34 + Math.sin(t * 9 + f.phase) * 26;
      const sz = f.z + g.windZ * t * 34;
      const p = P.project(sx, 40 + t * 330, sz);
      if (!p) continue;
      const r = WB.clamp((26 + t * 74) * p.scale, 3, 64);
      ctx.fillStyle = "rgba(70,66,66," + (0.26 * (1 - t)) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(120,116,112," + (0.15 * (1 - t)) + ")";
      ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.25, r * 0.7, 0, Math.PI * 2); ctx.fill();
    }

    /* Flame front: layered tongues along the burning edge. */
    const strength = 0.45 + f.health / 100 * 0.75;
    for (let i = 0; i < 15; i++) {
      const ang = i / 15 * Math.PI * 2 + f.phase;
      const fx = f.x + Math.cos(ang) * f.radius * (0.35 + (i % 3) * 0.2);
      const fz = f.z + Math.sin(ang) * f.radius * (0.35 + (i % 3) * 0.2);
      const p = P.project(fx, 0, fz);
      if (!p) continue;
      const flick = 0.8 + Math.sin(g.time * 11 + i * 2.3 + f.phase) * 0.25;
      const h = WB.clamp(104 * strength * flick * p.scale, 3, 165);
      const w = h * 0.62;
      const layers = [
        { c: night ? "#ff5a00" : "#f26419", s: 1 },
        { c: "#ff9e1b", s: 0.68 },
        { c: "#ffd23f", s: 0.4 }
      ];
      for (const layer of layers) {
        ctx.fillStyle = layer.c;
        ctx.beginPath();
        ctx.moveTo(p.x - w * layer.s / 2, p.y);
        ctx.quadraticCurveTo(p.x - w * layer.s * 0.62, p.y - h * layer.s * 0.45,
                             p.x + Math.sin(g.time * 7 + i) * w * 0.12, p.y - h * layer.s);
        ctx.quadraticCurveTo(p.x + w * layer.s * 0.62, p.y - h * layer.s * 0.42,
                             p.x + w * layer.s / 2, p.y);
        ctx.closePath(); ctx.fill();
      }
    }
    /* Ember glow at the heart of the front. */
    const glow = ctx.createRadialGradient(base.x, base.y - 20 * base.scale, 2,
                                          base.x, base.y - 20 * base.scale,
                                          WB.clamp(240 * base.scale, 20, 300));
    glow.addColorStop(0, "rgba(255,140,30,0.5)");
    glow.addColorStop(1, "rgba(255,140,30,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 20 * base.scale, WB.clamp(240 * base.scale, 20, 300), 0, Math.PI * 2);
    ctx.fill();
  }

  function objects(ctx, g, P) {
    const night = g.mission.sky === "night";
    const list = [];
    for (const t of WB.World.trees) {
      const fwd = P.forwardOf(t.x, t.z);
      if (fwd > 30 && fwd < 4300) list.push({ fwd: fwd, kind: "tree", o: t });
    }
    for (const h of WB.World.houses) {
      const fwd = P.forwardOf(h.x, h.z);
      if (fwd > 30 && fwd < 4600) list.push({ fwd: fwd, kind: "house", o: h });
    }
    for (const f of g.fires) {
      const fwd = P.forwardOf(f.x, f.z);
      if (fwd > 20 && fwd < 5000) list.push({ fwd: fwd, kind: "fire", o: f });
    }
    list.sort(function (a, b) { return b.fwd - a.fwd; });
    for (const item of list) {
      if (item.kind === "fire") { drawFire(ctx, g, P, item.o); continue; }
      const p = P.project(item.o.x, 0, item.o.z);
      if (!p) continue;
      if (item.kind === "tree") drawTree(ctx, p, item.o, night);
      else drawHouse(ctx, p, item.o, night);
    }
  }

  function waterFx(ctx, g, P) {
    for (const s of WB.Water.splashes) {
      const pts = ringPoints(P, s.x, s.z, s.r * (0.4 + s.t * 1.5), 2);
      if (pts.length > 8) {
        poly(ctx, pts, null, "rgba(210,242,255," + (0.85 * (1 - s.t / 1.5)) + ")", 4);
      }
    }
    for (const p0 of WB.Water.drops) {
      const p = P.project(p0.x, p0.y, p0.z);
      if (!p) continue;
      const r = WB.clamp(p0.r * p.scale * 2.6, 2.2, 17);
      ctx.strokeStyle = "rgba(53,182,255,0.9)";
      ctx.lineWidth = r * 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x - p0.vx * 0.03 * p.scale, p.y - 14 * p.scale);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = "#8fdcff";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.62, 0, Math.PI * 2); ctx.fill();
    }
  }

  function searchlight(ctx, g, P) {
    if (g.mission.sky !== "night" || g.plane.onGround) return;
    const a = g.plane;
    const f = WB.Aircraft.forward(a);
    const target = P.project(a.x + f.x * 620, 0, a.z + f.z * 620);
    if (!target) return;
    const grad = ctx.createLinearGradient(WB.W / 2, 430, target.x, target.y);
    grad.addColorStop(0, "rgba(255,244,190,0.5)");
    grad.addColorStop(1, "rgba(255,244,190,0.14)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(WB.W / 2 - 16, 438);
    ctx.lineTo(target.x - 130 * target.scale, target.y);
    ctx.lineTo(target.x + 130 * target.scale, target.y);
    ctx.lineTo(WB.W / 2 + 16, 438);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,244,190,0.42)";
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 150 * target.scale, 34 * target.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function aircraft(ctx, g) {
    const a = g.plane;
    const cx = WB.W / 2;
    const bob = a.onGround ? Math.sin(g.time * 31) * Math.min(2, a.speedKt / 40) : Math.sin(g.time * 2.1) * 2.5;
    const cy = 478 - a.pitch * 2.2 + bob;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(WB.rad(a.bank * 0.92));

    /* Spray thrown up by the scoop, behind and below the hull. */
    for (const s of WB.Water.spray) {
      const t = s.t / s.life;
      const x = s.side * (36 + t * (150 + s.spread * 130));
      const y = 62 + Math.sin(t * Math.PI) * -(26 + s.rise * 44) + t * 88;
      ctx.fillStyle = "rgba(225,246,255," + (0.85 * (1 - t)) + ")";
      ctx.beginPath();
      ctx.arc(x, y, 2.5 + s.spread * 5 * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    /* Main wing: white, red tips, slight dihedral. */
    const wing = [[-338, 6], [-118, -20], [118, -20], [338, 6], [338, 38], [112, 26], [-112, 26], [-338, 38]];
    poly(ctx, wing.map(function (p) { return { x: p[0], y: p[1] }; }), "#f4f6f7");
    poly(ctx, [{ x: -338, y: 6 }, { x: -262, y: -3 }, { x: -262, y: 30 }, { x: -338, y: 38 }], "#c1272d");
    poly(ctx, [{ x: 338, y: 6 }, { x: 262, y: -3 }, { x: 262, y: 30 }, { x: 338, y: 38 }], "#c1272d");
    ctx.strokeStyle = "rgba(70,90,105,0.45)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-252, 24); ctx.lineTo(-124, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(252, 24); ctx.lineTo(124, 14); ctx.stroke();
    /* Wingtip lights. */
    for (const side of [-1, 1]) {
      const c = side < 0 ? "#ff3b30" : "#35e065";
      const glow = ctx.createRadialGradient(side * 336, 22, 0, side * 336, 22, 26);
      glow.addColorStop(0, c); glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(side * 336, 22, 26, 0, Math.PI * 2); ctx.fill();
    }

    /* Twin engines with blurred propellers. */
    for (const side of [-1, 1]) {
      const ex = side * 158;
      ctx.fillStyle = "#e8edef";
      ctx.beginPath(); ctx.roundRect(ex - 27, -44, 54, 104, 24); ctx.fill();
      ctx.fillStyle = "#c1272d";
      ctx.beginPath(); ctx.roundRect(ex - 27, -44, 54, 30, 15); ctx.fill();
      ctx.fillStyle = "rgba(40,50,58,0.38)";
      ctx.beginPath(); ctx.ellipse(ex, -52, 17, 84, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(35,45,54,0.75)"; ctx.lineWidth = 7; ctx.lineCap = "round";
      for (let b = 0; b < 3; b++) {
        const ang = a.propAngle + b * Math.PI * 2 / 3;
        ctx.beginPath();
        ctx.moveTo(ex, -52);
        ctx.lineTo(ex + Math.sin(ang) * 15, -52 + Math.cos(ang) * 80);
        ctx.stroke();
      }
      ctx.fillStyle = "#2b343b";
      ctx.beginPath(); ctx.arc(ex, -52, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd23f";
      ctx.beginPath(); ctx.arc(ex, -52, 4, 0, Math.PI * 2); ctx.fill();
    }

    /* Fuselage from nose (far, top) to tail (near, bottom). */
    const fus = ctx.createLinearGradient(-58, 0, 58, 0);
    fus.addColorStop(0, "#d7dee2"); fus.addColorStop(0.5, "#ffffff"); fus.addColorStop(1, "#cfd8dd");
    ctx.fillStyle = fus;
    ctx.beginPath();
    ctx.moveTo(0, -158);
    ctx.bezierCurveTo(34, -150, 48, -96, 52, -30);
    ctx.bezierCurveTo(56, 34, 50, 84, 34, 112);
    ctx.lineTo(-34, 112);
    ctx.bezierCurveTo(-50, 84, -56, 34, -52, -30);
    ctx.bezierCurveTo(-48, -96, -34, -150, 0, -158);
    ctx.closePath(); ctx.fill();
    /* Red cheatline and belly. */
    ctx.fillStyle = "#c1272d";
    ctx.beginPath();
    ctx.moveTo(-52, -18); ctx.lineTo(52, -18); ctx.lineTo(50, 16); ctx.lineTo(-50, 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(193,39,45,0.9)";
    ctx.beginPath(); ctx.ellipse(0, 88, 36, 26, 0, 0, Math.PI * 2); ctx.fill();
    /* Cockpit glass and cabin windows. */
    ctx.fillStyle = "#17384d";
    ctx.beginPath(); ctx.roundRect(-31, -142, 62, 34, 14); ctx.fill();
    ctx.fillStyle = "rgba(150,215,245,0.85)";
    ctx.beginPath(); ctx.roundRect(-26, -138, 24, 24, 8); ctx.fill();
    ctx.beginPath(); ctx.roundRect(3, -138, 24, 24, 8); ctx.fill();
    ctx.fillStyle = "#2c4d63";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(-40, -84 + i * 26, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(40, -84 + i * 26, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    /* Tank doors, blue with the water still aboard. */
    ctx.fillStyle = a.tank > 2 ? "#1f9be0" : "#5d6b73";
    ctx.beginPath(); ctx.roundRect(-24, 34, 48, 34, 8); ctx.fill();
    ctx.strokeStyle = "rgba(20,40,55,0.6)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(0, 68); ctx.stroke();

    /* Tail: stabiliser and tall red fin, nearest the camera. */
    poly(ctx, [{ x: -158, y: 96 }, { x: -34, y: 80 }, { x: 34, y: 80 }, { x: 158, y: 96 },
               { x: 158, y: 118 }, { x: -158, y: 118 }], "#eef2f4");
    poly(ctx, [{ x: -158, y: 96 }, { x: -112, y: 88 }, { x: -112, y: 118 }, { x: -158, y: 118 }], "#c1272d");
    poly(ctx, [{ x: 158, y: 96 }, { x: 112, y: 88 }, { x: 112, y: 118 }, { x: 158, y: 118 }], "#c1272d");
    poly(ctx, [{ x: -13, y: 44 }, { x: 13, y: 44 }, { x: 17, y: 128 }, { x: -17, y: 128 }], "#c1272d");
    poly(ctx, [{ x: -15, y: 96 }, { x: 15, y: 96 }, { x: 16, y: 112 }, { x: -16, y: 112 }], "#ffffff");
    ctx.restore();
  }

  function scene(ctx, g) {
    const P = projector(g);
    sky(ctx, g);
    ctx.save();
    ctx.translate(WB.W / 2, 430);
    ctx.rotate(WB.rad(-g.plane.bank * 0.38));
    ctx.translate(-WB.W / 2, -430);
    ridges(ctx, g, P.horizon);
    ground(ctx, g, P);
    /* Aircraft shadow on the ground below. */
    const shadow = P.project(g.plane.x, 0.5, g.plane.z);
    if (shadow && !g.plane.onGround) {
      const s = WB.clamp(300 * shadow.scale, 12, 118);
      ctx.fillStyle = "rgba(10,40,25," + WB.clamp(0.42 - g.plane.altFt / 9000, 0.08, 0.42) + ")";
      ctx.beginPath(); ctx.ellipse(shadow.x, shadow.y, s, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    }
    objects(ctx, g, P);
    waterFx(ctx, g, P);
    searchlight(ctx, g, P);
    ctx.restore();
    if (g.mission.sky === "golden") {
      ctx.fillStyle = "rgba(255,150,60,0.08)";
      ctx.fillRect(0, 0, WB.W, WB.H);
    }
    aircraft(ctx, g);
  }

  function title(ctx, g, selected) {
    scene(ctx, g);
    const shade = ctx.createLinearGradient(0, 0, 0, WB.H);
    shade.addColorStop(0, "rgba(4,26,42,0.42)");
    shade.addColorStop(0.45, "rgba(4,26,42,0.05)");
    shade.addColorStop(1, "rgba(4,26,42,0.62)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, WB.W, WB.H);
    WB.HUD.label(ctx, "WILDFIRE", WB.W / 2, 86, 92, "#ffffff", "center", 900);
    WB.HUD.label(ctx, "WATER BOMBER", WB.W / 2, 164, 92, "#ffd23f", "center", 900);
    WB.HUD.label(ctx, "Scoop.  Drop.  Save the town.", WB.W / 2, 222, 30, "#dff2ff", "center", 800);

    for (let i = 0; i < WB.Missions.length; i++) {
      const m = WB.Missions[i];
      const x = 118 + i * 356, y = 452, w = 332, h = 128;
      ctx.fillStyle = i === selected ? "rgba(193,39,45,0.88)" : "rgba(8,34,52,0.72)";
      ctx.strokeStyle = i === selected ? "#ffd23f" : "rgba(255,255,255,0.4)";
      ctx.lineWidth = i === selected ? 3.5 : 1.5;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
      WB.HUD.label(ctx, m.name, x + w / 2, y + 30, 25, "#ffffff", "center", 900);
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.font = "600 15.5px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const words = m.brief.split(" ");
      let line = "", ly = y + 62;
      for (const word of words) {
        if ((line + " " + word).length > 38) { ctx.fillText(line, x + w / 2, ly); ly += 21; line = word; }
        else line = line ? line + " " + word : word;
      }
      if (line) ctx.fillText(line, x + w / 2, ly);
    }
    WB.HUD.label(ctx, "Press 1 / 2 / 3 to choose a mission, ENTER to fly",
                 WB.W / 2, 618, 24, "#ffffff", "center", 900);
    WB.HUD.label(ctx, "Arrows / WASD pitch & bank · E/Q throttle · SPACE drop water · skim the lake low to scoop · P pause · R restart · M mute",
                 WB.W / 2, 656, 17, "rgba(255,255,255,0.88)", "center", 700);
    WB.HUD.label(ctx, "Take off, scoop, drop on the white rings, then land when every fire is out.",
                 WB.W / 2, 686, 17, "#ffe9a8", "center", 700);
  }

  function endScreen(ctx, g, heading, sub) {
    scene(ctx, g);
    ctx.fillStyle = "rgba(4,26,42,0.55)";
    ctx.fillRect(0, 0, WB.W, WB.H);
    WB.HUD.panel(ctx, WB.W / 2 - 330, 120, 660, 440, g.mission.sky === "night");
    WB.HUD.label(ctx, heading, WB.W / 2, 190, 56, "#ffffff", "center", 900);
    WB.HUD.label(ctx, sub, WB.W / 2, 244, 21, "#dff2ff", "center", 700);
    const acc = g.drops ? Math.round(g.dropsHit / g.drops * 100) : 0;
    const rows = [
      ["Time", WB.fmtTime(g.time)],
      ["Houses saved", g.housesSaved + " / " + g.housesTotal],
      ["Drop accuracy", acc + "%  (" + g.dropsHit + "/" + g.drops + ")"],
      ["Hull remaining", Math.round(g.plane.hull) + "%"],
      ["Score", String(g.score)]
    ];
    rows.forEach(function (row, i) {
      const y = 304 + i * 42;
      WB.HUD.label(ctx, row[0], WB.W / 2 - 220, y, 21, "rgba(255,255,255,0.8)", "left", 700);
      WB.HUD.label(ctx, row[1], WB.W / 2 + 220, y, 24, "#ffffff", "right", 900);
    });
    if (g.state === "complete") {
      WB.HUD.label(ctx, "GRADE  " + WB.gradeFor(g), WB.W / 2, 530, 40, "#ffd23f", "center", 900);
    }
    WB.HUD.label(ctx, g.state === "complete" && g.missionIndex < 2
      ? "ENTER next mission · R fly again · ESC title"
      : "ENTER / R fly again · ESC title",
      WB.W / 2, 606, 20, "#ffffff", "center", 800);
  }

  return { scene: scene, title: title, endScreen: endScreen, projector: projector };
})();
