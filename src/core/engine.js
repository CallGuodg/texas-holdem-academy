(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});
  var Cards = TH.Cards;
  var Evaluator = TH.Evaluator;
  var Utils = TH.Utils;

  var STREETS = ['preflop', 'flop', 'turn', 'river'];
  var STREET_NAMES = {
    preflop: '翻牌前',
    flop: '翻牌',
    turn: '转牌',
    river: '河牌'
  };

  function nextStreet(street) {
    var index = STREETS.indexOf(street);
    return STREETS[Math.min(index + 1, STREETS.length - 1)];
  }

  function cardsForStreet(street) {
    if (street === 'flop') return 3;
    if (street === 'turn') return 4;
    if (street === 'river') return 5;
    return 0;
  }

  function Engine() {
    this.s = null;
  }

  Engine.prototype.start = function (config) {
    var self = this;
    var names = config.playerNames || ['你', '阿衡', '小满', '陆川', '可欣', '老周'];
    var styles = config.styles || ['hero', 'rock', 'caller', 'aggressive', 'balanced', 'rock'];
    var stack = config.stack || 1000;
    var stacks = config.stacks || null;
    var blinds = config.blinds || [10, 20];
    var buttonIndex = config.buttonIndex === undefined ? 0 : config.buttonIndex;
    var count = names.length;
    var hands = config.hands || [];
    var boardCodes = config.board || [];
    var rng = Utils.mulberry32(config.seed || 20261128);

    var parsedHands = hands.map(function (hand) {
      return hand.map(Cards.parseCard);
    });
    var parsedBoard = boardCodes.map(Cards.parseCard);
    var usedCards = [];
    parsedHands.forEach(function (hand) { usedCards = usedCards.concat(hand); });
    usedCards = usedCards.concat(parsedBoard);

    var seen = {};
    usedCards.forEach(function (card) {
      if (seen[card.id]) throw new Error('重复牌面: ' + card.id);
      seen[card.id] = true;
    });

    var deck = Utils.shuffle(Cards.removeCards(Cards.newDeck(), usedCards), rng);
    var players = names.map(function (name, index) {
      var hole = parsedHands[index] ? parsedHands[index].slice() : [];
      while (hole.length < 2) hole.push(deck.pop());
      var playerStack = stacks ? stacks[index] : stack;
      return {
        id: index,
        name: name,
        style: styles[index] || 'balanced',
        isHero: index === 0,
        stack: playerStack,
        startingStack: playerStack,
        hole: hole,
        bet: 0,
        totalContributed: 0,
        folded: false,
        allIn: false,
        actedThisRound: false,
        lastAction: null
      };
    });

    var board = parsedBoard.slice();
    while (board.length < 5) board.push(deck.pop());

    this.s = {
      config: config,
      players: players,
      deck: deck,
      board: board,
      community: [],
      buttonIndex: buttonIndex,
      sbIndex: (buttonIndex + 1) % count,
      bbIndex: (buttonIndex + 2) % count,
      street: 'preflop',
      currentBet: 0,
      minRaise: blinds[1],
      actingIndex: null,
      lastAggressor: null,
      status: 'betting',
      history: [],
      result: null,
      actionCount: 0,
      blinds: blinds,
      startingPot: 0
    };

    this._postBlind(this.s.players[this.s.sbIndex], blinds[0], '小盲');
    this._postBlind(this.s.players[this.s.bbIndex], blinds[1], '大盲');
    this.s.currentBet = Math.max.apply(null, players.map(function (player) { return player.bet; }));
    this.s.startingPot = this.getPot();

    var firstSeat = count === 2 ? buttonIndex : (this.s.bbIndex + 1) % count;
    this.s.actingIndex = this._firstActionableFrom(firstSeat);

    this._record({
      type: 'street',
      street: 'preflop',
      text: '翻牌前，盲注 ' + blinds[0] + ' / ' + blinds[1]
    });

    if (this._contenders().length === 1) {
      this._settleFold(this._contenders()[0]);
    } else if (this.s.actingIndex === null) {
      this._runoutToShowdown();
    }
    return this.s;
  };

  Engine.prototype._postBlind = function (player, amount, label) {
    var paid = Math.min(amount, player.stack);
    player.stack -= paid;
    player.bet += paid;
    player.totalContributed += paid;
    if (player.stack === 0) player.allIn = true;
    player.lastAction = {
      type: label === '小盲' ? 'sb' : 'bb',
      amount: paid,
      label: label + ' ' + paid,
      street: 'preflop'
    };
  };

  Engine.prototype.getPot = function () {
    if (!this.s) return 0;
    return this.s.players.reduce(function (sum, player) {
      return sum + player.totalContributed;
    }, 0);
  };

  Engine.prototype._contenders = function () {
    return this.s.players.filter(function (player) { return !player.folded; });
  };

  Engine.prototype._actionable = function () {
    return this.s.players.filter(function (player) {
      return !player.folded && !player.allIn;
    });
  };

  Engine.prototype._firstActionableFrom = function (startIndex) {
    var count = this.s.players.length;
    for (var offset = 0; offset < count; offset += 1) {
      var index = (startIndex + offset) % count;
      var player = this.s.players[index];
      if (!player.folded && !player.allIn) return index;
    }
    return null;
  };

  Engine.prototype.getLegalActions = function (seat) {
    var self = this;
    var s = this.s;
    if (!s || s.status !== 'betting' || s.actingIndex !== seat) {
      return {
        canFold: false,
        canCheck: false,
        canCall: false,
        canRaise: false,
        callAmount: 0,
        minRaiseTo: 0,
        maxRaiseTo: 0,
        isBet: false,
        pot: this.getPot()
      };
    }
    var player = s.players[seat];
    var callAmount = Math.max(0, Math.min(s.currentBet - player.bet, player.stack));
    var maxRaiseTo = player.bet + player.stack;
    var minRaiseTo = s.currentBet === 0 ? s.minRaise : s.currentBet + s.minRaise;
    if (minRaiseTo > maxRaiseTo) minRaiseTo = maxRaiseTo;
    var canRaise = maxRaiseTo > s.currentBet && this._actionable().length > 1;
    return {
      canFold: true,
      canCheck: callAmount === 0,
      canCall: callAmount > 0,
      canRaise: canRaise,
      callAmount: callAmount,
      minRaiseTo: minRaiseTo,
      maxRaiseTo: maxRaiseTo,
      isBet: s.currentBet === 0,
      currentBet: s.currentBet,
      pot: this.getPot(),
      playerStack: player.stack,
      playerBet: player.bet
    };
  };

  Engine.prototype.act = function (seat, type, amount) {
    var s = this.s;
    if (!s || s.status !== 'betting') throw new Error('当前牌局不可行动');
    if (s.actingIndex !== seat) throw new Error('还没轮到该玩家');
    var player = s.players[seat];
    var legal = this.getLegalActions(seat);
    var actionType = type === 'bet' ? 'raise' : type;

    if (actionType === 'fold') {
      player.folded = true;
      player.actedThisRound = true;
      player.lastAction = { type: 'fold', label: '弃牌', street: s.street };
      this._record({ type: 'action', seat: seat, action: 'fold', text: player.name + ' 弃牌' });
    } else if (actionType === 'check') {
      if (!legal.canCheck) throw new Error('当前有下注，不能过牌');
      player.actedThisRound = true;
      player.lastAction = { type: 'check', label: '过牌', street: s.street };
      this._record({ type: 'action', seat: seat, action: 'check', text: player.name + ' 过牌' });
    } else if (actionType === 'call') {
      if (legal.callAmount === 0) {
        player.actedThisRound = true;
        player.lastAction = { type: 'check', label: '过牌', street: s.street };
        this._record({ type: 'action', seat: seat, action: 'check', text: player.name + ' 过牌' });
      } else {
        var paidCall = legal.callAmount;
        player.stack -= paidCall;
        player.bet += paidCall;
        player.totalContributed += paidCall;
        if (player.stack === 0) player.allIn = true;
        player.actedThisRound = true;
        player.lastAction = {
          type: 'call',
          amount: paidCall,
          label: (player.allIn ? '全下跟注 ' : '跟注 ') + paidCall,
          street: s.street
        };
        this._record({
          type: 'action',
          seat: seat,
          action: 'call',
          amount: paidCall,
          text: player.name + (player.allIn ? ' 全下跟注 ' : ' 跟注 ') + paidCall
        });
      }
    } else if (actionType === 'raise') {
      if (!legal.canRaise) throw new Error('当前不能加注');
      var target = Math.round(Number(amount));
      if (!isFinite(target)) throw new Error('加注金额无效');
      if (target > legal.maxRaiseTo) target = legal.maxRaiseTo;
      if (target <= s.currentBet) throw new Error('加注必须高于当前下注');
      if (target < legal.minRaiseTo && target !== legal.maxRaiseTo) {
        throw new Error('加注低于最小加注额');
      }
      var previousBet = s.currentBet;
      var paidRaise = target - player.bet;
      player.stack -= paidRaise;
      player.bet = target;
      player.totalContributed += paidRaise;
      if (player.stack === 0) player.allIn = true;
      var raiseSize = target - previousBet;
      s.currentBet = target;
      s.lastAggressor = seat;
      if (raiseSize >= s.minRaise) s.minRaise = raiseSize;
      player.actedThisRound = true;
      this._actionable().forEach(function (other) {
        if (other.id !== seat) other.actedThisRound = false;
      });
      player.lastAction = {
        type: previousBet === 0 ? 'bet' : 'raise',
        amount: target,
        label: (previousBet === 0 ? '下注 ' : '加注到 ') + target,
        street: s.street
      };
      this._record({
        type: 'action',
        seat: seat,
        action: previousBet === 0 ? 'bet' : 'raise',
        amount: target,
        text: player.name + (previousBet === 0 ? ' 下注 ' : ' 加注到 ') + target
      });
    } else {
      throw new Error('未知行动: ' + type);
    }

    s.actionCount += 1;
    this._afterAction(seat);
    return this.s;
  };

  Engine.prototype._afterAction = function (seat) {
    var s = this.s;
    var contenders = this._contenders();
    if (contenders.length === 1) {
      this._settleFold(contenders[0]);
      return;
    }
    if (this._roundComplete()) {
      this._finishStreet();
      return;
    }
    s.actingIndex = this._firstActionableFrom((seat + 1) % s.players.length);
    if (s.actingIndex === null) {
      if (this._actionable().length === 0) this._runoutToShowdown();
      else this._finishStreet();
    }
  };

  Engine.prototype._roundComplete = function () {
    var actionable = this._actionable();
    if (actionable.length === 0) return true;
    return actionable.every(function (player) {
      return player.actedThisRound && player.bet === this.s.currentBet;
    }, this);
  };

  Engine.prototype._returnUncalledBet = function () {
    var s = this.s;
    var withBets = s.players.filter(function (player) { return player.bet > 0; })
      .sort(function (a, b) { return b.bet - a.bet; });
    if (!withBets.length) return;
    var top = withBets[0];
    var second = withBets[1] ? withBets[1].bet : 0;
    if (top.bet > second) {
      var refund = top.bet - second;
      top.bet -= refund;
      top.stack += refund;
      top.totalContributed -= refund;
      if (top.stack > 0) top.allIn = false;
    }
  };

  Engine.prototype._finishStreet = function () {
    var s = this.s;
    this._returnUncalledBet();
    if (s.street === 'river') {
      this._showdown();
      return;
    }

    s.players.forEach(function (player) {
      player.bet = 0;
      player.actedThisRound = false;
      player.lastAction = null;
    });
    s.currentBet = 0;
    s.minRaise = s.blinds[1];
    s.lastAggressor = null;
    s.street = nextStreet(s.street);
    s.community = s.board.slice(0, cardsForStreet(s.street));
    this._record({
      type: 'street',
      street: s.street,
      text: STREET_NAMES[s.street] + '：发出 ' + s.community.length + ' 张公共牌'
    });

    var contenders = this._contenders();
    if (contenders.length === 1) {
      this._settleFold(contenders[0]);
      return;
    }
    if (this._actionable().length <= 1) {
      this._runoutToShowdown();
      return;
    }
    s.actingIndex = this._firstActionableFrom((s.buttonIndex + 1) % s.players.length);
    if (s.actingIndex === null) this._runoutToShowdown();
  };

  Engine.prototype._runoutToShowdown = function () {
    var s = this.s;
    while (s.street !== 'river') {
      s.street = nextStreet(s.street);
      s.community = s.board.slice(0, cardsForStreet(s.street));
      this._record({
        type: 'street',
        street: s.street,
        text: STREET_NAMES[s.street] + '：发出 ' + s.community.length + ' 张公共牌'
      });
    }
    this._showdown();
  };

  Engine.prototype._settleFold = function (winner) {
    var s = this.s;
    if (s.status === 'complete') return;
    this._returnUncalledBet();
    var pot = this.getPot();
    winner.stack += pot;
    s.status = 'complete';
    s.actingIndex = null;
    s.result = {
      type: 'fold',
      pot: pot,
      winners: [winner.id],
      winnerNames: [winner.name],
      showdown: [],
      potBreakdown: [{ amount: pot, winners: [winner.id] }]
    };
    this._record({
      type: 'complete',
      text: winner.name + ' 赢得底池 ' + pot + '（其他玩家弃牌）'
    });
  };

  Engine.prototype._showdown = function () {
    var s = this.s;
    if (s.status === 'complete') return;
    this._returnUncalledBet();
    s.community = s.board.slice(0, 5);

    var contenders = this._contenders();
    var evaluations = {};
    contenders.forEach(function (player) {
      evaluations[player.id] = Evaluator.bestFive(player.hole.concat(s.community));
    });

    var contributionLevels = Utils.unique(s.players.map(function (player) {
      return player.totalContributed;
    }).filter(function (amount) { return amount > 0; })).sort(function (a, b) { return a - b; });

    var previousLevel = 0;
    var breakdown = [];
    contributionLevels.forEach(function (level) {
      var amount = 0;
      s.players.forEach(function (player) {
        amount += Math.max(0, Math.min(player.totalContributed, level) - previousLevel);
      });
      var eligible = contenders.filter(function (player) {
        return player.totalContributed >= level;
      });
      if (amount > 0 && eligible.length > 0) {
        var bestKey = null;
        var winners = [];
        eligible.forEach(function (player) {
          var key = evaluations[player.id].key;
          if (!bestKey || Evaluator.compareKeys(key, bestKey) > 0) {
            bestKey = key;
            winners = [player];
          } else if (Evaluator.compareKeys(key, bestKey) === 0) {
            winners.push(player);
          }
        });
        var share = Math.floor(amount / winners.length);
        var remainder = amount - share * winners.length;
        winners.forEach(function (winner, index) {
          winner.stack += share + (index === 0 ? remainder : 0);
        });
        breakdown.push({
          amount: amount,
          winners: winners.map(function (winner) { return winner.id; })
        });
      }
      previousLevel = level;
    });

    var bestKey = null;
    var overallWinners = [];
    contenders.forEach(function (player) {
      var key = evaluations[player.id].key;
      if (!bestKey || Evaluator.compareKeys(key, bestKey) > 0) {
        bestKey = key;
        overallWinners = [player];
      } else if (Evaluator.compareKeys(key, bestKey) === 0) {
        overallWinners.push(player);
      }
    });

    s.status = 'complete';
    s.actingIndex = null;
    s.result = {
      type: 'showdown',
      pot: this.getPot(),
      winners: overallWinners.map(function (player) { return player.id; }),
      winnerNames: overallWinners.map(function (player) { return player.name; }),
      showdown: contenders.map(function (player) {
        return {
          seat: player.id,
          name: player.name,
          hole: player.hole.slice(),
          hand: evaluations[player.id]
        };
      }),
      potBreakdown: breakdown
    };
    this._record({
      type: 'complete',
      text: overallWinners.map(function (player) { return player.name; }).join('、') + ' 在摊牌中获胜'
    });
  };

  Engine.prototype._record = function (event) {
    this.s.history.push(event);
    this.s.lastEvent = event;
  };

  Engine.prototype.snapshot = function () {
    return Utils.deepClone(this.s);
  };

  Engine.prototype.restore = function (snapshot) {
    this.s = Utils.deepClone(snapshot);
    return this.s;
  };

  Engine.prototype.getState = function () {
    return this.s;
  };

  Engine.prototype.streetName = function () {
    return STREET_NAMES[this.s.street] || this.s.street;
  };

  Engine.STREETS = STREETS;
  Engine.STREET_NAMES = STREET_NAMES;
  TH.Engine = Engine;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
