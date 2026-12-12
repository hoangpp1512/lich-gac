/* Lõi tính lịch gác — dùng chung cho app và test */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ScheduleCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DAY_CYCLE = [1, 2, 3, 4, 6, 7, 8, 9]; // bỏ ca 5 (cố định)
  var NIGHT_CYCLE = [6, 7, 8, 9];
  var DAY_SLOTS = [1, 2, 3, 4];
  var FALLBACK = [4, 3, 2, 1]; // chỗ hạ cánh khi ca đích bị người chỉ đêm lấy

  function prevMap(list) {
    var m = {};
    for (var i = 0; i < list.length; i++) m[list[i]] = list[(i - 1 + list.length) % list.length];
    return m;
  }
  function nextMap(list) {
    var m = {};
    for (var i = 0; i < list.length; i++) m[list[i]] = list[(i + 1) % list.length];
    return m;
  }

  var PREV_DAY = prevMap(DAY_CYCLE);
  var NEXT_DAY = nextMap(DAY_CYCLE);
  var PREV_NIGHT = prevMap(NIGHT_CYCLE);
  var NEXT_NIGHT = nextMap(NIGHT_CYCLE);

  function baseState(people) {
    var s = {};
    for (var i = 0; i < people.length; i++) s[people[i].id] = people[i].slot;
    return s;
  }

  function sameState(a, b) {
    for (var k in a) if (a[k] !== b[k]) return false;
    return true;
  }

  /**
   * Tiến 1 ngày theo đúng Quy luật trong file Excel:
   * - Người cố định: giữ nguyên ca.
   * - Người chỉ xoay ca đêm: 6→9, 7→6, 8→7, 9→8.
   * - Còn lại: dịch lên 1 ca trong 1,2,3,4,6,7,8,9 (1→9, 2→1, 3→2, 4→3,
   *   6→4, 7→6, 8→7, 9→8).
   * - Xung đột chỉ xảy ra khi người chỉ đêm cần ca 9 mà người thường cũng vậy:
   *   người chỉ đêm giữ ca 9, người thường lùi về ca ngày trống gần nhất.
   */
  function stepForward(state, people) {
    var desired = {};
    var i, p, id;

    for (i = 0; i < people.length; i++) {
      p = people[i];
      if (p.group === "fixed") desired[p.id] = p.slot;
      else if (p.group === "night") desired[p.id] = PREV_NIGHT[state[p.id]];
      else desired[p.id] = PREV_DAY[state[p.id]];
    }

    // Gom người theo ca đích
    var holders = {};
    for (i = 0; i < people.length; i++) {
      p = people[i];
      (holders[desired[p.id]] = holders[desired[p.id]] || []).push(p);
    }

    var taken = {};
    var result = {};
    for (var slot in holders) {
      if (holders[slot].length === 1) {
        result[holders[slot][0].id] = +slot;
        taken[+slot] = true;
      }
    }

    for (var s in holders) {
      var group = holders[s];
      if (group.length < 2) continue;
      taken[+s] = true;
      // Ưu tiên giữ ca cho người chỉ đêm / người cố định
      group.sort(function (a, b) {
        var rank = function (x) { return x.group === "night" ? 0 : x.group === "fixed" ? 1 : 2; };
        var d = rank(a) - rank(b);
        return d !== 0 ? d : (a.id < b.id ? -1 : 1);
      });
      result[group[0].id] = +s;
      for (i = 1; i < group.length; i++) {
        p = group[i];
        var target = null;
        for (var f = 0; f < FALLBACK.length; f++) {
          if (!taken[FALLBACK[f]]) { target = FALLBACK[f]; break; }
        }
        if (target === null) {
          // hết chỗ trong ca ngày: lấy ca trống bất kỳ
          for (var c = 1; c <= 9; c++) if (!taken[c]) { target = c; break; }
        }
        result[p.id] = target;
        taken[target] = true;
      }
    }

    return result;
  }

  /** Tìm chu kỳ lặp lại của lịch (bộ người hiện tại lặp 8 ngày). */
  function findPeriod(people, limit) {
    limit = limit || 4000;
    var first = baseState(people);
    var s = first;
    for (var d = 1; d <= limit; d++) {
      s = stepForward(s, people);
      if (sameState(first, s)) return d;
    }
    return 0;
  }

  /**
   * Trả về hàm stateAt(offset): lịch của ngày cách ngày gốc `offset` ngày.
   * Chu kỳ 8 ngày nên ngày trong quá khứ vẫn tính được chính xác.
   */
  function makeResolver(people) {
    var period = findPeriod(people);
    var states = null;
    var i;

    if (period) {
      states = [baseState(people)];
      for (i = 1; i < period; i++) states.push(stepForward(states[i - 1], people));
    }

    return function stateAt(offset) {
      if (states) {
        var idx = ((offset % period) + period) % period;
        return states[idx];
      }
      var st = baseState(people);
      var n = offset > 0 ? offset : 0;
      for (var j = 0; j < n; j++) st = stepForward(st, people);
      return st;
    };
  }

  return {
    DAY_CYCLE: DAY_CYCLE,
    NIGHT_CYCLE: NIGHT_CYCLE,
    PREV_DAY: PREV_DAY,
    PREV_NIGHT: PREV_NIGHT,
    baseState: baseState,
    stepForward: stepForward,
    findPeriod: findPeriod,
    makeResolver: makeResolver
  };
});
