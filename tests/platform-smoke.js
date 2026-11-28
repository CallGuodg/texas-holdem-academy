'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const runArg = process.argv.indexOf('--run');
const platformName = runArg !== -1 ? process.argv[runArg + 1] : null;

if (!platformName) {
  for (const name of ['wechat', 'douyin']) {
    const result = spawnSync(process.execPath, [__filename, '--run', name], {
      encoding: 'utf8'
    });
    if (result.status !== 0) {
      process.stderr.write(result.stdout || '');
      process.stderr.write(result.stderr || '');
      process.exit(result.status || 1);
    }
    process.stdout.write(result.stdout);
  }
  console.log('平台入口冒烟通过。');
  process.exit(0);
}

global.GameGlobal = globalThis;
global.requestAnimationFrame = function () { return 0; };
global.TH = undefined;

const context = {
  setTransform() {}
};
const canvas = {
  width: 0,
  height: 0,
  getContext() { return context; }
};

const storage = {};
const systemInfo = {
  windowWidth: 390,
  windowHeight: 844,
  pixelRatio: 2
};

const platformApi = {
  getSystemInfoSync() { return systemInfo; },
  createCanvas() { return canvas; },
  onTouchStart() {},
  onWindowResize() {},
  getStorageSync(key) { return storage[key]; },
  setStorageSync(key, value) { storage[key] = value; }
};

global[platformName === 'wechat' ? 'wx' : 'tt'] = platformApi;

const entry = path.join(root, 'dist', platformName, 'game.js');
require(entry);

assert.ok(global.TH && global.TH.App, '平台入口未加载游戏应用');
console.log(`${platformName}: 平台入口加载通过`);
