"use strict";
/* Flight model for a big twin-prop water bomber: heavy with a full
   tank, honest about throttle, draggy in the scoop, and it stalls. */
WB.Aircraft = (function () {
  function fresh(mission) {
    return {
      x: WB.RUNWAY.x, z: WB.RUNWAY.z - WB.RUNWAY.len / 2 + 90,
      heading: 0, altFt: 0, speedKt: 0, vsFpm: 0,
      pitch: 0, bank: 0, throttle: 0,
      tank: 0, fuel: mission.fuel, hull: 100,
      onGround: true, scooping: false, dropping: 0,
      propAngle: 0, stall: false, heat: 0, crashed: false
    };
  }

  function forward(a) {
    const h = WB.rad(a.heading);
    return { x: Math.sin(h), z: Math.cos(h) };
  }

  /* Returns events: "takeoff", "touchdown", "crash", "stall" edges. */
  function update(a, dt, input, env) {
    const events = [];
    const wasGround = a.onGround;
    const wasStall = a.stall;

    /* Throttle discipline: E/Shift up, Q/Ctrl down, it stays where left. */
    a.throttle = WB.clamp(a.throttle + input.throttle * 0.55 * dt, 0, 1);
    if (a.fuel <= 0) a.throttle = 0;

    /* Bank and pitch ease toward the pilot's demand; mouse can steer too. */
    let bankTarget = input.bank * 38;
    let pitchTarget = input.pitch * 14;
    if (input.mouseSteer) {
      bankTarget = WB.clamp((input.mouseX - WB.W / 2) / 14, -38, 38);
      pitchTarget = WB.clamp((WB.H / 2 - input.mouseY) / 22, -12, 15);
    }
    if (a.onGround) { bankTarget = 0; pitchTarget = WB.clamp(pitchTarget, 0, 12); }
    a.bank = WB.lerp(a.bank, bankTarget, Math.min(1, dt * 3.2));
    a.pitch = WB.lerp(a.pitch, pitchTarget, Math.min(1, dt * 2.6));

    /* Turning needs bank and speed; a heavy bomber turns wide. */
    if (!a.onGround && a.speedKt > 40) {
      a.heading = WB.wrapHeading(a.heading + a.bank * 0.42 * dt * (110 / Math.max(70, a.speedKt)));
    } else if (a.onGround && a.speedKt > 12) {
      a.heading = WB.wrapHeading(a.heading + input.bank * 9 * dt);
    }

    /* Speed: throttle pulls toward a target, climb and scoop drag bite. */
    const weight = 1 + a.tank / 100 * 0.22;
    let target = a.onGround ? a.throttle * 150
      : 52 + a.throttle * 138 - a.tank * 0.16;
    if (a.scooping) target -= 34;
    const accel = (target - a.speedKt) * (a.onGround ? 0.24 : 0.17) / weight
      - Math.sin(WB.rad(a.pitch)) * 22;
    a.speedKt = WB.clamp(a.speedKt + accel * dt, 0, 215);

    /* Vertical: pitch flies the aeroplane, low speed lets it sink. */
    const liftKt = 68 + a.tank * 0.14;
    a.stall = !a.onGround && a.speedKt < liftKt;
    let vs = Math.sin(WB.rad(a.pitch)) * a.speedKt * 26;
    if (a.stall) vs -= (liftKt - a.speedKt) * 34;
    if (a.onGround) vs = 0;
    a.vsFpm = WB.lerp(a.vsFpm, vs, Math.min(1, dt * 2.4));
    a.altFt += a.vsFpm / 60 * dt;

    /* Lift off, or meet the ground. */
    if (a.onGround && a.speedKt > liftKt && a.pitch > 3.5) {
      a.onGround = false;
      a.altFt = Math.max(a.altFt, 4);
      events.push("takeoff");
    }
    if (!a.onGround && a.altFt <= 0) {
      a.altFt = 0;
      const sink = -a.vsFpm;
      if (sink > 950 || Math.abs(a.bank) > 24 || a.speedKt > 168) {
        a.crashed = true;
        events.push("crash");
      } else {
        a.onGround = true;
        a.vsFpm = 0;
        if (sink > 520) { a.hull -= 14; events.push("hard"); }
        events.push("touchdown");
      }
    }
    if (a.onGround) {
      a.altFt = 0;
      if (a.throttle < 0.08) a.speedKt = Math.max(0, a.speedKt - 22 * dt);
    }
    if (a.stall && !wasStall) events.push("stall");
    if (wasGround && !a.onGround && events.indexOf("takeoff") < 0) events.push("takeoff");

    /* Travel over the ground, pushed a little by the wind. */
    const f = forward(a);
    const ms = a.speedKt * 0.514;
    a.x += (f.x * ms + env.windX) * dt;
    a.z += (f.z * ms + env.windZ) * dt;
    a.x = WB.clamp(a.x, -WB.MAP - 400, WB.MAP + 400);
    a.z = WB.clamp(a.z, -WB.MAP - 400, WB.MAP + 400);
    a.altFt = Math.min(a.altFt, 6500);

    /* Fuel burns faster at full throttle. */
    if (a.fuel > 0) a.fuel = Math.max(0, a.fuel - (0.03 + a.throttle * 0.11) * dt);
    a.propAngle += dt * (6 + a.throttle * 46);
    return events;
  }

  return { fresh: fresh, update: update, forward: forward };
})();
