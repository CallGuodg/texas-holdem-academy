import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const src = path.join(root, 'src');

const targets = [
  { name: 'wechat', dir: path.join(root, 'platforms', 'wechat') },
  { name: 'douyin', dir: path.join(root, 'platforms', 'douyin') }
];

function copyDirectory(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyDirectory(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

for (const target of targets) {
  const output = path.join(dist, target.name);
  // 每次构建前清空输出目录，避免历史产物（例如早期实验文件）被打进小游戏包。
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });
  copyDirectory(src, path.join(output, 'src'));
  for (const file of ['game.js', 'game.json', 'project.config.json']) {
    const source = path.join(target.dir, file);
    if (fs.existsSync(source)) {
      fs.copyFileSync(source, path.join(output, file));
    }
  }
  console.log(`built ${target.name}: ${output}`);
}

console.log('平台工程已生成。分别用微信开发者工具和抖音开发者工具打开 dist/wechat、dist/douyin。');
