/* قهوة ونت - حسابات اللعبة (نفس الكود للعبة وللاختبار) */
(function (root) {
  function effects(C) {
    var list = [];
    (C.upgrades || []).forEach(function (d) { list.push({ id: d.id, kind: d.kind, effect: d.effect, max: d.max, group: 'upgrades' }); });
    (C.staff || []).forEach(function (d) { list.push({ id: d.id, kind: d.kind, effect: d.effect, max: d.max, group: 'staff' }); });
    return list;
  }

  function mults(state, C) {
    var g = 1, snack = 1, speed = 1;
    effects(C).forEach(function (d) {
      var lvl = (d.group === 'staff' ? state.staff[d.id] : state.upgrades[d.id]) || 0;
      if (!lvl) return;
      if (d.kind === 'income') g *= Math.pow(1 + d.effect, lvl);
      else if (d.kind === 'snackIncome') snack *= Math.pow(1 + d.effect, lvl);
      else if (d.kind === 'speed') speed *= Math.pow(1 - d.effect, lvl);
    });
    return { global: g, snack: snack, speed: Math.max(0.45, speed) };
  }

  function seatBasePay(sec, lvl) {
    lvl = lvl || 1;
    if (sec.lvlGrowth) return sec.base * Math.pow(sec.lvlGrowth, lvl - 1);
    return sec.base * (1 + sec.lvlStep * (lvl - 1));
  }

  function seatPay(state, sec, seat, C) {
    var m = mults(state, C);
    var pay = seatBasePay(sec, seat.lvl || 1);
    if (sec.id === 'snack') pay *= m.snack;
    return pay * m.global;
  }

  function seatDur(state, sec, C) { return sec.dur * mults(state, C).speed; }

  function rate(state, C) {
    var m = mults(state, C), total = 0;
    C.sections.forEach(function (sec) {
      if (!state.sections[sec.id]) return;
      var dur = sec.dur * m.speed;
      (state.seats[sec.id] || []).forEach(function (seat) {
        var pay = seatBasePay(sec, seat.lvl || 1);
        if (sec.id === 'snack') pay *= m.snack;
        total += (pay * m.global) / dur;
      });
    });
    return total;
  }

  function seatCost(state, sec, C) {
    var n = (state.seats[sec.id] || []).length;
    return Math.round(sec.seatCost * Math.pow(sec.seatGrowth, n - 1));
  }

  function upCost(state, sec, seat, C) {
    return Math.round(sec.seatCost * sec.upBase * Math.pow(sec.upGrowth, (seat.lvl || 1) - 1));
  }

  function upgradeCost(state, def, C) {
    return Math.round(def.cost * Math.pow(def.growth, (state.upgrades[def.id] || 0)));
  }

  function staffCost(state, def, C) {
    return Math.round(def.cost * Math.pow(def.growth, (state.staff[def.id] || 0)));
  }

  function minSeatLevel(state, C) {
    var min = 99;
    C.sections.forEach(function (sec) {
      (state.seats[sec.id] || []).forEach(function (s) { if ((s.lvl || 1) < min) min = s.lvl || 1; });
    });
    return min;
  }

  function allFull(state, C) {
    return C.sections.every(function (sec) {
      return state.sections[sec.id] && (state.seats[sec.id] || []).length >= sec.maxSeats;
    });
  }

  function goalDone(state, id, C) {
    var seats = state.seats, secs = state.sections;
    switch (id) {
      case 'first': return (state.stats.sessions || 0) >= 1;
      case 'seat3': return (seats.pc || []).length >= 3;
      case 'console': return !!secs.console;
      case 'pc6': return (seats.pc || []).length >= 6;
      case 'snack': return !!secs.snack;
      case 'helper': return (state.staff.helper || 0) >= 1;
      case 'vr': return !!secs.vr;
      case 'total100k': return (state.totalEarned || 0) >= 100000;
      case 'allfull': return allFull(state, C);
      case 'win': return allFull(state, C) && minSeatLevel(state, C) >= 8;
    }
    return false;
  }

  function offlineGain(state, seconds, C) {
    var capped = Math.min(Math.max(0, seconds), C.offlineCapHours * 3600);
    return rate(state, C) * capped * C.offlineEfficiency;
  }

  var ECON = { mults: mults, effects: effects, seatBasePay: seatBasePay, seatPay: seatPay, seatDur: seatDur,
    rate: rate, seatCost: seatCost, upCost: upCost, upgradeCost: upgradeCost, staffCost: staffCost,
    goalDone: goalDone, allFull: allFull, minSeatLevel: minSeatLevel, offlineGain: offlineGain };
  if (typeof module !== 'undefined' && module.exports) module.exports = ECON;
  else root.GAME_ECON = ECON;
})(typeof globalThis !== 'undefined' ? globalThis : this);
