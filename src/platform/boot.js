(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});

  TH.boot = function (platform, options) {
    var app = new TH.App(platform, options || {});
    platform.onTap(function (x, y) {
      app.handleTap(x, y);
    });
    platform.onResize(function (width, height) {
      app.resize(width, height);
    });
    app.resize(platform.width, platform.height);
    app.start();
    return app;
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
