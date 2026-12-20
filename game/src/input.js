"use strict";
/* Keyboard and mouse input. Keys are tracked as a set; one-shot
   presses (drop, pause, restart, mute, mission pick) queue events. */
WB.Input = (function () {
  const down = {};
  const pressed = [];
  const mouse = { x: 640, y: 360, active: false, down: false };

  window.addEventListener("keydown", function (e) {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) >= 0) e.preventDefault();
    if (!down[k]) pressed.push(k);
    down[k] = true;
  });
  window.addEventListener("keyup", function (e) { down[e.key.toLowerCase()] = false; });
  window.addEventListener("blur", function () {
    for (const k in down) down[k] = false;
    mouse.down = false;
  });

  function attachMouse(canvas) {
    function pos(e) {
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width * WB.W;
      mouse.y = (e.clientY - r.top) / r.height * WB.H;
    }
    canvas.addEventListener("mousemove", function (e) { pos(e); mouse.active = true; });
    canvas.addEventListener("mousedown", function (e) { pos(e); mouse.down = true; mouse.active = true; });
    window.addEventListener("mouseup", function () { mouse.down = false; });
    canvas.addEventListener("mouseleave", function () { mouse.active = false; mouse.down = false; });
  }

  function axis(negKeys, posKeys) {
    let v = 0;
    for (const k of negKeys) if (down[k]) v -= 1;
    for (const k of posKeys) if (down[k]) v += 1;
    return WB.clamp(v, -1, 1);
  }

  return {
    mouse: mouse,
    attachMouse: attachMouse,
    /* -1 left .. +1 right */
    bankAxis: function () { return axis(["arrowleft", "a"], ["arrowright", "d"]); },
    /* +1 nose up (Up/W), -1 nose down */
    pitchAxis: function () { return axis(["arrowdown", "s"], ["arrowup", "w"]); },
    /* +1 more throttle (E / Shift / +), -1 less (Q / Ctrl / -) */
    throttleAxis: function () {
      return axis(["q", "control", "-"], ["e", "shift", "+", "="]);
    },
    takePressed: function () {
      const out = pressed.slice();
      pressed.length = 0;
      return out;
    },
    isDown: function (k) { return !!down[k]; }
  };
})();
