(function () {
  'use strict';
  [
    './src/core/utils.js',
    './src/core/cards.js',
    './src/core/evaluator.js',
    './src/core/engine.js',
    './src/core/ai.js',
    './src/core/levels.js',
    './src/game/theme.js',
    './src/game/app.js',
    './src/platform/boot.js'
  ].forEach(function (file) { require(file); });

  var information = wx.getSystemInfoSync();
  var width = information.windowWidth;
  var height = information.windowHeight;
  var dpr = Math.min(information.pixelRatio || 1, 2);
  var canvas = wx.createCanvas();
  var ctx = canvas.getContext('2d');
  var resizeHandler = null;
  var tapHandler = null;

  function layout() {
    information = wx.getSystemInfoSync();
    width = information.windowWidth;
    height = information.windowHeight;
    dpr = Math.min(information.pixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  layout();

  var platform = {
    canvas: canvas,
    ctx: ctx,
    width: width,
    height: height,
    dpr: dpr,
    now: function () { return Date.now(); },
    raf: function (callback) {
      if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback);
      return setTimeout(function () { callback(Date.now()); }, 16);
    },
    storageGet: function (key) {
      try { return wx.getStorageSync(key); } catch (error) { return null; }
    },
    storageSet: function (key, value) {
      try { wx.setStorageSync(key, value); } catch (error) { /* storage unavailable */ }
    },
    onTap: function (handler) {
      tapHandler = handler;
      wx.onTouchStart(function (event) {
        var touch = event.touches[0] || event.changedTouches[0];
        if (!touch || !tapHandler) return;
        tapHandler(
          touch.clientX === undefined ? touch.x : touch.clientX,
          touch.clientY === undefined ? touch.y : touch.clientY
        );
      });
    },
    onResize: function (handler) {
      resizeHandler = handler;
      wx.onWindowResize(function () {
        layout();
        if (resizeHandler) resizeHandler(width, height);
      });
    }
  };

  TH.boot(platform, {});
})();
