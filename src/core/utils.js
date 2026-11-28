(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function roundToChip(value, unit) {
    var step = unit || 10;
    return Math.max(step, Math.round(value / step) * step);
  }

  function formatChips(value) {
    var number = Math.max(0, Math.round(value));
    if (number >= 10000) {
      var wan = number / 10000;
      return (wan >= 10 ? wan.toFixed(0) : wan.toFixed(1)) + '万';
    }
    return String(number);
  }

  function mulberry32(seed) {
    var state = seed >>> 0;
    return function () {
      state += 0x6d2b79f5;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(array, rng) {
    for (var i = array.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rng() * (i + 1));
      var temp = array[i];
      array[i] = array[j];
      array[j] = temp;
    }
    return array;
  }

  function easeOutCubic(t) {
    var p = clamp(t, 0, 1);
    return 1 - Math.pow(1 - p, 3);
  }

  function unique(array) {
    var seen = {};
    return array.filter(function (item) {
      var key = String(item);
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  TH.Utils = {
    clamp: clamp,
    deepClone: deepClone,
    roundToChip: roundToChip,
    formatChips: formatChips,
    mulberry32: mulberry32,
    shuffle: shuffle,
    easeOutCubic: easeOutCubic,
    unique: unique
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
