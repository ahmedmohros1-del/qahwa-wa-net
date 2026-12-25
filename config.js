/* قهوة ونت - إعدادات اللعبة */
(function (root) {
  var CONFIG = {
    version: '2.1.1',
    saveKey: 'qahwanet_save_v1',
    offlineEfficiency: 0.5,
    offlineCapHours: 8,
    saveEveryMs: 5000,

    sections: [
      { id: 'pc', name: 'كمبيوتر', desc: 'كمبيوترات للشغل واللعب',
        unlock: 0, seatCost: 110, seatGrowth: 1.45,
        base: 12, dur: 12, maxSeats: 8, lvlGrowth: 1.22, upBase: 1.0, upGrowth: 1.95, maxLvl: 14 },
      { id: 'console', name: 'بلايستيشن', desc: 'بلايستيشن للشلة',
        unlock: 600, seatCost: 900, seatGrowth: 1.5,
        base: 45, dur: 16, maxSeats: 5, lvlGrowth: 1.22, upBase: 1.0, upGrowth: 1.95, maxLvl: 14 },
      { id: 'snack', name: 'سناكس', desc: 'قهوة ومشروبات وسناكس',
        unlock: 20000, seatCost: 5000, seatGrowth: 1.55,
        base: 70, dur: 9, maxSeats: 3, lvlGrowth: 1.22, upBase: 1.0, upGrowth: 1.95, maxLvl: 14 },
      { id: 'vr', name: 'في آر', desc: 'في آر للزباين الجداد',
        unlock: 1500000, seatCost: 400000, seatGrowth: 1.6,
        base: 300, dur: 22, maxSeats: 3, lvlGrowth: 1.22, upBase: 1.0, upGrowth: 1.95, maxLvl: 14 }
    ],

    upgrades: [
      { id: 'router', name: 'راوتر أسرع', desc: 'دخل الكافيه +8%', kind: 'income', effect: 0.08, max: 8, cost: 500, growth: 1.6 },
      { id: 'ac', name: 'تكييف', desc: 'الجلسة أسرع 4%', kind: 'speed', effect: 0.04, max: 5, cost: 1200, growth: 1.6 },
      { id: 'decor', name: 'ديكور ودهان', desc: 'دخل الكافيه +5%', kind: 'income', effect: 0.05, max: 6, cost: 2500, growth: 1.52 },
      { id: 'ads', name: 'إعلانات على فيسبوك', desc: 'دخل الكافيه +6%', kind: 'income', effect: 0.06, max: 4, cost: 8000, growth: 1.54 },
      { id: 'coffee', name: 'ماكينة قهوة', desc: 'دخل السناكس +25%', kind: 'snackIncome', effect: 0.25, max: 4, cost: 10000, growth: 1.8 }
    ],

    staff: [
      { id: 'helper', name: 'مساعد', desc: 'دخل الكافيه +8%', kind: 'income', effect: 0.08, max: 5, cost: 3500, growth: 1.57 },
      { id: 'tech', name: 'فني صيانة', desc: 'الجلسة أسرع 4%', kind: 'speed', effect: 0.04, max: 3, cost: 6000, growth: 1.6 },
      { id: 'waiter', name: 'ويتر للسناكس', desc: 'دخل السناكس +15%', kind: 'snackIncome', effect: 0.15, max: 3, cost: 15000, growth: 1.67 }
    ],

    goals: [
      { id: 'first', text: 'أول جلسة تخلص في الكافيه' },
      { id: 'seat3', text: '3 كراسي كمبيوتر' },
      { id: 'console', text: 'افتح قسم البلايستيشن' },
      { id: 'pc6', text: '6 كراسي كمبيوتر' },
      { id: 'snack', text: 'افتح السناكس' },
      { id: 'helper', text: 'وظّف أول مساعد' },
      { id: 'vr', text: 'افتح قسم في آر' },
      { id: 'total100k', text: 'اكسب 100 ألف جنيه' },
      { id: 'allfull', text: 'كمّل كل الكراسي في كل الأقسام' },
      { id: 'win', text: 'ارفع كل كرسي للمستوى 8' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
  else root.GAME_CONFIG = CONFIG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
