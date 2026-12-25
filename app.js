/* قهوة ونت - اللعبة */
(function () {
  'use strict';

  var C = window.GAME_CONFIG;
  var E = window.GAME_ECON;

  /* ================= الحالة ================= */
  function newState() {
    return {
      v: 1,
      cash: 0,
      totalEarned: 0,
      sections: { pc: true, console: false, snack: false, vr: false },
      seats: { pc: [{ lvl: 1, prog: 0 }], console: [], snack: [], vr: [] },
      upgrades: {},
      staff: {},
      stats: { sessions: 0, offlineClaims: 0 },
      goalsDone: [],
      won: false,
      lastSave: Date.now(),
      lastSeen: Date.now(),
      pending: { amount: 0, secs: 0 }
    };
  }

  var state = newState();
  var ui = { tab: 'cafe', sheet: null, dirty: true, lastSheetUpdate: 0, lastGoalUpdate: 0, lastStatsUpdate: 0 };
  var lastTick = Date.now();
  var lastSave = Date.now();
  var storageOK = true;

  function byId(id) { return document.getElementById(id); }

  /* ================= تخزين ================= */
  function load() {
    try {
      var raw = localStorage.getItem(C.saveKey);
      if (!raw) return false;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return false;
      var fresh = newState();
      state = Object.assign(fresh, s);
      state.sections = Object.assign(fresh.sections, s.sections || {});
      state.seats = Object.assign(fresh.seats, s.seats || {});
      state.upgrades = s.upgrades || {};
      state.staff = s.staff || {};
      state.stats = Object.assign(fresh.stats, s.stats || {});
      state.goalsDone = s.goalsDone || [];
      C.sections.forEach(function (sec) {
        if (!Array.isArray(state.seats[sec.id])) state.seats[sec.id] = [];
      });
      // ترحيل آمن من v1: الحفظ القديم فيه lastSave بس ومفيش lastSeen ولا pending
      if (s.lastSeen === undefined || !isFinite(s.lastSeen)) {
        state.lastSeen = isFinite(s.lastSave) ? s.lastSave : Date.now();
      }
      if (!state.pending || typeof state.pending !== 'object') state.pending = { amount: 0, secs: 0 };
      state.pending.amount = isFinite(state.pending.amount) && state.pending.amount > 0 ? state.pending.amount : 0;
      state.pending.secs = isFinite(state.pending.secs) && state.pending.secs > 0 ? state.pending.secs : 0;
      return true;
    } catch (err) {
      return false;
    }
  }

  function save() {
    state.lastSave = Date.now();
    state.lastSeen = state.lastSave;
    lastSave = state.lastSave;
    if (!storageOK) return;
    try {
      localStorage.setItem(C.saveKey, JSON.stringify(state));
    } catch (err) {
      storageOK = false;
      showSaveBanner();
      toast('مش قادر أحفظ التقدم على التليفون', 'bad');
    }
  }

  function showSaveBanner() {
    var b = byId('savebanner');
    if (!b) return;
    b.hidden = false;
  }

  /* ================= أرقام ================= */
  function fmt(n) {
    if (!isFinite(n)) n = 0;
    if (n < 0) n = 0;
    if (n < 10) {
      var small = Math.round(n * 100) / 100;
      return String(small);
    }
    if (n < 1e6) return Math.floor(n).toLocaleString('en-US');
    if (n < 1e9) return trim((n / 1e6).toFixed(n < 1e7 ? 2 : 1)) + ' مليون';
    return trim((n / 1e9).toFixed(2)) + ' مليار';
  }
  function trim(s) { return s.replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1'); }
  function num(n) { return '<span dir="ltr">' + fmt(n) + '</span>'; }
  function ratio(a, b) { return '<span dir="ltr">' + a + '/' + b + '</span>'; }
  function ltrNums(str) {
    return String(str).replace(/([+\-]?\d+(?:[.,]\d+)?\s*%?)/g, '<span dir="ltr">$1</span>');
  }
  function money(n) { return '<span dir="ltr">' + fmt(n) + '</span> جنيه'; }

  function secById(id) {
    for (var i = 0; i < C.sections.length; i++) if (C.sections[i].id === id) return C.sections[i];
    return null;
  }
  function upById(id) {
    for (var i = 0; i < C.upgrades.length; i++) if (C.upgrades[i].id === id) return C.upgrades[i];
    return null;
  }
  function staffById(id) {
    for (var i = 0; i < C.staff.length; i++) if (C.staff[i].id === id) return C.staff[i];
    return null;
  }

  /* ================= أيقونات ================= */
  var ICON = {
    pc: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"></rect><path d="M9 20h6M12 16v4"></path></svg>',
    console: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7" width="19" height="10" rx="4"></rect><circle cx="8" cy="12" r="1.4"></circle><circle cx="16.5" cy="10.6" r="1.2"></circle><circle cx="16.5" cy="13.4" r="1.2"></circle></svg>',
    snack: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"></path><path d="M16 9h1.6a2.2 2.2 0 0 1 0 4.4H16"></path><path d="M6.5 4.5c.5-.6.5-1.1 0-1.7M9.8 4.5c.5-.6.5-1.1 0-1.7"></path></svg>',
    vr: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5A2.5 2.5 0 0 1 5.5 7h13A2.5 2.5 0 0 1 21 9.5v4a2.5 2.5 0 0 1-2.5 2.5h-2.2a2 2 0 0 1-1.6-.8l-.9-1.2a1.6 1.6 0 0 0-2.6 0l-.9 1.2a2 2 0 0 1-1.6.8H5.5A2.5 2.5 0 0 1 3 13.5v-4z"></path><circle cx="8" cy="11" r="1.3"></circle><circle cx="16" cy="11" r="1.3"></circle></svg>',
    up: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V6"></path><path d="M6.5 11.5L12 6l5.5 5.5"></path></svg>',
    staff: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.2"></circle><path d="M5.5 20a6.5 6.5 0 0 1 13 0"></path></svg>',
    lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"></rect><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"></path></svg>'
  };
  var UPICON = {
    router: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3.5 9.2a14 14 0 0 1 17 0"></path><path d="M6.6 12.7a9 9 0 0 1 10.8 0"></path><path d="M9.6 16.1a4.4 4.4 0 0 1 4.8 0"></path><circle cx="12" cy="19.2" r="1.1" fill="currentColor" stroke="none"></circle></svg>',
    ac: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18"></path><path d="M4.2 7.5l15.6 9"></path><path d="M19.8 7.5l-15.6 9"></path><path d="M12 6.5l-2-2M12 6.5l2-2M12 17.5l-2 2M12 17.5l2 2"></path></svg>',
    decor: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="11" height="6" rx="1.6"></rect><path d="M14 7h3.2A1.8 1.8 0 0 1 19 8.8v2.4a1.8 1.8 0 0 1-1.8 1.8H12v2.5"></path><rect x="10.4" y="15.5" width="3.2" height="5.5" rx="1.2"></rect></svg>',
    ads: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10.5v3a1.5 1.5 0 0 0 1.5 1.5h1.8l5 3.5V6L6.8 9.5H5a1.5 1.5 0 0 0-1.5 1z"></path><path d="M15 8.6a5 5 0 0 1 0 6.8"></path><path d="M17.8 6a8.5 8.5 0 0 1 0 12"></path></svg>',
    coffee: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"></path><path d="M16 9h1.6a2.2 2.2 0 0 1 0 4.4H16"></path><path d="M6.5 4.5c.5-.6.5-1.1 0-1.7M9.8 4.5c.5-.6.5-1.1 0-1.7"></path></svg>'
  };
  var STAFFICON = {
    helper: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.2"></circle><path d="M5.5 20a6.5 6.5 0 0 1 13 0"></path></svg>',
    tech: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15.2 3.6a4.6 4.6 0 0 0-4.1 6.7L4.3 17v3.2h3.1l6.7-6.8a4.6 4.6 0 0 0 6.6-4.6l-2.9 2.9-2.5-2.5 2.9-2.9a4.6 4.6 0 0 0-3-2.7z"></path></svg>',
    waiter: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.8" r="2.6"></circle><path d="M4 20h16"></path><path d="M7.2 20a4.8 4.8 0 0 1 9.6 0"></path></svg>'
  };

  /* ================= تويست ================= */
  function toast(msg, kind) {
    var wrap = byId('toasts');
    if (!wrap) return;
    while (wrap.children.length >= 2) wrap.removeChild(wrap.firstChild);
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'bad' ? ' bad' : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s';
      el.style.opacity = '0';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 1900);
  }

  /* ================= الهدف الجاي ================= */
  function nextGoal() {
    for (var i = 0; i < C.goals.length; i++) {
      if (state.goalsDone.indexOf(C.goals[i].id) === -1) return C.goals[i];
    }
    return null;
  }

  function goalProgress(id) {
    var g = C.goals.filter(function (x) { return x.id === id; })[0];
    if (!g) return 0;
    var p = 0;
    switch (id) {
      case 'first': p = (state.stats.sessions || 0) / 1; break;
      case 'seat3': p = state.seats.pc.length / 3; break;
      case 'pc6': p = state.seats.pc.length / 6; break;
      case 'console': p = state.cash / secById('console').unlock; break;
      case 'snack': p = state.cash / secById('snack').unlock; break;
      case 'vr': p = state.cash / secById('vr').unlock; break;
      case 'helper': p = state.cash / E.staffCost(state, staffById('helper'), C); break;
      case 'total100k': p = state.totalEarned / 100000; break;
      case 'allfull': {
        var total = 0, have = 0;
        C.sections.forEach(function (s) { total += s.maxSeats; have += state.seats[s.id].length; });
        p = have / total;
        break;
      }
      case 'win': p = E.minSeatLevel(state, C) / 8; break;
    }
    return Math.max(0, Math.min(1, p));
  }

  function checkGoals() {
    C.goals.forEach(function (g) {
      if (state.goalsDone.indexOf(g.id) !== -1) return;
      if (E.goalDone(state, g.id, C)) {
        state.goalsDone.push(g.id);
        if (g.id === 'win') {
          state.won = true;
          save();
          showWin();
        } else {
          toast('هدف خلص: ' + g.text);
        }
        ui.dirty = true;
      }
    });
  }

  /* ================= الرسم ================= */
  function setNavHeight() {
    var nav = document.getElementById('tabbar');
    if (!nav) return;
    var h = nav.getBoundingClientRect().height || 0;
    if (h > 0) document.documentElement.style.setProperty('--navh', Math.round(h) + 'px');
  }

  function renderHeader() {
    byId('ver').textContent = 'v' + C.version;
    updateCash();
  }

  function updateCash() {
    byId('cash').textContent = fmt(state.cash);
    var r = E.rate(state, C);
    byId('rate').textContent = fmt(r) + ' في الثانية';
  }

  function seatTile(sec, idx) {
    var seat = state.seats[sec.id][idx];
    return '<button class="seat" data-act="seatopen" data-sec="' + sec.id + '" data-idx="' + idx + '">' +
      '<div class="sico">' + ICON[sec.id] + '</div>' +
      '<div class="lvl">م' + seat.lvl + '</div>' +
      '<div class="pop" data-pop="' + sec.id + '-' + idx + '"></div>' +
      '<div class="pbar"><i data-bar="' + sec.id + '-' + idx + '"></i></div>' +
      '</button>';
  }

  function renderCafe() {
    var html = '';
    var g = nextGoal();
    if (g) {
      var pct = Math.round(goalProgress(g.id) * 100);
      html += '<div class="goalstrip">' +
        '<div class="lbl">الهدف الجاي</div>' +
        '<div class="txt">' + g.text + '</div>' +
        '<div class="goalbar"><i id="goalbar" style="width:' + pct + '%"></i></div>' +
        '</div>';
    } else {
      html += '<div class="goalstrip"><div class="lbl">خلصت كل الأهداف</div><div class="txt">الكافيه بتاعك كامل، كمّل وكبّر</div></div>';
    }
    html += '<div class="scenewrap"><canvas id="scene3d" aria-label="الكافيه"></canvas></div>';
    html += '<div class="srow">' +
      '<div class="sitem"><b id="stBusy">0</b><span>مشغول</span></div>' +
      '<div class="sitem"><b id="stFree">0</b><span>فاضي</span></div>' +
      '<div class="sitem"><b id="stStaff">0</b><span>الفريق</span></div>' +
      '<div class="sitem"><b id="stAvg">0</b><span>متوسط المستوى</span></div>' +
      '</div>';
    html += '<div class="tip center">دوس على أي كرسي عشان تطوره · الكراسي الفاضية بتتشرى من المحل</div>';
    return html;
  }

  function renderShop() {
    var html = '<div class="tip">من هنا تشتري كراسي وتفتح أقسام جديدة.</div>';
    C.sections.forEach(function (sec) {
      var locked = !state.sections[sec.id];
      var seats = state.seats[sec.id];
      html += '<div class="sectcard">' +
        '<div class="sechead"><div class="ico">' + ICON[sec.id] + '</div><h2>' + sec.name + '</h2>' +
        '<div class="cnt">' + (locked ? 'مقفول' : ratio(seats.length, sec.maxSeats) + ' كرسي') + '</div></div>' +
        '<div class="tip">' + sec.desc + '</div>';
      if (locked) {
        var canUnlock = state.cash >= sec.unlock;
        html += '<div class="btnrow one"><button class="btn' + (canUnlock ? '' : ' cant') + '" data-act="unlock" data-sec="' + sec.id + '">افتح القسم - ' + money(sec.unlock) + '</button></div>';
      } else {
        var full = seats.length >= sec.maxSeats;
        var seatPrice = E.seatCost(state, sec, C);
        var upSum = 0, upCount = 0;
        seats.forEach(function (s) {
          if (s.lvl < sec.maxLvl) { upSum += E.upCost(state, sec, s, C); upCount++; }
        });
        html += '<div class="btnrow stack">';
        if (full) {
          html += '<button class="btn cant" data-act="maxseats" data-sec="' + sec.id + '">القسم كامل</button>';
        } else {
          html += '<button class="btn' + (state.cash >= seatPrice ? '' : ' cant') + '" data-act="seat" data-sec="' + sec.id + '">كرسي جديد - ' + money(seatPrice) + '</button>';
        }
        if (upCount === 0) {
          html += '<button class="btn cant" data-act="maxlvl" data-sec="' + sec.id + '">الكراسي أقصى مستوى</button>';
        } else {
          html += '<button class="btn ghost" data-act="upall" data-sec="' + sec.id + '">طور الكراسي - ' + money(upSum) + '</button>';
        }
        html += '</div>';
        html += '<div class="seatlist">';
        seats.forEach(function (s, i) {
          html += '<button class="seatchip" data-act="seatopen" data-sec="' + sec.id + '" data-idx="' + i + '">كرسي ' + num(i + 1) + ' · م' + num(s.lvl) + '</button>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    return html;
  }

  function dots(lvl, max) {
    var out = '<div class="dots">';
    for (var i = 0; i < max; i++) out += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
    out += '</div>';
    return out;
  }

  function renderUpgrades() {
    var html = '<div class="tip">تحسينات بتزود دخل الكافيه كله.</div>';
    C.upgrades.forEach(function (def) {
      var lvl = state.upgrades[def.id] || 0;
      var maxed = lvl >= def.max;
      var price = E.upgradeCost(state, def, C);
      html += '<div class="row">' +
        '<div class="rico">' + (UPICON[def.id] || ICON.up) + '</div>' +
        '<div class="meta"><b>' + def.name + '</b><small>' + ltrNums(def.desc) + '</small><small>مستوى ' + ratio(lvl, def.max) + '</small>' +
        dots(lvl, def.max) + '</div>' +
        (maxed
          ? '<button class="buy max" data-act="maxlvl">خلص</button>'
          : '<button class="buy' + (state.cash >= price ? '' : ' cant') + '" data-act="upgrade" data-id="' + def.id + '">' + money(price) + '</button>') +
        '</div>';
    });
    return html;
  }

  function renderStaff() {
    var html = '<div class="tip">الناس اللي بتشتغل معاك في الكافيه.</div>';
    C.staff.forEach(function (def) {
      var lvl = state.staff[def.id] || 0;
      var maxed = lvl >= def.max;
      var price = E.staffCost(state, def, C);
      html += '<div class="row">' +
        '<div class="rico">' + (STAFFICON[def.id] || ICON.staff) + '</div>' +
        '<div class="meta"><b>' + def.name + '</b><small>' + ltrNums(def.desc) + '</small><small>عندك ' + ratio(lvl, def.max) + '</small>' +
        dots(lvl, def.max) + '</div>' +
        (maxed
          ? '<button class="buy max" data-act="maxlvl">خلص</button>'
          : '<button class="buy' + (state.cash >= price ? '' : ' cant') + '" data-act="staff" data-id="' + def.id + '">' + money(price) + '</button>') +
        '</div>';
    });
    return html;
  }

  function ensureScene(cv) {
    if (!window.Cafe3D || !cv) return;
    if (window.THREE) window.Cafe3D.setThree(window.THREE);
    window.Cafe3D.attach(cv);
    window.Cafe3D.start();
    if (window.Cafe3D.ready()) { window.Cafe3D.clearFail(); return; }
    var tries = 0;
    var wait = setInterval(function () {
      tries++;
      if (window.THREE && !window.Cafe3D.ready()) {
        window.Cafe3D.setThree(window.THREE);
        var again = byId('scene3d');
        if (again) window.Cafe3D.attach(again);
        window.Cafe3D.start();
      }
      if (window.Cafe3D.ready()) { clearInterval(wait); window.Cafe3D.clearFail(); return; }
      if (tries > 40) {
        clearInterval(wait);
        window.Cafe3D.fail('المشهد ثلاثي الأبعاد مش قادر يحمّل على المتصفح ده. باقي اللعبة شغالة عادي: المحل والتطوير والفريق.');
      }
    }, 50);
  }

  function retryScene() {
    if (!window.Cafe3D) return;
    window.Cafe3D.clearFail();
    var cv = byId('scene3d');
    if (!cv) { setTab('cafe'); cv = byId('scene3d'); }
    if (!cv) return;
    if (window.THREE) { ensureScene(cv); return; }
    toast('بحاول أشغّل المشهد تاني...');
    import('./three.module.min.js?r=' + Date.now()).then(function (mod) {
      window.THREE = mod;
      var cv2 = byId('scene3d');
      if (cv2) ensureScene(cv2);
    }).catch(function () {
      if (window.Cafe3D) window.Cafe3D.fail('لسه مش قادر أحمل ملفات المشهد. اتأكد إن النت شغال وجرب تاني.');
    });
  }

  function renderView() {
    var v = byId('view');
    if (ui.tab === 'cafe') {
      v.innerHTML = renderCafe();
      lastFitH = 0;
      fitScene();
      var cv = byId('scene3d');
      if (cv && window.Cafe3D) ensureScene(cv);
    } else {
      if (window.Cafe3D) window.Cafe3D.stop();
      if (ui.tab === 'shop') v.innerHTML = renderShop();
      else if (ui.tab === 'upgrades') v.innerHTML = renderUpgrades();
      else v.innerHTML = renderStaff();
    }
    ui.dirty = false;
  }

  /* ================= التابات ================= */
  function setTab(tab) {
    ui.tab = tab;
    ui.dirty = true;
    var btns = document.querySelectorAll('.tabbar button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-tab') === tab);
    }
    renderView();
    window.scrollTo(0, 0);
  }

  /* ================= شراء ================= */
  function spend(cost, ok) {
    if (state.cash >= cost) {
      state.cash -= cost;
      ok();
      checkGoals();
      ui.dirty = true;
      renderView();
      updateCash();
      save();
      return true;
    }
    toast('لسه محتاج ' + money(cost - state.cash), 'bad');
    return false;
  }

  function buySeat(secId) {
    var sec = secById(secId);
    if (!state.sections[secId]) return unlockSection(secId);
    if (state.seats[secId].length >= sec.maxSeats) {
      toast('القسم ده كامل، طور الكراسي بدل ما تزود', 'bad');
      return;
    }
    var price = E.seatCost(state, sec, C);
    spend(price, function () {
      state.seats[secId].push({ lvl: 1, prog: 0 });
      toast('تمام، كرسي جديد في ' + sec.name);
    });
  }

  function openLockedSheet(secId) {
    var sec = secById(secId);
    if (!sec || state.sections[secId]) return;
    ui.sheet = { type: 'locked', secId: secId };
    var can = state.cash >= sec.unlock;
    openSheet('<h3>' + sec.name + '</h3>' +
      '<div class="sub">' + sec.desc + '</div>' +
      '<div class="kv"><span>سعر الفتح</span><b>' + money(sec.unlock) + '</b></div>' +
      '<div class="kv"><span>الجلسة بتدفع</span><b>' + money(sec.base) + '</b></div>' +
      '<button class="btn' + (can ? '' : ' cant') + '" data-act="unlock" data-sec="' + secId + '">افتح القسم - ' + money(sec.unlock) + '</button>' +
      '<button class="btn ghost" data-act="close-sheet">تمام، قفل</button>');
  }

  function unlockSection(secId) {
    var sec = secById(secId);
    if (state.sections[secId]) { toast('القسم ده مفتوح خلاص'); return; }
    spend(sec.unlock, function () {
      state.sections[secId] = true;
      state.seats[secId] = [{ lvl: 1, prog: 0 }];
      closeSheet();
      toast('جامد! قسم ' + sec.name + ' اتفتح');
    });
  }

  function upgradeSeat(secId, idx) {
    var sec = secById(secId);
    var seat = state.seats[secId][idx];
    if (!seat) return;
    if (seat.lvl >= sec.maxLvl) { toast('الكرسي ده وصل أقصى مستوى'); return; }
    var price = E.upCost(state, sec, seat, C);
    spend(price, function () {
      seat.lvl += 1;
      toast(sec.name + ' بقى مستوى ' + seat.lvl);
      if (ui.sheet && ui.sheet.type === 'seat') openSeatSheet(secId, idx, true);
    });
  }

  function upgradeAll(secId) {
    var sec = secById(secId);
    var seats = state.seats[secId];
    var sum = 0, count = 0;
    seats.forEach(function (s) { if (s.lvl < sec.maxLvl) { sum += E.upCost(state, sec, s, C); count++; } });
    if (!count) { toast('كل كراسي ' + sec.name + ' أقصى مستوى خلاص'); return; }
    spend(sum, function () {
      seats.forEach(function (s) { if (s.lvl < sec.maxLvl) s.lvl += 1; });
      toast('كل كراسي ' + sec.name + ' اترقت مستوى');
    });
  }

  function buyUpgrade(id) {
    var def = upById(id);
    var lvl = state.upgrades[id] || 0;
    if (lvl >= def.max) { toast(def.name + ' خلص خلاص'); return; }
    var price = E.upgradeCost(state, def, C);
    spend(price, function () {
      state.upgrades[id] = lvl + 1;
      toast(def.name + ' بقى مستوى ' + (lvl + 1));
    });
  }

  function hireStaff(id) {
    var def = staffById(id);
    var lvl = state.staff[id] || 0;
    if (lvl >= def.max) { toast('مش محتاج أكتر من كده'); return; }
    var price = E.staffCost(state, def, C);
    spend(price, function () {
      state.staff[id] = lvl + 1;
      toast('وظفت ' + def.name);
    });
  }

  /* ================= تصدير واستيراد الحفظ ================= */
  function exportSave() {
    try {
      var payload = { app: 'qahwanet', kind: 'save', v: 1, exportedAt: new Date().toISOString(), state: state };
      var blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      var d = new Date();
      a.href = url;
      a.download = 'qahwanet-save-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('الملف نزل على التليفون');
    } catch (err) {
      toast('مش قادر أطلع ملف الحفظ', 'bad');
    }
  }

  function validNumber(n, fallback) {
    n = Number(n);
    return isFinite(n) && n >= 0 ? n : fallback;
  }

  // بترجع حالة نضيفة مبنية من الملف، أو null لو الملف مش صالح
  function validateSave(raw) {
    var o = raw;
    if (!o || typeof o !== 'object') return null;
    if (o.app === 'qahwanet' && o.state && typeof o.state === 'object') o = o.state;
    if (!o.sections || typeof o.sections !== 'object') return null;
    if (!o.seats || typeof o.seats !== 'object') return null;
    if (!isFinite(Number(o.cash)) || Number(o.cash) < 0) return null;
    var st = newState();
    st.cash = validNumber(o.cash, 0);
    st.totalEarned = validNumber(o.totalEarned, 0);
    st.won = !!o.won;
    st.stats.sessions = validNumber(o.stats && o.stats.sessions, 0);
    st.stats.offlineClaims = validNumber(o.stats && o.stats.offlineClaims, 0);
    C.sections.forEach(function (sec) {
      st.sections[sec.id] = !!o.sections[sec.id];
      st.seats[sec.id] = [];
      var arr = o.seats[sec.id];
      if (Array.isArray(arr)) {
        arr.slice(0, sec.maxSeats).forEach(function (seat) {
          var lvl = Math.round(validNumber(seat && seat.lvl, 1));
          var prog = validNumber(seat && seat.prog, 0);
          st.seats[sec.id].push({
            lvl: Math.max(1, Math.min(sec.maxLvl, lvl)),
            prog: Math.min(0.999, prog)
          });
        });
      }
      if (st.sections[sec.id] && st.seats[sec.id].length === 0) st.seats[sec.id].push({ lvl: 1, prog: 0 });
    });
    if (!st.sections.pc) { st.sections.pc = true; }
    if (!st.seats.pc.length) st.seats.pc.push({ lvl: 1, prog: 0 });
    C.upgrades.forEach(function (def) {
      var lvl = Math.round(validNumber(o.upgrades && o.upgrades[def.id], 0));
      if (lvl > 0) st.upgrades[def.id] = Math.max(1, Math.min(def.max, lvl));
    });
    C.staff.forEach(function (def) {
      var lvl = Math.round(validNumber(o.staff && o.staff[def.id], 0));
      if (lvl > 0) st.staff[def.id] = Math.max(1, Math.min(def.max, lvl));
    });
    if (Array.isArray(o.goalsDone)) {
      st.goalsDone = o.goalsDone.filter(function (id) {
        return C.goals.some(function (g) { return g.id === id; });
      });
    }
    return st;
  }

  var importCandidate = null;

  function readImportFile(file) {
    if (!file) return;
    if (file.size > 1024 * 1024) { toast('الملف كبير أوي، ده مش ملف حفظ', 'bad'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(String(reader.result)); } catch (err) { parsed = null; }
      var st = validateSave(parsed);
      if (!st) {
        importCandidate = null;
        toast('الملف ده مش ملف حفظ صالح — تقدمك الحالي زي ما هو', 'bad');
        return;
      }
      importCandidate = st;
      ui.sheet = { type: 'import' };
      openSheet('<h3>استيراد حفظ</h3>' +
        '<div class="sub">الملف صالح. هيستبدل تقدمك الحالي.</div>' +
        '<div class="kv"><span>الفلوس في الملف</span><b>' + money(st.cash) + '</b></div>' +
        '<div class="kv"><span>إجمالي اللي اتكسب</span><b>' + money(st.totalEarned) + '</b></div>' +
        '<div class="note">لو مش متأكد، اقفل ومفيش حاجة هتتغير.</div>' +
        '<button class="btn danger" data-act="import-confirm">استورد واستبدل</button>' +
        '<button class="btn ghost" data-act="close-sheet">لأ، قفل</button>');
    };
    reader.onerror = function () { toast('مش قادر أقرأ الملف', 'bad'); };
    reader.readAsText(file);
  }

  function confirmImport() {
    if (!importCandidate) { closeSheet(); return; }
    state = importCandidate;
    importCandidate = null;
    state.lastSave = Date.now();
    state.lastSeen = state.lastSave;
    state.pending = { amount: 0, secs: 0 };
    storageOK = true;
    save();
    closeSheet();
    setTab('cafe');
    updateCash();
    toast('الحفظ اتحمّل');
  }

  /* ================= الشيت ================= */
  function openSheet(html) {
    byId('sheet').innerHTML = html;
    byId('sheetwrap').hidden = false;
  }
  function closeSheet() {
    byId('sheetwrap').hidden = true;
    ui.sheet = null;
  }

  function openSeatSheet(secId, idx, keepScroll) {
    var sec = secById(secId);
    var seat = state.seats[secId][idx];
    if (!seat) { closeSheet(); return; }
    ui.sheet = { type: 'seat', secId: secId, idx: idx };
    var price = E.upCost(state, sec, seat, C);
    var maxed = seat.lvl >= sec.maxLvl;
    var pay = E.seatPay(state, sec, seat, C);
    var dur = E.seatDur(state, sec, C);
    var canBuy = state.cash >= price;
    var html = '<h3>' + sec.name + ' - كرسي ' + num(idx + 1) + '</h3>' +
      '<div class="sub">مستوى ' + num(seat.lvl) + ' من ' + num(sec.maxLvl) + '</div>' +
      '<div class="kv"><span>الجلسة بتدفع</span><b>' + money(pay) + '</b></div>' +
      '<div class="kv"><span>وقت الجلسة</span><b>' + num(Math.round(dur)) + ' ثانية</b></div>' +
      '<div class="kv"><span>الجلسة الجاية بعد</span><b id="sheetprog">...</b></div>' +
      (maxed
        ? '<button class="btn line" data-act="maxlvl">الكرسي ده أقصى مستوى</button>'
        : '<button class="btn' + (canBuy ? '' : ' cant') + '" data-act="uplevel" data-sec="' + secId + '" data-idx="' + idx + '">طور الكرسي - ' + money(price) + '</button>') +
      '<button class="btn ghost" data-act="close-sheet">تمام، قفل</button>';
    openSheet(html);
    if (!keepScroll) updateSheetProg();
  }

  function updateSheetProg() {
    if (!ui.sheet || ui.sheet.type !== 'seat') return;
    var el = byId('sheetprog');
    if (!el) return;
    var sec = secById(ui.sheet.secId);
    var seat = state.seats[ui.sheet.secId][ui.sheet.idx];
    if (!seat) { closeSheet(); return; }
    var dur = E.seatDur(state, sec, C);
    var left = Math.max(0, (1 - (seat.prog || 0)) * dur);
    el.textContent = Math.max(0, Math.round(left)) + ' ثانية';
  }

  function openSettings() {
    ui.sheet = { type: 'settings' };
    var html = '<h3>الإعدادات</h3>' +
      '<div class="sub">قهوة ونت · نسخة ' + C.version + '</div>' +
      '<div class="kv"><span>بتاخد أرباح وانت مش موجود</span><b>٥٠٪ لحد ٨ ساعات</b></div>' +
      '<div class="kv"><span>إجمالي اللي كسبته</span><b>' + money(state.totalEarned) + '</b></div>' +
      '<div class="kv"><span>جلسات خلصت</span><b>' + num(state.stats.sessions || 0) + '</b></div>' +
      '<div class="note">اللعبة بتشتغل من غير نت خالص، ومفيش أي إعلانات. التقدم محفوظ على التليفون.</div>' +
      '<div class="btnrow"><button class="btn ghost" data-act="export-save">صدّر الحفظ</button><button class="btn ghost" data-act="import-save">استورد حفظ</button></div>' +
      '<button class="btn danger" data-act="askreset">امسح التقدم وابدأ من جديد</button>' +
      '<button class="btn ghost" data-act="close-sheet">قفل</button>';
    openSheet(html);
  }

  function openResetConfirm() {
    ui.sheet = { type: 'reset' };
    openSheet('<h3>متأكد؟</h3><div class="sub">كل حاجة هتتمسح: الكراسي، الفلوس، الفريق.</div>' +
      '<button class="btn danger" data-act="reset">أيوه، امسح كل حاجة</button>' +
      '<button class="btn line" data-act="gear">لأ، رجعني</button>');
  }

  function openOffline() {
    ui.sheet = { type: 'offline' };
    var pending = state.pending || { amount: 0, secs: 0 };
    var mins = Math.round(pending.secs / 60);
    var timeTxt = mins < 60 ? (mins + ' دقيقة') : (Math.round(mins / 60) + ' ساعة');
    openSheet('<h3>وانت مش موجود</h3>' +
      '<div class="sub">الكافيه اشتغل ' + timeTxt + ' وانت بعيد</div>' +
      '<div class="center big">' + money(pending.amount) + '</div>' +
      '<div class="note">بتاخد ٥٠٪ من الدخل وانت بعيد، وأقصى حاجة ٨ ساعات.</div>' +
      '<button class="btn" data-act="claim-offline">استلم الأرباح</button>');
  }

  function showWin() {
    ui.sheet = { type: 'win' };
    openSheet('<h3>مبروك!</h3>' +
      '<div class="sub">الكافيه بتاعك بقى كامل وكل الكراسي عالية.</div>' +
      '<div class="kv"><span>إجمالي اللي كسبته</span><b>' + money(state.totalEarned) + '</b></div>' +
      '<div class="kv"><span>جلسات خلصت</span><b>' + num(state.stats.sessions || 0) + '</b></div>' +
      '<div class="note">تقدر تكمّل وتكبّر الكافيه براحتك، مفيش حاجة بتقف.</div>' +
      '<button class="btn" data-act="close-sheet">كمّل لعب</button>');
  }

  /* ================= الأحداث ================= */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) {
      if (ev.target && ev.target.id === 'sheetwrap') closeSheet();
      return;
    }
    var act = el.getAttribute('data-act');
    var sec = el.getAttribute('data-sec');
    var idx = parseInt(el.getAttribute('data-idx'), 10);
    var id = el.getAttribute('data-id');

    switch (act) {
      case 'tab': setTab(el.getAttribute('data-tab')); break;
      case 'gear': openSettings(); break;
      case 'close-sheet': closeSheet(); break;
      case 'askreset': openResetConfirm(); break;
      case 'reset':
        state = newState();
        state.goalsDone = [];
        save();
        closeSheet();
        setTab('cafe');
        updateCash();
        toast('التقدم اتمسح، ابدأ من جديد');
        break;
      case 'unlock': unlockSection(sec); break;
      case 'seat': buySeat(sec); break;
      case 'seatopen': openSeatSheet(sec, idx); break;
      case 'uplevel': upgradeSeat(sec, idx); break;
      case 'upall': upgradeAll(sec); break;
      case 'upgrade': buyUpgrade(id); break;
      case 'staff': hireStaff(id); break;
      case 'maxseats': toast('القسم ده كامل، طور الكراسي بدل ما تزود'); break;
      case 'maxlvl': toast('ده أقصى مستوى خلاص'); break;
      case 'retry3d': retryScene(); break;
      case 'export-save': exportSave(); break;
      case 'import-save': byId('importfile').click(); break;
      case 'import-confirm': confirmImport(); break;
      case 'claim-offline':
        if (state.pending && state.pending.amount >= 1) {
          var claimed = state.pending.amount;
          state.cash += claimed;
          state.totalEarned += claimed;
          state.stats.offlineClaims = (state.stats.offlineClaims || 0) + 1;
          state.pending = { amount: 0, secs: 0 };
          state.lastSeen = Date.now();
          save();
          updateCash();
          checkGoals();
          toast('الفلوس في جيبك');
        }
        closeSheet();
        break;
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { save(); }
    else { lastTick = Date.now(); }
  });
  window.addEventListener('pagehide', save);

  /* ================= التكت ================= */
  function tick(dt) {
    if (dt <= 0) return;
    if (dt > 45) {
      var gain = E.offlineGain(state, dt, C);
      state.cash += gain;
      state.totalEarned += gain;
      return;
    }
    C.sections.forEach(function (sec) {
      if (!state.sections[sec.id]) return;
      var dur = E.seatDur(state, sec, C);
      state.seats[sec.id].forEach(function (seat, i) {
        seat.prog = (seat.prog || 0) + dt / dur;
        var guard = 0;
        while (seat.prog >= 1 && guard < 20) {
          seat.prog -= 1;
          var pay = E.seatPay(state, sec, seat, C);
          state.cash += pay;
          state.totalEarned += pay;
          state.stats.sessions = (state.stats.sessions || 0) + 1;
          if (window.Cafe3D) window.Cafe3D.coin(sec.id, i, pay);
          guard++;
        }
      });
    });
  }

  var lastFitH = 0;
  function fitScene() {
    var wrap = document.querySelector('.scenewrap');
    if (!wrap) return;
    var top = wrap.getBoundingClientRect().top;
    var avail = window.innerHeight - top - 214;
    var h = Math.max(290, Math.min(640, Math.round(avail)));
    if (Math.abs(h - lastFitH) < 2) return;
    lastFitH = h;
    wrap.style.height = h + 'px';
    if (window.Cafe3D) window.Cafe3D.resize();
  }

  function updateSceneStats() {
    var b = byId('stBusy');
    if (!b) return;
    var busy = 0, free = 0, sum = 0, n = 0;
    C.sections.forEach(function (sec) {
      if (!state.sections[sec.id]) return;
      state.seats[sec.id].forEach(function (seat) {
        if ((seat.prog || 0) > 0.001) busy++; else free++;
        sum += seat.lvl; n++;
      });
    });
    b.textContent = busy;
    byId('stFree').textContent = free;
    var stf = 0;
    Object.keys(state.staff || {}).forEach(function (k) { if (state.staff[k] > 0) stf++; });
    byId('stStaff').textContent = stf;
    byId('stAvg').textContent = n ? (sum / n).toFixed(1) : '0';
  }

  function frame() {
    var now = Date.now();
    var dt = (now - lastTick) / 1000;
    lastTick = now;
    if (dt > 0) tick(Math.min(dt, 3600));

    updateCash();
    if (now - ui.lastStatsUpdate > 250) { ui.lastStatsUpdate = now; updateSceneStats(); }

    if (ui.dirty) renderView();

    if (now - ui.lastSheetUpdate > 220) {
      ui.lastSheetUpdate = now;
      updateSheetProg();
    }
    if (now - ui.lastGoalUpdate > 400) {
      ui.lastGoalUpdate = now;
      var bar = byId('goalbar');
      if (bar && ui.tab === 'cafe') {
        var g = nextGoal();
        if (g) bar.style.width = Math.round(goalProgress(g.id) * 100) + '%';
      }
      checkGoals();
    }
    if (now - lastSave > C.saveEveryMs) save();

    requestAnimationFrame(frame);
  }

  /* ================= البدء ================= */
  function boot() {
    if (window.Cafe3D) {
      if (window.THREE) window.Cafe3D.setThree(window.THREE);
      window.Cafe3D.init({
        getState: function () { return state; },
        onSeat: function (sec, idx) { openSeatSheet(sec, idx); },
        onLocked: function (sec) { openLockedSheet(sec); }
      });
    }
    var had = load();
    setNavHeight();
    window.addEventListener('resize', function () {
      lastFitH = 0; fitScene(); setNavHeight(); if (window.Cafe3D && ui.tab === 'cafe') window.Cafe3D.resize(); });
    window.addEventListener('orientationchange', setNavHeight);
    renderHeader();
    var imp = byId('importfile');
    if (imp) imp.addEventListener('change', function () { readImportFile(imp.files && imp.files[0]); imp.value = ''; });
    setTab('cafe');

    if (had) {
      var away = (Date.now() - (state.lastSeen || Date.now())) / 1000;
      if (away > 90) {
        var gain = E.offlineGain(state, away, C);
        if (gain >= 1) {
          state.pending.amount = (state.pending.amount || 0) + gain;
          state.pending.secs = (state.pending.secs || 0) + Math.min(away, C.offlineCapHours * 3600);
        }
      }
    }
    lastTick = Date.now();
    state.lastSave = Date.now();
    state.lastSeen = state.lastSave;
    save();
    checkGoals();
    renderView();
    if (state.pending && state.pending.amount >= 1) openOffline();
    requestAnimationFrame(frame);

    if ('serviceWorker' in navigator) {
      var hadCtl = !!navigator.serviceWorker.controller;
      var reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadCtl) { hadCtl = true; return; }
        if (reloaded) return;
        reloaded = true;
        location.reload();
      });
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').then(function (reg) {
          reg.addEventListener('updatefound', function () {
            var nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', function () {
              if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                toast('فيه نسخة جديدة، اقفل التطبيق وافتحه');
              }
            });
          });
        }).catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__cafe = { state: function () { return state; }, econ: E, config: C, scene: function () { return window.Cafe3D ? window.Cafe3D.stats() : null; } };
})();
