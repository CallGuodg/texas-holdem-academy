(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var width = 390;
  var height = 844;
  var dpr = 1;
  var resizeHandler = null;
  var tapHandler = null;

  function applySize() {
    var rect = canvas.getBoundingClientRect();
    width = Math.max(300, Math.round(rect.width));
    height = Math.max(560, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (resizeHandler) resizeHandler(width, height);
  }

  var platform = {
    canvas: canvas,
    ctx: ctx,
    width: width,
    height: height,
    dpr: dpr,
    now: function () { return performance.now(); },
    raf: function (callback) { return window.requestAnimationFrame(callback); },
    storageGet: function (key) {
      try { return window.localStorage.getItem(key); } catch (error) { return null; }
    },
    storageSet: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch (error) { /* storage unavailable */ }
    },
    onTap: function (handler) {
      tapHandler = handler;
      canvas.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        var rect = canvas.getBoundingClientRect();
        if (tapHandler) tapHandler(event.clientX - rect.left, event.clientY - rect.top);
      }, { passive: false });
    },
    onResize: function (handler) {
      resizeHandler = handler;
      window.addEventListener('resize', applySize);
      window.addEventListener('orientationchange', function () {
        setTimeout(applySize, 80);
      });
      if (window.ResizeObserver) {
        new ResizeObserver(applySize).observe(canvas);
      }
    }
  };

  applySize();

  var params = new URLSearchParams(window.location.search);
  var options = {
    screen: params.get('screen') || null,
    level: params.get('level') ? Number(params.get('level')) : null,
    skipIntro: params.get('intro') !== '1',
    unlockAll: params.get('unlock') === '1'
  };

  var app = window.TH.boot(platform, options);
  window.__texasGame = app;
})();
