/* قهوة ونت - الكافيه 3D (three.js، محلي بالكامل) */
(function () {
  'use strict';

  var T = null;
  var renderer = null, scene = null, camera = null, canvas = null, canvasEl = null;
  var raycaster = null, ndc = null;
  var desks = null, monitors = null, screens = null, keyboards = null, chairs = null, chairBacks = null, cups = null, shadows = null;
  var bodies = null, heads = null, hair = null;
  var SHADOWS = true;
  var maxSeats = 19;
  var software = false;
  var dummy = null;
  var seats = [];              // {sec, idx, desk:{x,z}, chair:{x,z}}
  var seatByDeskInstance = []; // instanceId -> seat index
  var custs = {};              // key -> {phase, t, x, z, rot, shirt, skin, seat}
  var staff = [];              // {id, t, dir, ax,az,bx,bz, x,z,rot}
  var coins = [];              // {el, x,y,z, t}
  var opts = { getState: null, onSeat: null, onLocked: null };
  var running = false, raf = null, last = 0, visible = false;
  var roomGroup = null;
  var fps = 0, lastFpsAt = 0, framesSince = 0;
  var camAz = 0, dragging = false, dragStart = 0, dragX = 0;
  var fallbackShown = false;

  var PAL = {
    floor: 0xC08A56, wall: 0xF0E6D6, wallBand: 0x2F5D57,
    deskTop: 0x9C6A43,
    accent: 0x0E7C6B, accentLight: 0x63E0C8, dark: 0x232A31, chair: 0x2E6B60,
    counter: 0xF7F1E6,
    skin: [0xE8C39E, 0xD2A177, 0xB57C50, 0x8D5A34],
    hair: [0x2B211C, 0x14100E, 0xC69A5A, 0x7A3B25, 0x8E8B86],
    shirt: [0xE4572E, 0x2F7BE0, 0x7B4BE0, 0x1FA97E, 0xE8A317, 0xD6427E, 0x1B9AAA]
  };


  function st() { return opts.getState ? opts.getState() : null; }

  /* ---------------- تخطيط الكراسي ---------------- */
  function computeSeats() {
    var s = st();
    if (!s) return;
    var C = window.GAME_CONFIG;
    seats = [];
    var zones = [
      { id: 'pc', cols: 4, xs: [-5.15, -3.75, -2.35, -0.95], zs: [-3.45, -2.05], deskW: 1.15, kind: 'pc' },
      { id: 'console', cols: 3, xs: [1.05, 2.55, 4.05], zs: [-3.45, -2.05], deskW: 1.05, kind: 'console' },
      { id: 'snack', cols: 3, xs: [1.8, 3.2, 4.6], zs: [1.35], deskW: 1.3, kind: 'snack' },
      { id: 'vr', cols: 3, xs: [-5.0, -3.6, -2.2], zs: [1.35], deskW: 1.0, kind: 'vr' }
    ];
    zones.forEach(function (z) {
      if (!s.sections[z.id]) return;
      var sec = C.sections.filter(function (x) { return x.id === z.id; })[0];
      var count = (s.seats[z.id] || []).length;
      for (var i = 0; i < count; i++) {
        var col = i % z.cols, row = Math.floor(i / z.cols);
        var x = z.xs[col], zz = z.zs[row] || z.zs[0];
        seats.push({
          sec: z.id, idx: i, kind: z.kind, deskW: z.deskW,
          desk: { x: x, z: zz },
          chair: { x: x, z: zz + (z.kind === 'snack' ? 0.72 : 0.68) },
          lvl: (s.seats[z.id][i].lvl || 1), maxSeats: sec.maxSeats
        });
      }
    });
  }

  /* ---------------- بناء المشهد ---------------- */
  function makeInstanced(geo, mat, count) {
    var m = new T.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    var zero = new T.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    for (var i = 0; i < count; i++) m.setMatrixAt(i, zero);
    m.instanceMatrix.needsUpdate = true;
    return m;
  }

  function woodTexture() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    var g = cv.getContext('2d');
    for (var i = 0; i < 4; i++) {
      g.fillStyle = (i % 2) ? '#B9834F' : '#C48F5C';
      g.fillRect(0, i * 32, 128, 32);
      g.fillStyle = 'rgba(84,54,28,0.35)';
      g.fillRect(0, i * 32, 128, 2);
    }
    for (var j = 0; j < 46; j++) {
      g.fillStyle = 'rgba(110,72,36,' + (0.03 + Math.random() * 0.06).toFixed(3) + ')';
      g.fillRect(Math.random() * 128, Math.random() * 128, 18 + Math.random() * 46, 1);
    }
    var t = new T.CanvasTexture(cv);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(4, 4);
    t.anisotropy = 2;
    return t;
  }

  function buildRoom() {
    if (roomGroup) { scene.remove(roomGroup); }
    roomGroup = new T.Group();

    var floorGeo = new T.PlaneGeometry(13.5, 13.5);
    var floor = new T.Mesh(floorGeo, new T.MeshLambertMaterial({ color: 0xFFFFFF, map: woodTexture() }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -1.2);
    floor.receiveShadow = SHADOWS;
    roomGroup.add(floor);


    var wallMat = new T.MeshLambertMaterial({ color: PAL.wall });
    var bandMat = new T.MeshLambertMaterial({ color: PAL.wallBand });
    var back = new T.Mesh(new T.PlaneGeometry(12, 3.2), wallMat);
    back.position.set(0, 1.6, -4.5);
    roomGroup.add(back);

    var left = new T.Mesh(new T.PlaneGeometry(9, 3.2), wallMat);
    left.rotation.y = Math.PI / 2; left.position.set(-6, 1.6, 0);
    roomGroup.add(left);
    // شريط لون على الحيطة الورا
    var bandB = new T.Mesh(new T.PlaneGeometry(12, 0.34), bandMat);
    bandB.position.set(0, 0.17, -4.48);
    roomGroup.add(bandB);
    var bandL = new T.Mesh(new T.PlaneGeometry(9, 0.34), bandMat);
    bandL.rotation.y = Math.PI / 2; bandL.position.set(-5.98, 0.17, 0);
    roomGroup.add(bandL);
    var bandR = new T.Mesh(new T.PlaneGeometry(9, 0.34), bandMat);
    bandR.rotation.y = -Math.PI / 2; bandR.position.set(5.98, 0.17, 0);
    roomGroup.add(bandR);

    var right = new T.Mesh(new T.PlaneGeometry(9, 3.2), wallMat);
    right.rotation.y = -Math.PI / 2; right.position.set(6, 1.6, 0);
    roomGroup.add(right);

    // حيطة قصيرة قدام مع باب في النص
    var frontMat = new T.MeshLambertMaterial({ color: PAL.wall });
    var fl = new T.Mesh(new T.BoxGeometry(4.6, 0.55, 0.12), frontMat);
    fl.position.set(-3.7, 0.275, 4.44);
    roomGroup.add(fl);
    var fr = new T.Mesh(new T.BoxGeometry(4.6, 0.55, 0.12), frontMat);
    fr.position.set(3.7, 0.275, 4.44);
    roomGroup.add(fr);

    // شباك على الحيطة اللي ورا
    var winMat = new T.MeshLambertMaterial({ color: 0x9FD8EA });
    var win = new T.Mesh(new T.PlaneGeometry(3.4, 1.5), winMat);
    win.position.set(-3.4, 1.9, -4.47);
    roomGroup.add(win);
    var frameMat = new T.MeshLambertMaterial({ color: PAL.accent });
    [[-5.1, 1.9, 0.06, 1.6], [-1.7, 1.9, 0.06, 1.6]].forEach(function (p) {
      var f = new T.Mesh(new T.BoxGeometry(p[2], p[3], 0.05), frameMat);
      f.position.set(p[0], p[1], -4.44);
      roomGroup.add(f);
    });

    // لافتة (نص مرسوم محلياً)
    var signTex = makeTextTexture('قهوة ونت', 512, 160, '#0E7C6B', 'rgba(255,255,255,0)');
    var sign = new T.Mesh(new T.PlaneGeometry(2.9, 0.9), new T.MeshBasicMaterial({ map: signTex, transparent: true }));
    sign.position.set(3.2, 2.15, -4.46);
    roomGroup.add(sign);

    // باب
    var doorMat = new T.MeshLambertMaterial({ color: 0x6B4A2F });
    [[-0.85, 0], [0.85, 0]].forEach(function (p) {
      var post = new T.Mesh(new T.BoxGeometry(0.09, 1.9, 0.09), doorMat);
      post.position.set(p[0], 0.95, 4.4);
      roomGroup.add(post);
    });
    var lintel = new T.Mesh(new T.BoxGeometry(1.8, 0.09, 0.09), doorMat);
    lintel.position.set(0, 1.9, 4.4);
    roomGroup.add(lintel);
    var mat = new T.Mesh(new T.PlaneGeometry(1.6, 0.7), new T.MeshLambertMaterial({ color: 0x1E4E48 }));
    mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.012, 4.0);
    roomGroup.add(mat);

    scene.add(roomGroup);
    buildProps();
  }

  var propsGroup = null;
  function lockTexture() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    var g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(14,124,107,0.7)';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(64, 54, 22, Math.PI, 0);
    g.stroke();
    g.fillStyle = 'rgba(14,124,107,0.7)';
    g.beginPath();
    g.roundRect ? g.roundRect(34, 54, 60, 48, 8) : g.rect(34, 54, 60, 48);
    g.fill();
    var t = new T.CanvasTexture(cv);
    t.anisotropy = 2;
    return t;
  }
  function buildProps() {
    if (propsGroup) { scene.remove(propsGroup); propsGroup = null; }
    propsGroup = new T.Group();
    var s = st();
    if (s) {
      var spots = {
        console: { x: 3.0, z: -2.7, w: 4.4, d: 2.0 },
        snack: { x: 3.2, z: 1.9, w: 4.2, d: 1.4 },
        vr: { x: -3.6, z: 1.6, w: 4.0, d: 1.4 }
      };
      // كاونتر السناكس يظهر لما القسم يتفتح
      if (s.sections.snack) {
        var counter = new T.Mesh(new T.BoxGeometry(4.2, 0.95, 0.45), new T.MeshLambertMaterial({ color: PAL.counter }));
        counter.position.set(3.2, 0.475, 0.75);
        propsGroup.add(counter);
        var counterTop = new T.Mesh(new T.BoxGeometry(4.2, 0.07, 0.5), new T.MeshLambertMaterial({ color: PAL.accent }));
        counterTop.position.set(3.2, 0.98, 0.75);
        propsGroup.add(counterTop);
      }
      var lockTex = lockTexture();
      Object.keys(spots).forEach(function (id) {
        if (s.sections[id]) return;
        var sp = spots[id];
        var tint = new T.Mesh(new T.PlaneGeometry(sp.w, sp.d), new T.MeshBasicMaterial({ color: 0xD9E5E1, transparent: true, opacity: 0.55, depthWrite: false }));
        tint.rotation.x = -Math.PI / 2;
        tint.position.set(sp.x, 0.012, sp.z);
        propsGroup.add(tint);
        var lock = new T.Mesh(new T.PlaneGeometry(1.05, 1.05), new T.MeshBasicMaterial({ map: lockTex, transparent: true, depthWrite: false }));
        lock.rotation.x = -Math.PI / 2;
        lock.position.set(sp.x, 0.03, sp.z);
        propsGroup.add(lock);
      });
    }
    scene.add(propsGroup);
  }

  function makeTextTexture(text, w, h, color, bg) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c = cv.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.font = '800 ' + Math.round(h * 0.6) + 'px -apple-system, "Segoe UI", Roboto, "Noto Kufi Arabic", Tahoma, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + h * 0.03);
    var tex = new T.CanvasTexture(cv);
    tex.anisotropy = 1;
    return tex;
  }

  function buildSeats() {
    computeSeats();
    buildProps();
    var C = window.GAME_CONFIG;
    maxSeats = 19;
    if (!desks) {
      var deskGeo = new T.BoxGeometry(1, 0.72, 0.6);
      var monGeo = new T.BoxGeometry(0.5, 0.32, 0.05);
      var scrGeo = new T.PlaneGeometry(0.42, 0.25);
      var kbGeo = new T.BoxGeometry(0.36, 0.03, 0.13);
      var chairGeo = new T.BoxGeometry(0.44, 0.07, 0.44);
      var chairBackGeo = new T.BoxGeometry(0.44, 0.42, 0.07);
      var cupGeo = new T.CylinderGeometry(0.07, 0.055, 0.12, 8);
      var shadowGeo = new T.CircleGeometry(0.34, 10);

      desks = makeInstanced(deskGeo, new T.MeshLambertMaterial({ color: PAL.deskTop }), maxSeats);
      monitors = makeInstanced(monGeo, new T.MeshLambertMaterial({ color: PAL.dark }), maxSeats);
      screens = makeInstanced(scrGeo, new T.MeshBasicMaterial({ color: PAL.accentLight }), maxSeats);
      keyboards = makeInstanced(kbGeo, new T.MeshLambertMaterial({ color: 0x30383F }), maxSeats);
      chairs = makeInstanced(chairGeo, new T.MeshLambertMaterial({ color: PAL.chair }), maxSeats);
      chairBacks = makeInstanced(chairBackGeo, new T.MeshLambertMaterial({ color: PAL.chair }), maxSeats);
      cups = makeInstanced(cupGeo, new T.MeshLambertMaterial({ color: 0xE6A96B }), 6);
      shadows = makeInstanced(shadowGeo, new T.MeshBasicMaterial({ color: 0x14100C, transparent: true, opacity: 0.22 }), maxSeats + 24);

      [desks, monitors, screens, keyboards, chairs, chairBacks, cups, shadows].forEach(function (m) { scene.add(m); });
      screens.renderOrder = 1;
    }

    var zero = new T.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    for (var i = 0; i < 19; i++) {
      desks.setMatrixAt(i, zero); monitors.setMatrixAt(i, zero); screens.setMatrixAt(i, zero);
      keyboards.setMatrixAt(i, zero); chairs.setMatrixAt(i, zero); chairBacks.setMatrixAt(i, zero);
      cups.setMatrixAt(i % 6, zero);
    }
    for (var k = 0; k < (maxSeats + 24); k++) shadows.setMatrixAt(k, zero);

    seatByDeskInstance = [];
    seats.forEach(function (seat, n) {
      var lvlK = 1 + Math.min(0.32, (seat.lvl - 1) * 0.025);
      // مكتب
      dummy.position.set(seat.desk.x, 0.36, seat.desk.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(seat.deskW, 1, 1);
      dummy.updateMatrix();
      desks.setMatrixAt(n, dummy.matrix);
      seatByDeskInstance[n] = n;

      if (seat.kind === 'snack') {
        dummy.position.set(seat.desk.x, 0.8, seat.desk.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        cups.setMatrixAt(n % 6, dummy.matrix);
      } else {
        // شاشة على المكتب
        dummy.position.set(seat.desk.x, 0.72 + 0.16 * lvlK, seat.desk.z - 0.1);
        dummy.scale.set(lvlK, lvlK, 1);
        dummy.updateMatrix();
        monitors.setMatrixAt(n, dummy.matrix);

        dummy.position.set(seat.desk.x, 0.72 + 0.16 * lvlK, seat.desk.z - 0.07);
        dummy.scale.set(lvlK, lvlK, 1);
        dummy.updateMatrix();
        screens.setMatrixAt(n, dummy.matrix);

        dummy.position.set(seat.desk.x, 0.735, seat.desk.z + 0.2);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        keyboards.setMatrixAt(n, dummy.matrix);
      }

      // كرسي
      dummy.position.set(seat.chair.x, 0.42, seat.chair.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      chairs.setMatrixAt(n, dummy.matrix);

      dummy.position.set(seat.chair.x, 0.62, seat.chair.z + 0.2);
      dummy.updateMatrix();
      chairBacks.setMatrixAt(n, dummy.matrix);

      dummy.position.set(seat.desk.x, 0.005, seat.desk.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1.6, 1.2, 1);
      dummy.updateMatrix();
      shadows.setMatrixAt(n, dummy.matrix);
    });

    // لون الشاشة حسب المستوى
    for (var j = 0; j < 19; j++) {
      if (j < seats.length) {
        var t = Math.min(1, (seats[j].lvl - 1) / 13);
        var col = new T.Color(0x9FE3D6).lerp(new T.Color(0x0B6A5B), t);
        screens.setColorAt(j, col);
      } else {
        screens.setColorAt(j, new T.Color(0x9FE3D6));
      }
    }
    if (screens.instanceColor) screens.instanceColor.needsUpdate = true;

    [desks, monitors, screens, keyboards, chairs, chairBacks, cups, shadows].forEach(function (m) {
      m.instanceMatrix.needsUpdate = true;
    });
    if (SHADOWS) {
      [desks, chairs, chairBacks, monitors, cups].forEach(function (m) { m.castShadow = true; });
    }
  }

  function buildCustomers() {
    if (bodies) return;
    var bodyGeo = new T.CylinderGeometry(0.21, 0.27, 1.0, 8);
    var headGeo = new T.SphereGeometry(0.17, 10, 8);
    var hairGeo = new T.SphereGeometry(0.183, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    bodies = makeInstanced(bodyGeo, new T.MeshLambertMaterial({ color: 0xFFFFFF }), 24);
    heads = makeInstanced(headGeo, new T.MeshLambertMaterial({ color: 0xFFFFFF }), 24);
    hair = makeInstanced(hairGeo, new T.MeshLambertMaterial({ color: 0xFFFFFF }), 24);
    scene.add(bodies); scene.add(heads); scene.add(hair);
    if (SHADOWS) { bodies.castShadow = true; heads.castShadow = true; hair.castShadow = true; }
  }

  /* ---------------- الحركة ---------------- */
  function key(seat) { return seat.sec + '-' + seat.idx; }

  function updateCustomers(dt) {
    var s = st();
    if (!s) return;
    var live = {};
    seats.forEach(function (seat) {
      var data = s.seats[seat.sec] && s.seats[seat.sec][seat.idx];
      if (!data) return;
      var k = key(seat);
      var occupied = (data.prog || 0) > 0.001;
      var c = custs[k];
      if (!c) {
        if (!occupied) return;
        var h = (seat.idx * 47 + seat.sec.length * 31) % 360;
        c = custs[k] = {
          phase: 'in', t: 0, x: 0, z: 4.15, rot: Math.PI,
          shirt: PAL.shirt[(h >> 2) % PAL.shirt.length], skin: PAL.skin[h % PAL.skin.length],
          hair: PAL.hair[(h >> 5) % PAL.hair.length],
          seat: seat, speed: 0.9 + ((seat.idx * 13) % 5) * 0.07
        };
      }
      live[k] = c;
      if (c.phase === 'in') {
        c.t += dt / c.speed;
        var p = pathPoint(seat, Math.min(1, c.t));
        c.x = p.x; c.z = p.z;
        c.rot = Math.atan2(p.dx, p.dz);
        if (c.t >= 1) { c.phase = 'sit'; c.t = 0; c.x = seat.chair.x; c.z = seat.chair.z; c.rot = Math.PI; }
      } else if (c.phase === 'sit') {
        if (!occupied) { c.phase = 'out'; c.t = 0; }
      } else {
        c.t += dt / c.speed;
        var q = pathPoint(seat, Math.max(0, 1 - c.t));
        c.x = q.x; c.z = q.z;
        c.rot = Math.atan2(-q.dx, -q.dz);
        if (c.t >= 1) delete custs[k];
      }
    });
    Object.keys(custs).forEach(function (k) { if (!live[k]) delete custs[k]; });
  }

  function pathPoint(seat, t) {
    var door = { x: 0, z: 4.15 }, wp = { x: 0, z: 0.9 };
    var tx, tz, px, pz;
    if (t < 0.42) {
      var k1 = t / 0.42;
      px = door.x + (wp.x - door.x) * k1;
      pz = door.z + (wp.z - door.z) * k1;
      tx = wp.x - door.x; tz = wp.z - door.z;
    } else {
      var k2 = (t - 0.42) / 0.58;
      px = wp.x + (seat.chair.x - wp.x) * k2;
      pz = wp.z + (seat.chair.z - wp.z) * k2;
      tx = seat.chair.x - wp.x; tz = seat.chair.z - wp.z;
    }
    return { x: px, z: pz, dx: tx, dz: tz };
  }

  function updateStaff(dt) {
    var s = st();
    if (!s) return;
    var want = [];
    if ((s.staff.helper || 0) > 0) want.push({ id: 'helper', a: [-2.4, 0.6], b: [0.6, 0.6] });
    if ((s.staff.waiter || 0) > 0) want.push({ id: 'waiter', a: [1.2, 2.5], b: [4.4, 2.5] });
    if ((s.staff.tech || 0) > 0) want.push({ id: 'tech', a: [4.6, 0.2], b: [1.0, -0.4] });
    want.forEach(function (w, i) {
      var cur = null;
      for (var j = 0; j < staff.length; j++) if (staff[j].id === w.id) cur = staff[j];
      if (!cur) { cur = { id: w.id, t: i * 0.35, dir: 1, a: w.a, b: w.b, x: w.a[0], z: w.a[1], rot: 0 }; staff.push(cur); }
      cur.t += dt * 0.09 * cur.dir;
      if (cur.t > 1) { cur.t = 1; cur.dir = -1; }
      if (cur.t < 0) { cur.t = 0; cur.dir = 1; }
      var nx = cur.a[0] + (cur.b[0] - cur.a[0]) * cur.t;
      var nz = cur.a[1] + (cur.b[1] - cur.a[1]) * cur.t;
      cur.rot = Math.atan2(nx - cur.x, nz - cur.z);
      cur.x = nx; cur.z = nz;
    });
    staff = staff.filter(function (x) { return want.some(function (w) { return w.id === x.id; }); });
  }

  function drawPeople() {
    var i = 0;
    var list = [];
    Object.keys(custs).forEach(function (k) {
      var c = custs[k];
      list.push({ x: c.x, z: c.z, rot: c.rot, shirt: c.shirt, skin: c.skin, hair: c.hair, sit: c.phase === 'sit' });
    });
    staff.forEach(function (w) {
      list.push({ x: w.x, z: w.z, rot: w.rot, shirt: PAL.accent, skin: 0xD2A177, hair: PAL.hair[0], sit: false });
    });
    var maxP = Math.min(list.length, 24);
    for (i = 0; i < maxP; i++) {
      var p = list[i];
      var sit = p.sit;
      var by = sit ? 0.45 : 0.5;
      var sy = sit ? 0.6 : 1;
      dummy.rotation.set(0, p.rot || 0, 0);
      dummy.position.set(p.x, by, p.z);
      dummy.scale.set(1, sy, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      bodies.setColorAt(i, new T.Color(p.shirt));

      var hy = by + 0.5 * sy + 0.13;
      dummy.position.set(p.x, hy, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
      heads.setColorAt(i, new T.Color(p.skin));

      dummy.position.set(p.x, hy + 0.02, p.z);
      dummy.updateMatrix();
      hair.setMatrixAt(i, dummy.matrix);
      hair.setColorAt(i, new T.Color(p.hair || PAL.hair[0]));

      dummy.position.set(p.x, 0.008, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(0.85, 0.85, 1);
      dummy.updateMatrix();
      shadows.setMatrixAt(maxSeats + i, dummy.matrix);
    }
    var zero = new T.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    for (var j = maxP; j < 24; j++) {
      bodies.setMatrixAt(j, zero); heads.setMatrixAt(j, zero); hair.setMatrixAt(j, zero);
      shadows.setMatrixAt(maxSeats + j, zero);
    }
    bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true; hair.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    if (hair.instanceColor) hair.instanceColor.needsUpdate = true;
  }

  /* ---------------- العملات ---------------- */
  function coin(sec, idx, amount) {
    var seat = null;
    for (var i = 0; i < seats.length; i++) if (seats[i].sec === sec && seats[i].idx === idx) { seat = seats[i]; break; }
    if (!seat || !canvas) return;
    var el = document.createElement('div');
    el.className = 'coin3d';
    el.textContent = '+' + fmtShort(amount);
    canvas.parentNode.appendChild(el);
    coins.push({ el: el, x: seat.chair.x, y: 1.5, z: seat.chair.z, t: 0 });
    if (coins.length > 6) { var old = coins.shift(); if (old.el.parentNode) old.el.parentNode.removeChild(old.el); }
  }

  function updateCoins(dt) {
    for (var i = coins.length - 1; i >= 0; i--) {
      var k = coins[i];
      k.t += dt;
      if (k.t > 0.9) { if (k.el.parentNode) k.el.parentNode.removeChild(k.el); coins.splice(i, 1); continue; }
      var p = k.t / 0.9;
      var v = new T.Vector3(k.x, k.y + p * 0.55, k.z).project(camera);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      var x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      k.el.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      k.el.style.opacity = String(p < 0.15 ? p / 0.15 : 1 - Math.max(0, (p - 0.6) / 0.4));
    }
  }

  function fmtShort(n) {
    if (n < 1e6) return Math.floor(n).toLocaleString('en-US');
    if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 2 : 1).replace(/\.0+$/, '') + ' مليون';
    return (n / 1e9).toFixed(2).replace(/\.0+$/, '') + ' مليار';
  }

  /* ---------------- الحلقة ---------------- */
  function frame(ts) {
    if (!running) return;
    var now = ts || performance.now();
    var dt = Math.min(0.06, (now - last) / 1000) || 0.016;
    last = now;

    updateCustomers(dt);
    updateStaff(dt);
    drawPeople();
    updateCoins(dt);
    updateCamera();
    renderer.render(scene, camera);

    framesSince++;
    if (now - lastFpsAt > 500) {
      fps = Math.round((framesSince * 1000) / (now - lastFpsAt));
      framesSince = 0; lastFpsAt = now;
    }
    raf = requestAnimationFrame(frame);
  }

  function updateCamera() {
    var r = 9.9;
    camera.position.set(Math.sin(camAz) * r * 0.8, 6.9, Math.cos(camAz) * r);
    camera.lookAt(0, 0.0, 1.05);
  }

  function resize() {
    if (!renderer || !canvas) return;
    var host = canvas.parentNode;
    var w = host.clientWidth || 360;
    var h = host.clientHeight > 80 ? host.clientHeight : Math.round(w * 0.78);
    renderer.setPixelRatio(Math.min(software ? 1 : 1.5, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /* ---------------- اللمس ---------------- */
  function pick(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObject(desks, false);
    if (hits.length) {
      var id = hits[0].instanceId;
      if (id !== undefined && seatByDeskInstance[id] !== undefined) {
        var seat = seats[seatByDeskInstance[id]];
        if (seat) return { type: 'seat', sec: seat.sec, idx: seat.idx };
      }
    }
    // الأقسام المقفولة: مربع وهمي على الأرض
    var s = st();
    if (s) {
      var locked = [{ id: 'console', x: 3.0, z: -2.8, w: 5.4, d: 2.4 }, { id: 'snack', x: 3.2, z: 1.4, w: 4.4, d: 1.6 }, { id: 'vr', x: -3.6, z: 1.4, w: 4.4, d: 1.6 }];
      for (var i = 0; i < locked.length; i++) {
        var L = locked[i];
        if (s.sections[L.id]) continue;
        var p = new T.Vector3(L.x, 0.35, L.z).project(camera);
        var sx = (p.x * 0.5 + 0.5) * r.width, sy = (-p.y * 0.5 + 0.5) * r.height;
        if (Math.abs(clientX - r.left - sx) < r.width * 0.22 && Math.abs(clientY - r.top - sy) < r.height * 0.12) {
          return { type: 'locked', sec: L.id };
        }
      }
    }
    return null;
  }

  function onDown(ev) {
    dragging = true; dragStart = performance.now(); dragX = ev.clientX;
  }
  function onUp(ev) {
    if (!dragging) return;
    dragging = false;
    var moved = Math.abs(ev.clientX - dragX);
    var quick = performance.now() - dragStart < 600;
    if (moved < 12 && quick) {
      var hit = pick(ev.clientX, ev.clientY);
      if (!hit) return;
      if (hit.type === 'seat' && opts.onSeat) opts.onSeat(hit.sec, hit.idx);
      else if (hit.type === 'locked' && opts.onLocked) opts.onLocked(hit.sec);
    }
  }
  function onMove(ev) {
    if (!dragging) return;
    var dx = ev.clientX - dragX;
    if (Math.abs(dx) > 12) {
      camAz = Math.max(-0.5, Math.min(0.5, camAz + dx * 0.0022));
      dragX = ev.clientX;
    }
  }

  /* ---------------- واجهة ---------------- */
  function attach(el) {
    if (!T) { canvas = el; return; }
    if (renderer && el !== canvasEl) {
      // الرسم بيتعمل مرة واحدة: رجّع نفس الكانفس مكان الجديد بدل ما نعمل واحد تاني
      if (el.parentNode) el.parentNode.replaceChild(canvasEl, el);
      canvas = canvasEl;
      buildSeats();
      resize();
      requestAnimationFrame(resize);
      return;
    }
    canvas = el;
    canvasEl = el;
    if (!renderer) {
      try {
        renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      } catch (e) {
        showFallback('المتصفح ده مش قادر يشغّل WebGL، فالمشهد ثلاثي الأبعاد مش متاح. باقي اللعبة شغالة عادي.');
        return;
      }
      renderer.setClearColor(0xE9DFCF, 1);
      scene = new T.Scene();
      scene.background = new T.Color(0xE9DFCF);
      camera = new T.PerspectiveCamera(46, 1, 0.1, 60);
      raycaster = new T.Raycaster();
      ndc = new T.Vector2();
      dummy = new T.Object3D();

      scene.add(new T.AmbientLight(0xFFF6E8, 1.05));
      scene.add(new T.HemisphereLight(0xFFF1DC, 0x7A5A3C, 0.7));
      var dir = new T.DirectionalLight(0xFFF2DC, 1.25);
      dir.position.set(4.5, 9, 6.5);
      scene.add(dir);
      var fill = new T.DirectionalLight(0xBFE6F0, 0.45);
      fill.position.set(-6, 5, -4);
      scene.add(fill);
      try {
        var gl = renderer.getContext();
        var dbg = gl.getExtension('WEBGL_debug_renderer_info');
        var name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
        if (/swiftshader|software|basic render|llvmpipe/i.test(name)) { SHADOWS = false; software = true; }
      } catch (e) { }
      if (SHADOWS) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFShadowMap;
        dir.castShadow = true;
        dir.shadow.mapSize.set(1024, 1024);
        dir.shadow.camera.left = -8; dir.shadow.camera.right = 8;
        dir.shadow.camera.top = 9; dir.shadow.camera.bottom = -6;
        dir.shadow.camera.near = 0.5; dir.shadow.camera.far = 32;
        dir.shadow.bias = -0.0012;
        dir.shadow.normalBias = 0.02;
      }

      buildRoom();
      buildCustomers();

      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointercancel', function () { dragging = false; });
    }
    buildSeats();
    resize();
    requestAnimationFrame(resize);
  }

  var startAt = 0;
  function dropShadows() {
    if (!SHADOWS) return;
    SHADOWS = false;
    software = true;
    if (renderer) {
      renderer.shadowMap.enabled = false;
      [desks, chairs, chairBacks, monitors, cups, bodies, heads, hair].forEach(function (m) {
        if (m) { m.castShadow = false; m.material.needsUpdate = true; }
      });
    }
  }

  function showFallback(msg) {
    var host = canvas && canvas.parentNode;
    if (!host) return;
    fallbackShown = true;
    var d = host.querySelector('.scenemsg');
    if (!d) { d = document.createElement('div'); d.className = 'scenemsg'; host.appendChild(d); }
    d.innerHTML = '<div class="scenemsgbox"><p>' +
      (msg || 'المشهد ثلاثي الأبعاد مش شغال على المتصفح ده، بس كل حاجة تانية شغالة: المحل والتطوير والفريق.') +
      '</p><button type="button" class="btn ghost scenebtn" data-act="retry3d">جرّب تشغيل المشهد تاني</button></div>';
  }

  function clearFallback() {
    fallbackShown = false;
    var host = canvas && canvas.parentNode;
    if (!host) return;
    var d = host.querySelector('.scenemsg');
    if (d && d.parentNode) d.parentNode.removeChild(d);
  }

  function rebuild() {
    if (!renderer) return;
    buildSeats();
  }

  function start() {
    if (!renderer || running) return;
    running = true;
    startAt = performance.now();
    last = performance.now();
    lastFpsAt = last;
    framesSince = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (visible) start();
  });

  window.Cafe3D = {
    init: function (o) { opts = o || opts; },
    ready: function () { return !!renderer; },
    attach: attach,
    rebuild: rebuild,
    resize: function () { resize(); },
    start: function () { visible = true; start(); },
    stop: function () { visible = false; stop(); },
    coin: coin,
    fail: showFallback,
    clearFail: clearFallback,
    screenOf: function (sec, idx) {
      if (!canvas || !camera) return null;
      for (var i = 0; i < seats.length; i++) {
        if (seats[i].sec === sec && seats[i].idx === idx) {
          var r = canvas.getBoundingClientRect();
          var v = new T.Vector3(seats[i].desk.x, 0.5, seats[i].desk.z).project(camera);
          return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
        }
      }
      return null;
    },
    stats: function () {
      return {
        fps: fps,
        calls: renderer ? renderer.info.render.calls : 0,
        tris: renderer ? renderer.info.render.triangles : 0,
        customers: Object.keys(custs).length,
        staff: staff.length,
        seats: seats.length,
        dpr: renderer ? renderer.getPixelRatio() : 0
      };
    },
    setThree: function (x) { T = x; }
  };

  window.addEventListener('three-ready', function () {
    if (window.THREE) { T = window.THREE; if (canvas) attach(canvas); }
  });
})();
