(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});
  var T = TH.Theme;
  var C = T.colors;
  var Engine = TH.Engine;
  var AI = TH.AI;
  var Levels = TH.Levels;
  var Cards = TH.Cards;
  var Utils = TH.Utils;

  var ACTION_TEXT = {
    fold: '弃牌',
    check: '过牌',
    call: '跟注',
    raise: '加注'
  };

  var AVATAR_COLORS = {
    hero: '#174A38',
    rock: '#4B6270',
    caller: '#84633E',
    aggressive: '#8B4A40',
    balanced: '#506B55'
  };

  function App(platform, options) {
    this.p = platform;
    this.ctx = platform.ctx;
    this.options = options || {};
    this.w = platform.width || 390;
    this.h = platform.height || 844;
    this.engine = new Engine();
    this.screen = 'home';
    this.overlay = null;
    this.level = null;
    this.hits = [];
    this.progress = this._readProgress();
    this.rng = Utils.mulberry32(1);
    this.time = 0;
    this.lastFrame = 0;
    this.aiWait = 0;
    this.resultWait = 0;
    this.resultShown = false;
    this.forceEnd = false;
    this.activeCheckpoint = null;
    this.checkpointUsed = {};
    this.planUse = {};
    this.decisions = [];
    this.feedback = null;
    this.raiseState = null;
    this.hintIndex = 0;
    this.toastText = '';
    this.toastUntil = 0;
    this.page = 0;
    this.heroTurnKey = null;
    this.revealStart = 0;
    this.lastCommunityCount = 0;
    this.previewCards = [
      Cards.parseCard('Ks'),
      Cards.parseCard('Qh'),
      Cards.parseCard('7d')
    ];
    this.previewHole = [Cards.parseCard('Ah'), Cards.parseCard('Ad')];
    this._loop = this._loop.bind(this);
  }

  App.prototype.start = function () {
    if (this.options.screen === 'map') this.openMap();
    if (this.options.level) {
      this.startLevel(this.options.level, {
        skipIntro: this.options.skipIntro !== false,
        force: true
      });
    }
    this.p.raf(this._loop);
  };

  App.prototype.resize = function (width, height) {
    this.w = width || this.p.width || this.w;
    this.h = height || this.p.height || this.h;
  };

  App.prototype._readProgress = function () {
    var raw = this.p.storageGet('th_progress_v1');
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (error) { data = null; }
    }
    if (!data || typeof data !== 'object') {
      data = { completed: {}, stars: {}, lastLevel: 1 };
    }
    data.completed = data.completed || {};
    data.stars = data.stars || {};
    data.lastLevel = data.lastLevel || 1;
    return data;
  };

  App.prototype._saveProgress = function () {
    this.p.storageSet('th_progress_v1', JSON.stringify(this.progress));
  };

  App.prototype._unlocked = function (levelId) {
    if (this.options.unlockAll) return true;
    if (levelId === 1) return true;
    return !!this.progress.completed[levelId - 1];
  };

  App.prototype._nextLevelId = function () {
    var id = 1;
    while (id <= Levels.list.length && this.progress.completed[id]) id += 1;
    return Math.min(id, Levels.list.length);
  };

  App.prototype.openHome = function () {
    this.screen = 'home';
    this.overlay = null;
    this.level = null;
    this.raiseState = null;
  };

  App.prototype.openMap = function () {
    this.screen = 'map';
    this.overlay = null;
    this.level = null;
    this.raiseState = null;
    var last = Number(this.progress.lastLevel || 1);
    this.page = last > 6 ? 1 : 0;
  };

  App.prototype.startLevel = function (id, options) {
    var opts = options || {};
    var level = Levels.get(id);
    if (!level) return;
    if (!this._unlocked(level.id) && !opts.force) {
      this._toast('先完成上一课，再解锁这一关。');
      return;
    }
    this.level = level;
    this.engine = new Engine();
    this.engine.start({
      playerNames: Levels.PLAYER_NAMES,
      styles: Levels.PLAYER_STYLES,
      buttonIndex: level.buttonIndex,
      stack: level.stack,
      blinds: level.blinds,
      seed: level.seed,
      hands: level.hands,
      board: level.board
    });
    this.screen = 'table';
    this.overlay = opts.skipIntro ? null : 'intro';
    this.activeCheckpoint = null;
    this.checkpointUsed = {};
    this.planUse = {};
    this.decisions = [];
    this.feedback = null;
    this.raiseState = null;
    this.hintIndex = 0;
    this.aiWait = 0;
    this.resultWait = 0;
    this.resultShown = false;
    this.forceEnd = false;
    this.heroTurnKey = null;
    this.rng = Utils.mulberry32(level.seed + 37);
    this.revealStart = this.time;
    this.lastCommunityCount = 0;
    this.progress.lastLevel = level.id;
    this._saveProgress();
    this._prepareHeroPrompt();
  };

  App.prototype._loop = function (timestamp) {
    if (!this.lastFrame) this.lastFrame = timestamp;
    var dt = Math.min(50, timestamp - this.lastFrame);
    this.lastFrame = timestamp;
    this.time += dt / 1000;
    this.update(dt / 1000);
    this.render();
    this.p.raf(this._loop);
  };

  App.prototype.update = function (dt) {
    if (this.screen !== 'table' || !this.level) return;
    var s = this.engine.getState();
    if (s.community.length !== this.lastCommunityCount) {
      this.lastCommunityCount = s.community.length;
      this.revealStart = this.time;
    }
    if (this.overlay === 'intro' || this.overlay === 'feedback' ||
        this.overlay === 'raise' || this.overlay === 'quit' ||
        this.overlay === 'showdown') {
      this.aiWait = 0;
      return;
    }
    if (s.status === 'complete' || this.forceEnd) {
      if (!this.resultShown && this.overlay !== 'result') {
        this.resultWait += dt;
        if (this.resultWait > 0.45) this._showShowdown();
      }
      return;
    }
    if (s.status !== 'betting') return;
    if (s.actingIndex === 0) {
      this.aiWait = 0;
      this._prepareHeroPrompt();
      return;
    }
    if (s.actingIndex === null) return;
    this.aiWait += dt;
    if (this.aiWait >= 0.68) {
      this.aiWait = 0;
      this._aiAct();
    }
  };

  App.prototype._prepareHeroPrompt = function (force) {
    var s = this.engine.getState();
    if (!s || s.status !== 'betting' || s.actingIndex !== 0) {
      if (!force) this.activeCheckpoint = null;
      return;
    }
    var key = s.street + ':' + s.actionCount + ':' + s.actingIndex;
    if (!force && key === this.heroTurnKey) return;
    this.heroTurnKey = key;
    this.hintIndex = 0;
    var checkpoints = this.level.checkpoints || [];
    var found = null;
    for (var i = 0; i < checkpoints.length; i += 1) {
      if (checkpoints[i].street === s.street && !this.checkpointUsed[checkpoints[i].id]) {
        found = checkpoints[i];
        break;
      }
    }
    this.activeCheckpoint = found;
  };

  App.prototype._takePlan = function (seat, street) {
    if (!this.level.aiPlan) return null;
    var key = seat + ':' + street;
    var plans = this.level.aiPlan[key];
    if (!plans) return null;
    if (!Array.isArray(plans)) plans = [plans];
    var index = this.planUse[key] || 0;
    if (index >= plans.length) return null;
    this.planUse[key] = index + 1;
    return plans[index];
  };

  App.prototype._aiAct = function () {
    var s = this.engine.getState();
    if (s.status !== 'betting' || s.actingIndex === null) return;
    var seat = s.actingIndex;
    var plan = this._takePlan(seat, s.street);
    var action;
    try {
      action = AI.chooseAction(this.engine, seat, this.rng, {
        plan: plan,
        policy: this.level.aiPolicy
      });
      this.engine.act(seat, action.type, action.amount);
    } catch (error) {
      try {
        var legal = this.engine.getLegalActions(seat);
        if (!legal.canFold) return;
        this.engine.act(seat, legal.canCheck ? 'check' : 'call');
      } catch (fallbackError) {
        this._toast('牌局动作异常，请重新开始本关。');
      }
    }
  };

  App.prototype._actionLabel = function (type, amount, legal) {
    if (type === 'fold') return '弃牌';
    if (type === 'check') return '过牌';
    if (type === 'call') return '跟注 ' + (amount === undefined ? legal.callAmount : amount);
    if (type === 'raise') {
      return (legal && legal.isBet ? '下注 ' : '加注到 ') + amount;
    }
    return ACTION_TEXT[type] || type;
  };

  App.prototype._isCorrect = function (checkpoint, type, amount, legal) {
    if (!checkpoint) return true;
    var normalized = type === 'bet' ? 'raise' : type;
    if (checkpoint.accept.indexOf(normalized) === -1) return false;
    if (checkpoint.betRange && normalized === 'raise') {
      var size = legal.isBet ? amount : amount - legal.currentBet;
      var fraction = size / Math.max(1, legal.pot);
      if (fraction < checkpoint.betRange[0] || fraction > checkpoint.betRange[1]) return false;
    }
    return true;
  };

  App.prototype._heroAct = function (type, amount) {
    if (this.screen !== 'table' || this.overlay) return;
    var s = this.engine.getState();
    if (s.status !== 'betting' || s.actingIndex !== 0) return;
    var legal = this.engine.getLegalActions(0);
    var checkpoint = this.activeCheckpoint;
    var snapshot = {
      state: this.engine.snapshot(),
      planUse: Utils.deepClone(this.planUse)
    };
    var actualLabel = this._actionLabel(type, amount, legal);
    try {
      this.engine.act(0, type, amount);
    } catch (error) {
      this._toast(error.message);
      return;
    }

    if (checkpoint) {
      var correct = this._isCorrect(checkpoint, type, amount, legal);
      this.checkpointUsed[checkpoint.id] = true;
      var record = {
        id: checkpoint.id,
        title: checkpoint.title,
        actual: actualLabel,
        correct: correct
      };
      this.decisions.push(record);
      this.feedback = {
        correct: correct,
        checkpoint: checkpoint,
        title: correct ? '判断正确' : '再看一步',
        body: correct ? checkpoint.success : checkpoint.correction,
        explanation: checkpoint.explanation,
        snapshot: correct ? null : snapshot,
        record: record
      };
      this.overlay = 'feedback';
    } else {
      this._prepareHeroPrompt();
    }
  };

  App.prototype._retryCheckpoint = function () {
    if (!this.feedback || !this.feedback.snapshot) return;
    var record = this.feedback.record;
    this.engine.restore(this.feedback.snapshot.state);
    this.planUse = Utils.deepClone(this.feedback.snapshot.planUse);
    if (record) {
      delete this.checkpointUsed[record.id];
      if (this.decisions[this.decisions.length - 1] === record) this.decisions.pop();
    }
    this.feedback = null;
    this.overlay = null;
    this.activeCheckpoint = null;
    this.heroTurnKey = null;
    this.forceEnd = false;
    this.resultShown = false;
    this.resultWait = 0;
    this.aiWait = 0;
    this._prepareHeroPrompt(true);
  };

  App.prototype._continueFeedback = function () {
    this.feedback = null;
    this.overlay = null;
    this.heroTurnKey = null;
    if (this.level.endAfterCheckpoint) {
      this.forceEnd = true;
      this._openResult();
      return;
    }
    var s = this.engine.getState();
    if (s.status === 'complete') {
      this._showShowdown();
    } else {
      this._prepareHeroPrompt();
    }
  };

  App.prototype._showShowdown = function () {
    if (this.resultShown || !this.level) return;
    if (this.forceEnd && (!this.engine.getState().result)) {
      this._openResult();
      return;
    }
    this.resultWait = 0;
    this.overlay = 'showdown';
  };

  App.prototype._openResult = function () {
    if (this.resultShown || !this.level) return;
    this.resultShown = true;
    var level = this.level;
    var correct = this.decisions.filter(function (item) { return item.correct; }).length;
    var total = level.checkpoints.length;
    var stars = correct === total ? 3 : correct / Math.max(1, total) >= 0.6 ? 2 : 1;
    this.progress.completed[level.id] = true;
    this.progress.stars[level.id] = Math.max(Number(this.progress.stars[level.id] || 0), stars);
    this.progress.lastLevel = level.id;
    this._saveProgress();
    var s = this.engine.getState();
    var net = s.players[0].stack - s.players[0].startingStack;
    var outcome = '';
    if (level.endAfterCheckpoint) {
      outcome = '完成了一次关键弃牌训练';
    } else if (this.engine.getState().result) {
      outcome = net > 0 ? '这手牌净赢 ' + net + ' 筹码' : net < 0 ? '这手牌净输 ' + Math.abs(net) + ' 筹码' : '这手牌打平';
    } else {
      outcome = '已完成本关决策训练';
    }
    this.resultData = {
      level: level,
      correct: correct,
      total: total,
      stars: stars,
      net: net,
      outcome: outcome,
      hasNext: level.id < Levels.list.length
    };
    this.overlay = 'result';
  };

  App.prototype._nextLevel = function () {
    if (!this.level) return;
    if (this.level.id < Levels.list.length) {
      this.startLevel(this.level.id + 1, { skipIntro: false });
    } else {
      this.openMap();
      this._toast('全部课程已完成，可以随时重练。');
    }
  };

  App.prototype._toast = function (message) {
    this.toastText = message;
    this.toastUntil = this.time + 2.2;
  };

  App.prototype._showHint = function () {
    if (this.overlay) return;
    if (this.level && this.level.exam) {
      this._toast('考核关不提供策略提示。');
      return;
    }
    var cp = this.activeCheckpoint;
    if (!cp || !cp.hints || !cp.hints.length) {
      this._toast('关键决策前会出现提示。');
      return;
    }
    if (this.hintIndex >= cp.hints.length) {
      this._toast('本关提示已全部展开。');
      return;
    }
    this.hintIndex += 1;
  };

  App.prototype._openRaise = function () {
    if (this.overlay || !this.level) return;
    var legal = this.engine.getLegalActions(0);
    if (!legal.canRaise) return;
    var fractions = [0.5, 0.66, 1];
    var values = [legal.minRaiseTo];
    fractions.forEach(function (fraction) {
      var size = Utils.roundToChip(legal.pot * fraction, 10);
      var target = legal.isBet ? size : legal.currentBet + size;
      values.push(Utils.clamp(target, legal.minRaiseTo, legal.maxRaiseTo));
    });
    values.push(legal.maxRaiseTo);
    values = Utils.unique(values).sort(function (a, b) { return a - b; });
    var presets = [
      { label: '最小', amount: legal.minRaiseTo },
      { label: '半池', amount: Utils.clamp(legal.isBet ? Utils.roundToChip(legal.pot * 0.5, 10) : legal.currentBet + Utils.roundToChip(legal.pot * 0.5, 10), legal.minRaiseTo, legal.maxRaiseTo) },
      { label: '满池', amount: Utils.clamp(legal.isBet ? Utils.roundToChip(legal.pot, 10) : legal.currentBet + Utils.roundToChip(legal.pot, 10), legal.minRaiseTo, legal.maxRaiseTo) },
      { label: '全下', amount: legal.maxRaiseTo }
    ];
    this.raiseState = {
      amount: presets[1].amount,
      legal: legal,
      presets: presets
    };
    this.overlay = 'raise';
  };

  App.prototype._adjustRaise = function (direction) {
    if (!this.raiseState) return;
    var step = this.engine.getState().blinds[1];
    this.raiseState.amount = Utils.clamp(
      this.raiseState.amount + direction * step,
      this.raiseState.legal.minRaiseTo,
      this.raiseState.legal.maxRaiseTo
    );
  };

  App.prototype._confirmRaise = function () {
    if (!this.raiseState) return;
    var amount = this.raiseState.amount;
    this.raiseState = null;
    this.overlay = null;
    this._heroAct('raise', amount);
  };

  App.prototype._hit = function (x, y, w, h, handler, layer) {
    this.hits.push({ x: x, y: y, w: w, h: h, handler: handler, layer: layer || 'base' });
  };

  App.prototype._button = function (rect, label, options, handler, layer) {
    var opts = options || {};
    T.button(this.ctx, {
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      subLabel: opts.subLabel
    }, label, opts);
    if (!opts.disabled) this._hit(rect.x, rect.y, rect.w, rect.h, handler, layer);
  };

  App.prototype.handleTap = function (x, y) {
    var layer = this.overlay ? 'overlay' : 'base';
    for (var i = this.hits.length - 1; i >= 0; i -= 1) {
      var hit = this.hits[i];
      if (hit.layer !== layer) continue;
      if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
        hit.handler();
        return;
      }
    }
  };

  App.prototype.render = function () {
    var ctx = this.ctx;
    this.hits = [];
    ctx.clearRect(0, 0, this.w, this.h);
    this._paperBackground();
    if (this.screen === 'home') this._renderHome();
    else if (this.screen === 'map') this._renderMap();
    else if (this.screen === 'table') this._renderTable();
    if (this.overlay === 'intro') this._renderIntro();
    else if (this.overlay === 'feedback') this._renderFeedback();
    else if (this.overlay === 'showdown') this._renderShowdown();
    else if (this.overlay === 'result') this._renderResult();
    else if (this.overlay === 'raise') this._renderRaise();
    else if (this.overlay === 'quit') this._renderQuit();
    if (this.time < this.toastUntil) this._renderToast();
  };

  App.prototype._paperBackground = function () {
    var ctx = this.ctx;
    var gradient = ctx.createLinearGradient(0, 0, 0, this.h);
    gradient.addColorStop(0, '#F7F1E4');
    gradient.addColorStop(1, '#EEE3CF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.strokeStyle = 'rgba(134, 101, 50, 0.055)';
    ctx.lineWidth = 0.7;
    var gap = 34;
    for (var x = -this.h; x < this.w + this.h; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + this.h, this.h);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(23, 74, 56, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(this.w + 42, 96, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-18, this.h - 86, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  App.prototype._drawTopMark = function () {
    T.crest(this.ctx, 30, 30, 15);
    T.text(this.ctx, 'TEXAS HOLD’EM', 54, 27, {
      font: T.sans(10, 500),
      color: C.green
    });
    T.text(this.ctx, '教学牌桌 · 首版', 54, 42, {
      font: T.sans(9, 400),
      color: C.muted
    });
    T.text(this.ctx, 'v0.1', this.w - 24, 32, {
      font: T.sans(10, 500),
      color: C.brassDark,
      align: 'right'
    });
  };

  App.prototype._renderHome = function () {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;
    var compact = h < 740;
    this._drawTopMark();

    T.text(ctx, '德州', 24, compact ? 99 : 119, {
      font: T.serif(compact ? 38 : 46, 500),
      color: C.greenDeep
    });
    T.text(ctx, '新手村', 24 + (compact ? 74 : 94), compact ? 99 : 119, {
      font: T.serif(compact ? 38 : 46, 500),
      color: C.greenDeep
    });
    T.text(ctx, '把每一手牌，读成一堂课。', 25, compact ? 130 : 155, {
      font: T.serif(compact ? 15 : 17, 400),
      color: C.inkSoft
    });
    T.text(ctx, '从牌型到位置，再到下注尺度。12 个短局关卡，边玩边学。', 25, compact ? 151 : 179, {
      font: T.sans(11, 400),
      color: C.muted
    });

    var ctaY = h - (compact ? 139 : 156);
    var featureY = ctaY - 68;
    var tableY = compact ? 170 : 205;
    var tableH = Math.max(200, featureY - 18 - tableY);
    var table = { x: 22, y: tableY, w: w - 44, h: tableH };
    this._drawHomeTable(table);

    var featureGap = 8;
    var featureW = (w - 48 - featureGap * 2) / 3;
    var features = [
      ['12', '短局关卡'],
      ['AI', '单人对手'],
      ['0', '真钱投入']
    ];
    features.forEach(function (item, index) {
      var x = 24 + index * (featureW + featureGap);
      T.fillRoundRect(ctx, x, featureY, featureW, 48, 10, 'rgba(251, 247, 236, 0.7)');
      T.strokeRoundRect(ctx, x, featureY, featureW, 48, 10, C.line, 0.7);
      T.text(ctx, item[0], x + 12, featureY + 21, {
        font: T.serif(19, 500),
        color: C.brassDark
      });
      T.text(ctx, item[1], x + 12, featureY + 37, {
        font: T.sans(9, 400),
        color: C.muted
      });
    });

    var nextLevel = this._nextLevelId();
    var anyProgress = Object.keys(this.progress.completed).length > 0;
    this._button({
      x: 24,
      y: ctaY,
      w: w - 48,
      h: 54
    }, anyProgress ? '继续第 ' + nextLevel + ' 课' : '开始第一课', {
      variant: 'primary',
      fontSize: 15,
      shadow: true
    }, function () {
      this.startLevel(nextLevel, { skipIntro: false });
    }.bind(this));

    this._button({
      x: 24,
      y: ctaY + 62,
      w: w - 48,
      h: 40
    }, '查看课程地图', {
      variant: 'secondary',
      fontSize: 13
    }, this.openMap.bind(this));

    T.text(ctx, '无真钱 · 无充值 · 仅用于规则与策略学习', w / 2, h - 16, {
      font: T.sans(9, 400),
      color: C.muted,
      align: 'center'
    });
  };

  App.prototype._drawHomeTable = function (table) {
    var ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = 'rgba(20, 36, 28, 0.2)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 7;
    T.fillRoundRect(ctx, table.x, table.y, table.w, table.h, 24, '#6D4C33');
    ctx.shadowColor = 'transparent';
    var inset = 5;
    var gradient = ctx.createRadialGradient(
      table.x + table.w / 2, table.y + table.h * 0.48, 20,
      table.x + table.w / 2, table.y + table.h * 0.48, table.w * 0.72
    );
    gradient.addColorStop(0, '#2A624C');
    gradient.addColorStop(1, '#123C2D');
    T.fillRoundRect(ctx, table.x + inset, table.y + inset, table.w - inset * 2, table.h - inset * 2, 20, gradient);
    T.strokeRoundRect(ctx, table.x + 12, table.y + 12, table.w - 24, table.h - 24, 16, 'rgba(217, 192, 141, 0.58)', 0.8);
    T.crest(ctx, table.x + table.w / 2, table.y + table.h * 0.42, Math.min(34, table.h * 0.11), {
      fill: 'rgba(13, 52, 39, 0.48)',
      stroke: 'rgba(184, 147, 85, 0.4)'
    });

    var boardW = Math.min(38, table.w * 0.11);
    var boardH = boardW * 1.42;
    var boardGap = 6;
    var boardTotal = boardW * 3 + boardGap * 2;
    var boardY = table.y + table.h * 0.32;
    this.previewCards.forEach(function (card, index) {
      T.card(ctx, card, table.x + table.w / 2 - boardTotal / 2 + index * (boardW + boardGap), boardY, boardW, boardH);
    });

    var holeW = Math.min(46, table.w * 0.13);
    var holeH = holeW * 1.42;
    var holeY = boardY + boardH + 15;
    this.previewHole.forEach(function (card, index) {
      T.card(ctx, card, table.x + table.w / 2 - (holeW * 2 + 7) / 2 + index * (holeW + 7), holeY, holeW, holeH, {
        shadow: true
      });
    });

    T.pill(ctx, table.x + 14, table.y + 14, 104, 24, 'rgba(247, 241, 228, 0.13)', 'rgba(217, 192, 141, 0.3)');
    T.text(ctx, '第一课 · 认识摊牌', table.x + 66, table.y + 30, {
      font: T.sans(10, 500),
      color: C.brassLight,
      align: 'center',
      baseline: 'middle'
    });

    T.text(ctx, 'TEXAS HOLD’EM', table.x + table.w / 2, table.y + table.h - 19, {
      font: T.sans(9, 500),
      color: 'rgba(217, 192, 141, 0.54)',
      align: 'center'
    });

    T.chip(ctx, table.x + table.w - 36, table.y + table.h - 42, 9, C.brass);
    T.chip(ctx, table.x + table.w - 53, table.y + table.h - 47, 7, '#A95145');
    T.chip(ctx, table.x + 34, table.y + table.h - 42, 8, '#3A6D58');
  };

  App.prototype._backButton = function (handler) {
    var ctx = this.ctx;
    ctx.save();
    T.fillRoundRect(ctx, 18, 18, 34, 34, 17, 'rgba(251, 247, 236, 0.72)');
    T.strokeRoundRect(ctx, 18, 18, 34, 34, 17, C.lineStrong, 0.7);
    T.text(ctx, '‹', 35, 35, {
      font: T.serif(27, 500),
      color: C.green,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
    this._hit(12, 12, 46, 46, handler);
  };

  App.prototype._renderMap = function () {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;
    this._backButton(this.openHome.bind(this));
    T.text(ctx, '课程地图', 62, 31, {
      font: T.serif(18, 500),
      color: C.greenDeep
    });
    var completedCount = Object.keys(this.progress.completed).length;
    T.text(ctx, completedCount + ' / 12 已完成', w - 22, 31, {
      font: T.sans(10, 500),
      color: C.brassDark,
      align: 'right'
    });
    T.text(ctx, '按顺序闯关，也可以回到已解锁课程重练。', 22, 52, {
      font: T.sans(10, 400),
      color: C.muted
    });

    var gap = 8;
    var tabW = (w - 44 - gap) / 2;
    var tabs = ['基础篇 · 1—6', '策略篇 · 7—12'];
    var self = this;
    tabs.forEach(function (label, index) {
      var x = 22 + index * (tabW + gap);
      var active = self.page === index;
      T.fillRoundRect(ctx, x, 74, tabW, 34, 9, active ? C.green : 'rgba(251, 247, 236, 0.55)');
      T.strokeRoundRect(ctx, x, 74, tabW, 34, 9, active ? C.green : C.line, 0.7);
      T.text(ctx, label, x + tabW / 2, 91, {
        font: T.sans(11, active ? 500 : 400),
        color: active ? C.ivory : C.inkSoft,
        align: 'center',
        baseline: 'middle'
      });
      self._hit(x, 74, tabW, 34, function () {
        self.page = index;
      });
    });

    var startId = this.page * 6 + 1;
    var top = 122;
    var bottom = h - (h < 720 ? 96 : 120);
    var rowGap = 10;
    var cardH = Math.min(166, Math.max(116, (bottom - top - rowGap * 2) / 3));
    var cardW = (w - 44 - 10) / 2;
    for (var i = 0; i < 6; i += 1) {
      var levelId = startId + i;
      var level = Levels.get(levelId);
      var row = Math.floor(i / 2);
      var col = i % 2;
      this._renderLevelCard(level, 22 + col * (cardW + 10), top + row * (cardH + rowGap), cardW, cardH);
    }

    var noteY = top + 3 * cardH + 2 * rowGap + 12;
    if (noteY < h - 50) {
      T.fillRoundRect(ctx, 22, noteY, w - 44, Math.min(70, h - noteY - 20), 12, 'rgba(231, 218, 192, 0.7)');
      T.text(ctx, '学习建议', 34, noteY + 20, {
        font: T.sans(10, 500),
        color: C.brassDark
      });
      T.paragraph(ctx, this.page === 0 ? '先在牌桌上做决定，再看复盘。答错可以直接重试当前决策。' : '策略关更看重选择理由，不以单次输赢评价决策质量。', 34, noteY + 38, w - 68, {
        font: T.sans(10, 400),
        color: C.inkSoft,
        lineHeight: 16,
        maxLines: 2
      });
    }
  };

  App.prototype._renderLevelCard = function (level, x, y, w, h) {
    var ctx = this.ctx;
    var unlocked = this._unlocked(level.id);
    var stars = Number(this.progress.stars[level.id] || 0);
    var completed = !!this.progress.completed[level.id];
    T.fillRoundRect(ctx, x, y, w, h, 13, unlocked ? C.ivory : 'rgba(245, 239, 226, 0.6)');
    T.strokeRoundRect(ctx, x, y, w, h, 13, completed ? 'rgba(184, 147, 85, 0.65)' : C.line, completed ? 1 : 0.7);

    T.text(ctx, level.id < 10 ? '0' + level.id : String(level.id), x + 14, y + 29, {
      font: T.serif(22, 500),
      color: unlocked ? C.brassDark : C.muted
    });
    T.text(ctx, level.chapter === 1 ? '牌桌' : level.chapter === 2 ? '行动' : level.chapter === 3 ? '赔率' : '策略', x + w - 12, y + 22, {
      font: T.sans(8, 500),
      color: unlocked ? C.greenLight : C.muted,
      align: 'right'
    });
    T.text(ctx, level.title, x + 14, y + 56, {
      font: T.serif(h < 140 ? 14 : 16, 500),
      color: unlocked ? C.greenDeep : C.muted
    });
    T.paragraph(ctx, level.subtitle, x + 14, y + 76, w - 28, {
      font: T.sans(9.5, 400),
      color: unlocked ? C.inkSoft : C.muted,
      lineHeight: 15,
      maxLines: 2
    });

    var starY = y + h - 17;
    for (var i = 0; i < 3; i += 1) {
      T.drawStar(ctx, x + 20 + i * 16, starY, 5.6, 2.5,
        i < stars ? C.brass : 'transparent',
        i < stars ? C.brassDark : 'rgba(122, 128, 120, 0.35)');
    }
    T.text(ctx, completed ? '已完成' : unlocked ? '可学习' : '未解锁', x + w - 12, starY + 3, {
      font: T.sans(8.5, 500),
      color: completed ? C.success : unlocked ? C.brassDark : C.muted,
      align: 'right'
    });

    if (!unlocked) {
      ctx.save();
      T.fillRoundRect(ctx, x, y, w, h, 13, 'rgba(244, 238, 223, 0.52)');
      ctx.beginPath();
      ctx.arc(x + w - 23, y + 26, 7, Math.PI, 0);
      ctx.strokeStyle = C.muted;
      ctx.lineWidth = 1;
      ctx.stroke();
      T.fillRoundRect(ctx, x + w - 32, y + 26, 18, 14, 3, 'rgba(122, 128, 120, 0.25)');
      ctx.restore();
    } else {
      this._hit(x, y, w, h, function () {
        this.startLevel(level.id, { skipIntro: false });
      }.bind(this));
    }
  };

  App.prototype._renderTable = function () {
    var ctx = this.ctx;
    var s = this.engine.getState();
    if (!s) return;
    var topH = 58;
    var actionH = Utils.clamp(this.h * 0.28, 214, 244);
    var table = {
      x: 12,
      y: topH + 4,
      w: this.w - 24,
      h: this.h - topH - actionH - 14
    };
    this._renderTableTopBar();

    ctx.save();
    ctx.shadowColor = 'rgba(23, 42, 31, 0.22)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 7;
    T.fillRoundRect(ctx, table.x, table.y, table.w, table.h, 24, '#6C4B32');
    ctx.shadowColor = 'transparent';
    var gradient = ctx.createRadialGradient(
      table.x + table.w / 2, table.y + table.h * 0.5, 20,
      table.x + table.w / 2, table.y + table.h * 0.5, table.w * 0.76
    );
    gradient.addColorStop(0, '#2B634D');
    gradient.addColorStop(1, '#10382B');
    T.fillRoundRect(ctx, table.x + 5, table.y + 5, table.w - 10, table.h - 10, 20, gradient);
    T.strokeRoundRect(ctx, table.x + 13, table.y + 13, table.w - 26, table.h - 26, 16, 'rgba(217, 192, 141, 0.58)', 0.8);
    T.strokeRoundRect(ctx, table.x + 18, table.y + 18, table.w - 36, table.h - 36, 13, 'rgba(217, 192, 141, 0.18)', 0.6);
    T.text(ctx, 'NO LIMIT · TEXAS HOLD’EM', table.x + table.w / 2, table.y + table.h - 22, {
      font: T.sans(7.5, 500),
      color: 'rgba(217, 192, 141, 0.36)',
      align: 'center'
    });
    ctx.restore();

    var positions = this._seatPositions(table);
    for (var i = 1; i < s.players.length; i += 1) {
      this._renderAISeat(s.players[i], positions[i], s, table);
    }
    this._renderCommunity(table, s);
    this._renderHeroSeat(s.players[0], positions[0], s, table);
    this._renderActionPanel(table, s);
  };

  App.prototype._renderTableTopBar = function () {
    var ctx = this.ctx;
    var self = this;
    this._backButton(function () { self.overlay = 'quit'; });
    T.text(ctx, '第 ' + this.level.id + ' 课 · ' + this.level.title, this.w / 2, 29, {
      font: T.serif(15, 500),
      color: C.greenDeep,
      align: 'center'
    });
    T.text(ctx, this.level.chapter === 1 ? '牌桌基础' : this.level.chapter === 2 ? '行动与位置' : this.level.chapter === 3 ? '读牌与赔率' : '基础策略', this.w / 2, 45, {
      font: T.sans(9, 400),
      color: C.muted,
      align: 'center'
    });
    var hintW = 46;
    var hintX = this.w - 22 - hintW;
    T.fillRoundRect(ctx, hintX, 17, hintW, 28, 9, this.level.exam ? 'rgba(174, 69, 59, 0.08)' : 'rgba(184, 147, 85, 0.12)');
    T.strokeRoundRect(ctx, hintX, 17, hintW, 28, 9, this.level.exam ? 'rgba(174, 69, 59, 0.3)' : 'rgba(134, 101, 50, 0.35)', 0.7);
    T.text(ctx, this.level.exam ? '考核' : '提示', hintX + hintW / 2, 31, {
      font: T.sans(10, 500),
      color: this.level.exam ? C.redDark : C.brassDark,
      align: 'center',
      baseline: 'middle'
    });
    this._hit(hintX, 17, hintW, 28, this._showHint.bind(this));
  };

  App.prototype._seatPositions = function (table) {
    var rel = [
      { x: 0.50, y: 0.84 },
      { x: 0.12, y: 0.29 },
      { x: 0.33, y: 0.18 },
      { x: 0.50, y: 0.13 },
      { x: 0.67, y: 0.18 },
      { x: 0.88, y: 0.29 }
    ];
    return rel.map(function (item) {
      return {
        x: table.x + table.w * item.x,
        y: table.y + table.h * item.y
      };
    });
  };

  App.prototype._renderAISeat = function (player, position, state, table) {
    var ctx = this.ctx;
    var active = state.status === 'betting' && state.actingIndex === player.id;
    var folded = player.folded;
    var showdown = state.status === 'complete' && state.result && state.result.type === 'showdown';
    ctx.save();
    if (folded) ctx.globalAlpha = 0.42;
    if (active) {
      var pulse = 0.55 + Math.sin(this.time * 4.2) * 0.2;
      ctx.beginPath();
      ctx.arc(position.x, position.y, 18, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(217, 192, 141, ' + pulse + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(position.x, position.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = AVATAR_COLORS[player.style] || C.greenMid;
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 192, 141, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    T.text(ctx, player.name.slice(0, 1), position.x, position.y + 1, {
      font: T.serif(10, 500),
      color: C.ivory,
      align: 'center',
      baseline: 'middle'
    });

    T.text(ctx, player.name, position.x, position.y + 23, {
      font: T.sans(9.5, 500),
      color: C.ivory,
      align: 'center'
    });
    T.chip(ctx, position.x - 12, position.y + 34, 3.2, C.brass);
    T.text(ctx, Utils.formatChips(player.stack), position.x + 4, position.y + 37, {
      font: T.sans(8.5, 400),
      color: 'rgba(251, 247, 236, 0.72)',
      align: 'right'
    });

    var cardW = 15;
    var cardH = 21;
    var showFace = showdown && !player.folded;
    T.card(ctx, showFace ? player.hole[0] : null, position.x - cardW - 2, position.y + 42, cardW, cardH, { shadow: false });
    T.card(ctx, showFace ? player.hole[1] : null, position.x + 2, position.y + 42, cardW, cardH, { shadow: false });

    if (player.id === state.buttonIndex) this._dealerButton(position.x + 17, position.y - 12);
    if (player.id === state.sbIndex) this._roleTag(position.x - 29, position.y - 3, 'SB');
    if (player.id === state.bbIndex) this._roleTag(position.x - 29, position.y - 3, 'BB');

    var action = player.lastAction && player.lastAction.street === state.street
      ? player.lastAction.label
      : active ? '思考中' : '';
    if (folded) action = '弃牌';
    if (action) {
      var label = action.length > 8 ? action.slice(0, 8) : action;
      var width = Math.min(64, Math.max(32, label.length * 9 + 12));
      var fill = action.indexOf('弃牌') !== -1 ? 'rgba(34, 47, 40, 0.72)'
        : active ? 'rgba(184, 147, 85, 0.9)' : 'rgba(251, 247, 236, 0.16)';
      var color = active ? C.greenDeep : C.ivory;
      T.pill(ctx, position.x - width / 2, position.y + 67, width, 16, fill, 'rgba(217, 192, 141, 0.25)');
      T.text(ctx, label, position.x, position.y + 75, {
        font: T.sans(8, active ? 500 : 400),
        color: color,
        align: 'center',
        baseline: 'middle'
      });
    }
    ctx.restore();
  };

  App.prototype._dealerButton = function (x, y) {
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = C.brass;
    ctx.fill();
    T.text(ctx, 'D', x, y + 1, {
      font: T.serif(7, 500),
      color: C.greenDeep,
      align: 'center',
      baseline: 'middle'
    });
  };

  App.prototype._roleTag = function (x, y, label) {
    T.text(this.ctx, label, x, y, {
      font: T.sans(7, 500),
      color: 'rgba(217, 192, 141, 0.8)',
      align: 'center'
    });
  };

  App.prototype._renderCommunity = function (table, state) {
    var ctx = this.ctx;
    var w = this.w;
    var cardW = Math.min(50, (w - 92) / 5 - 5);
    var cardH = cardW * 1.42;
    var gap = 5;
    var total = cardW * 5 + gap * 4;
    var startX = table.x + table.w / 2 - total / 2;
    var y = table.y + table.h * 0.48;
    var heroBest = null;
    if (state.status === 'complete' && state.result && state.result.type === 'showdown' && state.result.showdown.length) {
      var heroShow = state.result.showdown.filter(function (item) { return item.seat === 0; })[0];
      if (heroShow) heroBest = heroShow.hand.cards.map(function (card) { return card.id; });
    }

    var pot = state.status === 'complete' && state.result ? state.result.pot : this.engine.getPot();
    T.text(ctx, this.engine.streetName(), table.x + table.w / 2, y - 52, {
      font: T.sans(8.5, 500),
      color: 'rgba(217, 192, 141, 0.7)',
      align: 'center'
    });
    var pillW = 112;
    T.pill(ctx, table.x + table.w / 2 - pillW / 2, y - 39, pillW, 25, 'rgba(9, 36, 26, 0.62)', 'rgba(217, 192, 141, 0.3)');
    T.chip(ctx, table.x + table.w / 2 - pillW / 2 + 15, y - 26.5, 6.5, C.brass);
    T.text(ctx, '底池 ' + Utils.formatChips(pot), table.x + table.w / 2 + 7, y - 26, {
      font: T.sans(10, 500),
      color: C.ivory,
      align: 'center',
      baseline: 'middle'
    });

    var elapsed = this.time - this.revealStart;
    for (var i = 0; i < 5; i += 1) {
      var x = startX + i * (cardW + gap);
      if (i < state.community.length) {
        var reveal = Utils.easeOutCubic(Utils.clamp((elapsed - i * 0.045) / 0.28, 0, 1));
        ctx.save();
        ctx.globalAlpha = 0.3 + reveal * 0.7;
        var selected = heroBest && heroBest.indexOf(state.community[i].id) !== -1;
        T.card(ctx, state.community[i], x, y + (1 - reveal) * 12, cardW, cardH, {
          selected: selected,
          shadow: true
        });
        ctx.restore();
      } else {
        T.fillRoundRect(ctx, x, y, cardW, cardH, 6, 'rgba(251, 247, 236, 0.055)');
        T.strokeRoundRect(ctx, x, y, cardW, cardH, 6, 'rgba(217, 192, 141, 0.2)', 0.7);
        T.text(ctx, '·', x + cardW / 2, y + cardH / 2, {
          font: T.serif(16, 500),
          color: 'rgba(217, 192, 141, 0.28)',
          align: 'center',
          baseline: 'middle'
        });
      }
    }
  };

  App.prototype._renderHeroSeat = function (player, position, state, table) {
    var ctx = this.ctx;
    var cardW = Math.min(54, this.w * 0.14);
    var cardH = cardW * 1.42;
    var gap = 7;
    var total = cardW * 2 + gap;
    var y = table.y + table.h - cardH - 26;
    var heroBest = null;
    if (state.status === 'complete' && state.result && state.result.type === 'showdown') {
      var heroShow = state.result.showdown.filter(function (item) { return item.seat === 0; })[0];
      if (heroShow) heroBest = heroShow.hand.cards.map(function (card) { return card.id; });
    }
    for (var i = 0; i < 2; i += 1) {
      T.card(ctx, player.hole[i], table.x + table.w / 2 - total / 2 + i * (cardW + gap), y, cardW, cardH, {
        shadow: true,
        selected: heroBest && heroBest.indexOf(player.hole[i].id) !== -1
      });
    }

    var avatarX = table.x + 31;
    var avatarY = y + 22;
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, 14, 0, Math.PI * 2);
    ctx.fillStyle = C.green;
    ctx.fill();
    ctx.strokeStyle = C.brass;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    T.text(ctx, '你', avatarX, avatarY + 1, {
      font: T.serif(11, 500),
      color: C.brassLight,
      align: 'center',
      baseline: 'middle'
    });
    T.text(ctx, '你的筹码', avatarX, avatarY + 26, {
      font: T.sans(8, 400),
      color: 'rgba(251, 247, 236, 0.65)',
      align: 'center'
    });
    T.text(ctx, Utils.formatChips(player.stack), avatarX, avatarY + 39, {
      font: T.serif(12, 500),
      color: C.ivory,
      align: 'center'
    });
    if (player.id === state.buttonIndex) this._dealerButton(avatarX + 18, avatarY - 10);
    if (player.bet > 0) {
      var pillW = 62;
      T.pill(ctx, table.x + table.w / 2 - pillW / 2, y - 23, pillW, 19, 'rgba(184, 147, 85, 0.9)');
      T.text(ctx, '下注 ' + Utils.formatChips(player.bet), table.x + table.w / 2, y - 13, {
        font: T.sans(8.5, 500),
        color: C.greenDeep,
        align: 'center',
        baseline: 'middle'
      });
    }
    if (state.status === 'betting' && state.actingIndex === 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(position.x, position.y, 34, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(217, 192, 141, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  };

  App.prototype._renderActionPanel = function (table, state) {
    var ctx = this.ctx;
    var panelY = table.y + table.h + 8;
    var panelH = this.h - panelY;
    T.fillRoundRect(ctx, 0, panelY, this.w, panelH + 20, 20, 'rgba(251, 247, 236, 0.96)');
    T.strokeRoundRect(ctx, 0, panelY, this.w, panelH + 20, 20, 'rgba(134, 101, 50, 0.18)', 0.8);
    T.text(ctx, '本关目标 · ' + this.level.goal, 22, panelY + 21, {
      font: T.sans(9.5, 500),
      color: C.brassDark
    });
    T.text(ctx, this.engine.streetName() + ' · 底池 ' + Utils.formatChips(this.engine.getPot()), this.w - 22, panelY + 21, {
      font: T.sans(9, 400),
      color: C.muted,
      align: 'right'
    });

    var coachTop = panelY + 34;
    var coachWidth = this.w - 44;
    var cp = this.activeCheckpoint;
    if (state.status === 'complete' || this.forceEnd) {
      T.text(ctx, '本手结束', 22, coachTop + 9, {
        font: T.serif(16, 500),
        color: C.greenDeep
      });
      T.text(ctx, '正在整理本手牌的关键决策。', 22, coachTop + 29, {
        font: T.sans(10, 400),
        color: C.muted
      });
    } else if (state.actingIndex !== 0) {
      var actor = state.actingIndex === null ? null : state.players[state.actingIndex];
      T.text(ctx, actor ? actor.name + ' 正在思考' : '牌桌结算中', 22, coachTop + 8, {
        font: T.serif(15, 500),
        color: C.greenDeep
      });
      T.text(ctx, '看对手的动作与下注额，再决定你的行动。', 22, coachTop + 27, {
        font: T.sans(10, 400),
        color: C.muted
      });
    } else if (cp) {
      T.text(ctx, cp.title, 22, coachTop + 8, {
        font: T.serif(15, 500),
        color: C.greenDeep
      });
      var promptEnd = T.paragraph(ctx, cp.prompt, 22, coachTop + 27, coachWidth, {
        font: T.sans(10.5, 400),
        color: C.inkSoft,
        lineHeight: 16,
        maxLines: 2
      });
      if (this.hintIndex > 0 && cp.hints && cp.hints[this.hintIndex - 1]) {
        T.text(ctx, '提示 · ' + cp.hints[this.hintIndex - 1], 22, Math.min(promptEnd + 2, panelY + 119), {
          font: T.sans(9, 400),
          color: C.brassDark
        });
      }
    } else {
      T.text(ctx, '轮到你行动', 22, coachTop + 8, {
        font: T.serif(15, 500),
        color: C.greenDeep
      });
      T.text(ctx, '根据牌面、底池和对手行动，选择合法动作。', 22, coachTop + 27, {
        font: T.sans(10, 400),
        color: C.muted
      });
    }

    var legal = this.engine.getLegalActions(0);
    var heroTurn = state.status === 'betting' && state.actingIndex === 0 && !this.overlay;
    var checkpointIndex = this.level.checkpoints.findIndex(function (item) {
      return item.id === (cp && cp.id);
    });
    T.text(ctx, cp
      ? '关键决策 ' + (checkpointIndex + 1) + ' / ' + this.level.checkpoints.length
      : '根据牌局自由决策', 22, this.h - 83, {
      font: T.sans(8.5, 400),
      color: C.muted
    });
    var buttonY = this.h - 69;
    var gap = 8;
    var padding = 16;
    var btnW = (this.w - padding * 2 - gap * 2) / 3;
    var callLabel = legal.canCheck ? '过牌' : '跟注';
    var callSub = legal.canCall ? String(legal.callAmount) : '';
    var raiseLabel = legal.isBet ? '下注' : '加注';
    this._button({
      x: padding,
      y: buttonY,
      w: btnW,
      h: 52
    }, '弃牌', {
      variant: 'danger',
      fontSize: 13,
      disabled: !heroTurn
    }, function () { this._heroAct('fold'); }.bind(this));

    this._button({
      x: padding + btnW + gap,
      y: buttonY,
      w: btnW,
      h: 52,
      subLabel: callSub
    }, callLabel, {
      variant: 'primary',
      fontSize: 13,
      disabled: !heroTurn
    }, function () {
      var current = this.engine.getLegalActions(0);
      this._heroAct(current.canCheck ? 'check' : 'call');
    }.bind(this));

    this._button({
      x: padding + (btnW + gap) * 2,
      y: buttonY,
      w: btnW,
      h: 52
    }, raiseLabel, {
      variant: 'brass',
      fontSize: 13,
      disabled: !heroTurn || !legal.canRaise
    }, this._openRaise.bind(this));
  };

  App.prototype._renderDim = function () {
    var ctx = this.ctx;
    ctx.fillStyle = 'rgba(12, 30, 22, 0.56)';
    ctx.fillRect(0, 0, this.w, this.h);
  };

  App.prototype._modal = function (y, height) {
    var x = 18;
    var w = this.w - 36;
    T.fillRoundRect(this.ctx, x, y, w, height, 20, C.ivory);
    T.strokeRoundRect(this.ctx, x, y, w, height, 20, 'rgba(184, 147, 85, 0.65)', 1);
    T.fillRoundRect(this.ctx, x + 1, y + 1, w - 2, 5, 20, C.green);
    return { x: x, y: y, w: w, h: height };
  };

  App.prototype._renderIntro = function () {
    this._renderDim();
    var ctx = this.ctx;
    var modalH = Math.min(this.h - 104, 508);
    var y = Math.max(52, (this.h - modalH) / 2 - 8);
    var box = this._modal(y, modalH);
    var innerX = box.x + 24;
    var innerW = box.w - 48;

    T.text(ctx, '第 ' + this.level.id + ' 课 · ' + Levels.CHAPTERS[this.level.chapter - 1].name, innerX, y + 35, {
      font: T.sans(9, 500),
      color: C.brassDark
    });
    T.text(ctx, this.level.title, innerX, y + 69, {
      font: T.serif(27, 500),
      color: C.greenDeep
    });
    T.text(ctx, this.level.subtitle, innerX, y + 94, {
      font: T.serif(13, 400),
      color: C.inkSoft
    });

    T.fillRoundRect(ctx, innerX, y + 112, innerW, 88, 11, 'rgba(237, 226, 204, 0.6)');
    T.text(ctx, '本关目标', innerX + 14, y + 132, {
      font: T.sans(9, 500),
      color: C.brassDark
    });
    T.paragraph(ctx, this.level.goal, innerX + 14, y + 150, innerW - 28, {
      font: T.serif(13, 500),
      color: C.greenDeep,
      lineHeight: 19,
      maxLines: 2
    });

    T.text(ctx, '你会学到', innerX, y + 226, {
      font: T.sans(9, 500),
      color: C.brassDark
    });
    var lineY = T.paragraph(ctx, this.level.concept, innerX, y + 248, innerW, {
      font: T.sans(12, 400),
      color: C.inkSoft,
      lineHeight: 20,
      maxLines: 4
    });
    (this.level.intro || []).slice(0, 2).forEach(function (line, index) {
      var bulletY = Math.min(lineY + 14 + index * 22, y + modalH - 103);
      ctx.beginPath();
      ctx.arc(innerX + 3, bulletY - 4, 2, 0, Math.PI * 2);
      ctx.fillStyle = C.brass;
      ctx.fill();
      T.text(ctx, line, innerX + 12, bulletY, {
        font: T.sans(10, 400),
        color: C.muted
      });
    });

    T.text(ctx, '关键决策 ' + this.level.checkpoints.length + ' 次', innerX, y + modalH - 90, {
      font: T.sans(9, 400),
      color: C.muted
    });
    this._button({
      x: innerX,
      y: y + modalH - 76,
      w: innerW,
      h: 48
    }, '开始这一手', {
      variant: 'primary',
      fontSize: 14,
      shadow: true
    }, function () {
      this.overlay = null;
      this._prepareHeroPrompt(true);
    }.bind(this), 'overlay');
    T.text(ctx, '返回课程', box.x + box.w / 2, y + modalH - 15, {
      font: T.sans(10, 400),
      color: C.muted,
      align: 'center'
    });
    this._hit(innerX, y + modalH - 26, innerW, 24, this.openMap.bind(this), 'overlay');
  };

  App.prototype._renderFeedback = function () {
    this._renderDim();
    var ctx = this.ctx;
    var fb = this.feedback;
    if (!fb) return;
    var modalH = Math.min(this.h - 128, 390);
    var y = Math.max(60, (this.h - modalH) / 2 - 12);
    var box = this._modal(y, modalH);
    var innerX = box.x + 24;
    var innerW = box.w - 48;
    var color = fb.correct ? C.success : C.brassDark;

    ctx.beginPath();
    ctx.arc(innerX + 19, y + 39, 18, 0, Math.PI * 2);
    ctx.fillStyle = fb.correct ? 'rgba(47, 107, 79, 0.12)' : 'rgba(184, 147, 85, 0.16)';
    ctx.fill();
    T.text(ctx, fb.correct ? '正' : '思', innerX + 19, y + 40, {
      font: T.serif(15, 500),
      color: color,
      align: 'center',
      baseline: 'middle'
    });
    T.text(ctx, fb.title, innerX + 47, y + 48, {
      font: T.serif(22, 500),
      color: C.greenDeep
    });
    var bodyY = y + 86;
    T.paragraph(ctx, fb.body, innerX, bodyY, innerW, {
      font: T.sans(12.5, 500),
      color: C.ink,
      lineHeight: 20,
      maxLines: 3
    });

    T.fillRoundRect(ctx, innerX, y + 155, innerW, 108, 11, 'rgba(237, 226, 204, 0.62)');
    T.text(ctx, '为什么', innerX + 14, y + 176, {
      font: T.sans(9, 500),
      color: C.brassDark
    });
    T.paragraph(ctx, fb.explanation, innerX + 14, y + 197, innerW - 28, {
      font: T.sans(11, 400),
      color: C.inkSoft,
      lineHeight: 18,
      maxLines: 4
    });

    T.text(ctx, '你的选择 · ' + fb.record.actual, innerX, y + 292, {
      font: T.sans(9.5, 400),
      color: C.muted
    });

    var buttonY = y + modalH - 70;
    if (fb.correct) {
      this._button({
        x: innerX,
        y: buttonY,
        w: innerW,
        h: 50
      }, '继续这一手', {
        variant: 'primary',
        fontSize: 14
      }, this._continueFeedback.bind(this), 'overlay');
    } else {
      var half = (innerW - 8) / 2;
      this._button({
        x: innerX,
        y: buttonY,
        w: half,
        h: 50
      }, '重试这次决策', {
        variant: 'primary',
        fontSize: 12
      }, this._retryCheckpoint.bind(this), 'overlay');
      this._button({
        x: innerX + half + 8,
        y: buttonY,
        w: half,
        h: 50
      }, '继续看看', {
        variant: 'secondary',
        fontSize: 12
      }, this._continueFeedback.bind(this), 'overlay');
    }
  };

  App.prototype._renderShowdown = function () {
    var ctx = this.ctx;
    var s = this.engine.getState();
    var result = s.result;
    if (!result) {
      this._openResult();
      return;
    }
    var isShowdown = result.type === 'showdown';
    var rows = [];
    var heroShow = null;
    if (isShowdown) {
      heroShow = result.showdown.filter(function (item) { return item.seat === 0; })[0] || null;
      var winnerShow = result.showdown.filter(function (item) {
        return result.winners.indexOf(item.seat) !== -1;
      })[0] || null;
      if (heroShow) rows.push(heroShow);
      if (winnerShow && winnerShow.seat !== 0) rows.push(winnerShow);
    }
    var rowH = 62;
    var noteH = rows.length === 1 && heroShow ? 22 : 0;
    var panelH = isShowdown
      ? Math.min(83 + rows.length * rowH + noteH + 68, Math.round(this.h * 0.58))
      : 190;
    var y = this.h - panelH;
    ctx.save();
    ctx.shadowColor = 'rgba(12, 30, 22, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = -5;
    T.fillRoundRect(ctx, 0, y, this.w, panelH + 24, 22, C.ivory);
    ctx.shadowColor = 'transparent';
    T.strokeRoundRect(ctx, 0, y, this.w, panelH + 24, 22, 'rgba(184, 147, 85, 0.55)', 0.9);
    T.fillRoundRect(ctx, this.w / 2 - 22, y + 9, 44, 4, 4, C.brass);
    ctx.restore();

    T.text(ctx, isShowdown ? '摊牌结果' : '本手结束', 24, y + 40, {
      font: T.sans(9, 500),
      color: C.brassDark
    });
    var winnerText = result.winnerNames.join('、') + (isShowdown ? '赢得摊牌' : '赢得底池');
    T.text(ctx, winnerText, 24, y + 64, {
      font: T.serif(20, 500),
      color: C.greenDeep
    });
    T.text(ctx, '底池 ' + Utils.formatChips(result.pot), this.w - 24, y + 62, {
      font: T.serif(13, 500),
      color: C.brassDark,
      align: 'right'
    });

    if (isShowdown) {
      var cursor = y + 83;
      rows.forEach(function (item, index) {
        var caption = (item.seat === 0 ? '你 · ' : '赢家 · ') + item.hand.name;
        this._drawShowdownHand(item, 24, cursor, caption);
        cursor += rowH;
        if (index === 0 && rows.length === 1 && heroShow) {
          var usedHole = item.hand.cards.filter(function (card) {
            return item.hole.some(function (holeCard) { return holeCard.id === card.id; });
          }).length;
          T.text(ctx, '最佳五张使用了 ' + usedHole + ' 张底牌 + ' + (5 - usedHole) + ' 张公共牌', 24, cursor + 2, {
            font: T.sans(10, 400),
            color: C.inkSoft
          });
        }
      }, this);
    } else {
      T.paragraph(ctx, '对手全部弃牌，本手无需亮牌。弃牌压力也是德州扑克的一部分。', 24, y + 92, this.w - 48, {
        font: T.sans(11, 400),
        color: C.inkSoft,
        lineHeight: 18,
        maxLines: 2
      });
    }

    this._button({
      x: 24,
      y: y + panelH - 55,
      w: this.w - 48,
      h: 42
    }, '查看复盘', {
      variant: 'primary',
      fontSize: 13,
      shadow: true
    }, function () {
      this.overlay = null;
      this._openResult();
    }.bind(this), 'overlay');
  };

  App.prototype._drawShowdownHand = function (item, x, y, caption) {
    var ctx = this.ctx;
    T.text(ctx, caption, x, y + 10, {
      font: T.sans(9, 500),
      color: C.inkSoft
    });
    var cardW = 28;
    var cardH = 40;
    var gap = 4;
    item.hand.cards.forEach(function (card, index) {
      T.card(ctx, card, x + index * (cardW + gap), y + 16, cardW, cardH, { shadow: false });
    });
  };

  App.prototype._renderResult = function () {
    this._renderDim();
    var ctx = this.ctx;
    var data = this.resultData;
    if (!data) return;
    var modalH = Math.min(this.h - 132, 470);
    var y = Math.max(56, (this.h - modalH) / 2 - 10);
    var box = this._modal(y, modalH);
    var innerX = box.x + 24;
    var innerW = box.w - 48;

    T.text(ctx, '本手结束', box.x + box.w / 2, y + 33, {
      font: T.sans(9, 500),
      color: C.brassDark,
      align: 'center'
    });
    T.text(ctx, '第 ' + data.level.id + ' 课 · ' + data.level.title, box.x + box.w / 2, y + 62, {
      font: T.serif(23, 500),
      color: C.greenDeep,
      align: 'center'
    });

    for (var i = 0; i < 3; i += 1) {
      T.drawStar(ctx, box.x + box.w / 2 - 34 + i * 34, y + 96, 11, 5,
        i < data.stars ? C.brass : 'transparent',
        i < data.stars ? C.brassDark : 'rgba(122, 128, 120, 0.35)');
    }

    T.fillRoundRect(ctx, innerX, y + 120, innerW, 70, 11, 'rgba(23, 74, 56, 0.92)');
    T.text(ctx, data.outcome, innerX + 16, y + 147, {
      font: T.serif(15, 500),
      color: C.ivory
    });
    T.text(ctx, '关键决策 ' + data.correct + ' / ' + data.total + ' 正确', innerX + 16, y + 171, {
      font: T.sans(10, 400),
      color: 'rgba(251, 247, 236, 0.72)'
    });
    T.text(ctx, '决策评分', innerX + innerW - 16, y + 152, {
      font: T.sans(9, 400),
      color: 'rgba(251, 247, 236, 0.58)',
      align: 'right'
    });
    T.text(ctx, data.total ? Math.round(data.correct / data.total * 100) + '%' : '100%', innerX + innerW - 16, y + 172, {
      font: T.serif(20, 500),
      color: C.brassLight,
      align: 'right'
    });

    T.text(ctx, '这一课', innerX, y + 219, {
      font: T.sans(9, 500),
      color: C.brassDark
    });
    T.paragraph(ctx, data.level.lesson, innerX, y + 241, innerW, {
      font: T.sans(11.5, 400),
      color: C.inkSoft,
      lineHeight: 19,
      maxLines: 3
    });
    T.text(ctx, '关键决策：正确 ' + data.correct + ' · 待复习 ' + Math.max(0, data.total - data.correct), innerX, y + 307, {
      font: T.sans(9.5, 400),
      color: C.brassDark
    });

    var nextLabel = data.hasNext ? '进入第 ' + (data.level.id + 1) + ' 课' : '回到课程地图';
    this._button({
      x: innerX,
      y: y + modalH - 132,
      w: innerW,
      h: 48
    }, nextLabel, {
      variant: 'primary',
      fontSize: 13,
      shadow: true
    }, function () {
      if (data.hasNext) this._nextLevel();
      else this.openMap();
    }.bind(this), 'overlay');
    this._button({
      x: innerX,
      y: y + modalH - 74,
      w: innerW,
      h: 42
    }, '再练一次', {
      variant: 'secondary',
      fontSize: 12
    }, function () {
      this.startLevel(data.level.id, { skipIntro: true, force: true });
    }.bind(this), 'overlay');
    T.text(ctx, '返回课程地图', box.x + box.w / 2, y + modalH - 15, {
      font: T.sans(9.5, 400),
      color: C.muted,
      align: 'center'
    });
    this._hit(innerX, y + modalH - 31, innerW, 24, this.openMap.bind(this), 'overlay');
  };

  App.prototype._renderRaise = function () {
    this._renderDim();
    var ctx = this.ctx;
    var panelH = Math.min(338, this.h - 80);
    var y = this.h - panelH;
    T.fillRoundRect(ctx, 0, y, this.w, panelH + 20, 22, C.ivory);
    T.strokeRoundRect(ctx, 0, y, this.w, panelH + 20, 22, 'rgba(184, 147, 85, 0.55)', 0.9);
    T.fillRoundRect(ctx, this.w / 2 - 22, y + 9, 44, 4, 4, C.brass);

    var legal = this.raiseState.legal;
    var title = legal.isBet ? '下注' : '加注到';
    T.text(ctx, title, 24, y + 44, {
      font: T.sans(10, 500),
      color: C.brassDark
    });
    T.text(ctx, Utils.formatChips(this.raiseState.amount), 24, y + 82, {
      font: T.serif(32, 500),
      color: C.greenDeep
    });
    T.text(ctx, '底池 ' + Utils.formatChips(legal.pot) + ' · 可加至 ' + Utils.formatChips(legal.maxRaiseTo), 24, y + 103, {
      font: T.sans(9.5, 400),
      color: C.muted
    });

    var minus = { x: this.w - 92, y: y + 51, w: 34, h: 34 };
    var plus = { x: this.w - 50, y: y + 51, w: 34, h: 34 };
    T.fillRoundRect(ctx, minus.x, minus.y, minus.w, minus.h, 9, 'rgba(237, 226, 204, 0.7)');
    T.fillRoundRect(ctx, plus.x, plus.y, plus.w, plus.h, 9, 'rgba(237, 226, 204, 0.7)');
    T.text(ctx, '−', minus.x + 17, minus.y + 17, {
      font: T.sans(19, 500),
      color: C.greenDeep,
      align: 'center',
      baseline: 'middle'
    });
    T.text(ctx, '+', plus.x + 17, plus.y + 17, {
      font: T.sans(18, 500),
      color: C.greenDeep,
      align: 'center',
      baseline: 'middle'
    });
    this._hit(minus.x, minus.y, minus.w, minus.h, this._adjustRaise.bind(this, -1), 'overlay');
    this._hit(plus.x, plus.y, plus.w, plus.h, this._adjustRaise.bind(this, 1), 'overlay');

    var gridY = y + 126;
    var gap = 8;
    var chipW = (this.w - 48 - gap) / 2;
    var self = this;
    this.raiseState.presets.forEach(function (preset, index) {
      var col = index % 2;
      var row = Math.floor(index / 2);
      var x = 24 + col * (chipW + gap);
      var yy = gridY + row * 54;
      var selected = preset.amount === self.raiseState.amount;
      T.fillRoundRect(ctx, x, yy, chipW, 46, 9, selected ? 'rgba(184, 147, 85, 0.18)' : 'rgba(237, 226, 204, 0.58)');
      T.strokeRoundRect(ctx, x, yy, chipW, 46, 9, selected ? C.brass : C.line, selected ? 1 : 0.7);
      T.text(ctx, preset.label, x + 12, yy + 18, {
        font: T.sans(10, 500),
        color: selected ? C.brassDark : C.inkSoft
      });
      T.text(ctx, Utils.formatChips(preset.amount), x + 12, yy + 34, {
        font: T.serif(12, 500),
        color: C.greenDeep
      });
      self._hit(x, yy, chipW, 46, function () {
        self.raiseState.amount = preset.amount;
      }, 'overlay');
    });

    var buttonY = y + panelH - 64;
    var half = (this.w - 48 - 8) / 2;
    this._button({
      x: 24,
      y: buttonY,
      w: half,
      h: 46
    }, '取消', {
      variant: 'secondary',
      fontSize: 12
    }, function () {
      this.raiseState = null;
      this.overlay = null;
    }.bind(this), 'overlay');
    this._button({
      x: 24 + half + 8,
      y: buttonY,
      w: half,
      h: 46
    }, '确认' + (legal.isBet ? '下注' : '加注'), {
      variant: 'primary',
      fontSize: 12
    }, this._confirmRaise.bind(this), 'overlay');
  };

  App.prototype._renderQuit = function () {
    this._renderDim();
    var ctx = this.ctx;
    var w = this.w - 64;
    var x = 32;
    var h = 230;
    var y = (this.h - h) / 2;
    T.fillRoundRect(ctx, x, y, w, h, 18, C.ivory);
    T.strokeRoundRect(ctx, x, y, w, h, 18, 'rgba(184, 147, 85, 0.6)', 1);
    T.text(ctx, '离开这一手？', x + 24, y + 44, {
      font: T.serif(21, 500),
      color: C.greenDeep
    });
    T.paragraph(ctx, '本手未完成的进度不会保存，已完成的课程不会丢失。', x + 24, y + 72, w - 48, {
      font: T.sans(11, 400),
      color: C.inkSoft,
      lineHeight: 18,
      maxLines: 3
    });
    var half = (w - 56 - 8) / 2;
    this._button({
      x: x + 24,
      y: y + h - 72,
      w: half,
      h: 46
    }, '继续这一手', {
      variant: 'primary',
      fontSize: 12
    }, function () { this.overlay = null; }.bind(this), 'overlay');
    this._button({
      x: x + 24 + half + 8,
      y: y + h - 72,
      w: half,
      h: 46
    }, '返回课程', {
      variant: 'secondary',
      fontSize: 12
    }, this.openMap.bind(this), 'overlay');
  };

  App.prototype._renderToast = function () {
    var ctx = this.ctx;
    var remaining = this.toastUntil - this.time;
    var alpha = Math.min(1, remaining / 0.35);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    var textW = Math.min(this.w - 48, T.wrapLines(ctx, this.toastText, this.w - 80, T.sans(10, 400))[0].length * 10 + 32);
    var x = (this.w - textW) / 2;
    var y = this.h - 154;
    T.fillRoundRect(ctx, x, y, textW, 34, 10, 'rgba(13, 52, 39, 0.94)');
    T.text(ctx, this.toastText, this.w / 2, y + 18, {
      font: T.sans(10, 400),
      color: C.ivory,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
  };

  TH.App = App;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
