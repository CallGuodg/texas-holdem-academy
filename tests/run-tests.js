'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
[
  'src/core/utils.js',
  'src/core/cards.js',
  'src/core/evaluator.js',
  'src/core/engine.js',
  'src/core/ai.js',
  'src/core/levels.js',
  'src/game/theme.js',
  'src/game/app.js'
].forEach((file) => require(path.join(root, file)));
const TH = globalThis.TH;
const Cards = TH.Cards;
const Evaluator = TH.Evaluator;
const Engine = TH.Engine;
const AI = TH.AI;
const Levels = TH.Levels;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`  FAIL ${name}`);
    console.error(`       ${error.message}`);
  }
}

function hand(codes) {
  return codes.map(Cards.parseCard);
}

function evalHand(codes) {
  return Evaluator.bestFive(hand(codes));
}

function levelConfig(level) {
  return {
    playerNames: Levels.PLAYER_NAMES,
    styles: Levels.PLAYER_STYLES,
    buttonIndex: level.buttonIndex,
    stack: level.stack,
    blinds: level.blinds,
    seed: level.seed,
    hands: level.hands,
    board: level.board
  };
}

console.log('\n牌型评估');

test('识别皇家同花顺并领先四条', () => {
  const royal = evalHand(['As', 'Ks', 'Qs', 'Js', 'Ts', '2d', '3c']);
  const quads = evalHand(['9s', '9h', '9d', '9c', '2s', '3d', '4h']);
  assert.equal(royal.category, 8);
  assert.ok(Evaluator.compareHands(royal, quads) > 0);
});

test('识别 A2345 轮子顺子，最高牌为 5', () => {
  const wheel = evalHand(['As', '2d', '3c', '4h', '5s', 'Kd', 'Qc']);
  assert.equal(wheel.category, 4);
  assert.equal(wheel.key[1], 5);
});

test('同花高于顺子', () => {
  const flush = evalHand(['8c', '6c', '9c', 'Tc', 'Jc', '2d', '3s']);
  const straight = evalHand(['7d', '8d', '9c', 'Tc', 'Jc', '2d', '3s']);
  assert.equal(flush.name, '同花');
  assert.equal(straight.name, '顺子');
  assert.ok(Evaluator.compareHands(flush, straight) > 0);
});

test('踢脚决定一对的大小', () => {
  const aceKing = evalHand(['As', 'Ad', 'Kc', '9h', '4s', '2d', '7c']);
  const aceQueen = evalHand(['Ah', 'Ac', 'Qc', '9h', '4s', '2d', '7c']);
  assert.ok(Evaluator.compareHands(aceKing, aceQueen) > 0);
});

test('最佳五张可以完全来自公共牌', () => {
  const result = evalHand(['2c', '3d', 'As', 'Ks', 'Qs', 'Js', 'Ts']);
  assert.equal(result.category, 8);
  assert.deepEqual(result.cards.map((card) => card.id).sort(), ['As', 'Js', 'Ks', 'Qs', 'Ts']);
});

console.log('\n牌局引擎');

test('三人桌翻牌前由按钮位先行动', () => {
  const engine = new Engine();
  engine.start({
    playerNames: ['A', 'B', 'C'],
    styles: ['hero', 'rock', 'balanced'],
    buttonIndex: 0,
    stack: 1000,
    blinds: [10, 20],
    seed: 1,
    hands: [['Ah', 'Ad'], ['Kh', 'Kd'], ['Qh', 'Qd']],
    board: ['2c', '3c', '4c', '5d', '7h']
  });
  assert.equal(engine.getState().actingIndex, 0);
  assert.equal(engine.getLegalActions(0).callAmount, 20);
});

test('面对下注不能过牌', () => {
  const engine = new Engine();
  engine.start({
    playerNames: ['A', 'B', 'C'],
    styles: ['hero', 'rock', 'balanced'],
    buttonIndex: 0,
    stack: 1000,
    blinds: [10, 20],
    seed: 2,
    hands: [['Ah', 'Ad'], ['Kh', 'Kd'], ['Qh', 'Qd']],
    board: ['2c', '3c', '4c', '5d', '7h']
  });
  assert.equal(engine.getState().actingIndex, 0);
  assert.throws(() => engine.act(0, 'check'), /不能过牌/);
});

test('全下后自动发完公共牌并保持筹码守恒', () => {
  const engine = new Engine();
  engine.start({
    playerNames: ['A', 'B', 'C'],
    styles: ['hero', 'rock', 'balanced'],
    buttonIndex: 0,
    stacks: [100, 100, 500],
    blinds: [10, 20],
    seed: 3,
    hands: [['Ah', 'Ad'], ['Kh', 'Kd'], ['Qh', 'Qd']],
    board: ['2c', '3c', '4c', '5d', '7h']
  });
  engine.act(0, 'raise', 100);
  engine.act(1, 'call');
  engine.act(2, 'call');
  const state = engine.getState();
  assert.equal(state.status, 'complete');
  assert.equal(state.community.length, 5);
  assert.equal(state.players.reduce((sum, player) => sum + player.stack, 0), 700);
});

test('所有关卡可完整运行且筹码不丢失', () => {
  Levels.list.forEach((level) => {
    const engine = new Engine();
    engine.start(levelConfig(level));
    const rng = TH.Utils.mulberry32(level.seed + 99);
    let steps = 0;
    while (engine.getState().status === 'betting') {
      const state = engine.getState();
      assert.notEqual(state.actingIndex, null, `第 ${level.id} 关行动指针为空`);
      const action = AI.chooseAction(engine, state.actingIndex, rng, { policy: 'passive' });
      engine.act(state.actingIndex, action.type, action.amount);
      steps += 1;
      assert.ok(steps < 250, `第 ${level.id} 关疑似死循环`);
    }
    assert.equal(engine.getState().status, 'complete', `第 ${level.id} 关未结束`);
    const total = engine.getState().players.reduce((sum, player) => sum + player.stack, 0);
    assert.equal(total, level.stack * 6, `第 ${level.id} 关筹码不守恒`);
  });
});

test('关卡配置没有重复牌面且牌型符合教学目标', () => {
  Levels.list.forEach((level) => {
    const codes = level.hands.flat().concat(level.board);
    assert.equal(new Set(codes).size, codes.length, `第 ${level.id} 关有重复牌面`);
  });

  assert.equal(evalHand(['Ah', '2c', 'Kh', 'Qh', '9h', '4h', '3s']).name, '同花');
  assert.equal(evalHand(['8c', '6c', '9c', 'Tc', 'Jc', '2d', '3s']).name, '同花');
  assert.equal(evalHand(['Js', 'Jh', 'Jd', '7s', '4h', '9c', '2s']).name, '三条');
});

test('12 关按推荐决策可通过完整应用流程', () => {
  const store = {};
  const platform = {
    ctx: {},
    width: 390,
    height: 844,
    storageGet(key) { return store[key] || null; },
    storageSet(key, value) { store[key] = value; },
    raf() { return 0; },
    onTap() {},
    onResize() {}
  };
  const app = new TH.App(platform, { unlockAll: true, skipIntro: true });

  Levels.list.forEach((level) => {
    app.startLevel(level.id, { skipIntro: true, force: true });
    let guard = 0;
    while (guard < 400) {
      const state = app.engine.getState();
      if (app.overlay === 'result') break;
      if (app.overlay === 'feedback') {
        app._continueFeedback();
        guard += 1;
        continue;
      }
      if (app.overlay === 'showdown') {
        app._openResult();
        guard += 1;
        continue;
      }
      if (state.status === 'complete' || app.forceEnd) {
        app._showShowdown();
        guard += 1;
        continue;
      }
      if (state.actingIndex === 0) {
        app._prepareHeroPrompt(true);
        const legal = app.engine.getLegalActions(0);
        const checkpoint = app.activeCheckpoint;
        let action = legal.canCheck ? 'check' : 'call';
        let amount;
        if (checkpoint) {
          if (checkpoint.accept.indexOf('fold') !== -1) {
            action = 'fold';
          } else if (checkpoint.accept.indexOf('raise') !== -1) {
            action = 'raise';
            if (checkpoint.betRange) {
              const fraction = (checkpoint.betRange[0] + checkpoint.betRange[1]) / 2;
              const size = TH.Utils.roundToChip(legal.pot * fraction, 10);
              amount = legal.isBet ? size : legal.currentBet + size;
            } else {
              amount = legal.minRaiseTo;
            }
            amount = TH.Utils.clamp(amount, legal.minRaiseTo, legal.maxRaiseTo);
          } else if (checkpoint.accept.indexOf('call') !== -1 && legal.canCall) {
            action = 'call';
          } else if (checkpoint.accept.indexOf('check') !== -1 && legal.canCheck) {
            action = 'check';
          }
        }
        app._heroAct(action, amount);
      } else {
        app._aiAct();
      }
      guard += 1;
    }

    assert.ok(guard < 400, `第 ${level.id} 关应用流程疑似死循环`);
    assert.equal(app.progress.completed[level.id], true, `第 ${level.id} 关未完成`);
    assert.equal(app.decisions.length, level.checkpoints.length, `第 ${level.id} 关有检查点未触发`);
    assert.ok(app.decisions.every((decision) => decision.correct), `第 ${level.id} 关推荐决策被判错`);
  });
});

console.log(`\n结果: ${passed} 通过, ${failed} 失败\n`);
if (failed > 0) process.exit(1);
