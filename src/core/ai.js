(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});
  var Evaluator = TH.Evaluator;
  var Utils = TH.Utils;

  var PROFILES = {
    rock: { aggression: 0.28, looseness: 0.02, bluff: 0.02 },
    caller: { aggression: 0.20, looseness: 0.20, bluff: 0.01 },
    aggressive: { aggression: 0.72, looseness: 0.14, bluff: 0.14 },
    balanced: { aggression: 0.46, looseness: 0.08, bluff: 0.07 }
  };

  function preflopStrength(hole) {
    var high = Math.max(hole[0].rank, hole[1].rank);
    var low = Math.min(hole[0].rank, hole[1].rank);
    var pair = high === low;
    var suited = hole[0].suit === hole[1].suit;
    var gap = high - low;
    if (pair) return Utils.clamp(0.48 + ((high - 2) / 12) * 0.47, 0.45, 0.97);
    var score = ((high - 2) / 12) * 0.43 + ((low - 2) / 12) * 0.18;
    if (suited) score += 0.07;
    if (gap === 1) score += 0.055;
    else if (gap === 2) score += 0.025;
    if (low >= 10) score += 0.08;
    if (high === 14) score += 0.04;
    return Utils.clamp(score, 0.04, 0.9);
  }

  function hasFlushDraw(player, community) {
    if (community.length < 3) return false;
    var suitCounts = { s: 0, h: 0, d: 0, c: 0 };
    var all = player.hole.concat(community);
    all.forEach(function (card) { suitCounts[card.suit] += 1; });
    var suit = player.hole[0].suit === player.hole[1].suit ? player.hole[0].suit : null;
    if (suit && suitCounts[suit] === 4) return true;
    return Object.keys(suitCounts).some(function (key) {
      return suitCounts[key] === 4;
    });
  }

  function madeStrength(player, community) {
    if (community.length < 3) return preflopStrength(player.hole);
    var hand = Evaluator.bestFive(player.hole.concat(community));
    var strength = Evaluator.categoryStrength(hand.category);
    if (hand.category <= 1) {
      strength += Math.max(0, (hand.key[1] - 2) / 12) * 0.06;
      if (hasFlushDraw(player, community)) strength += 0.12;
    }
    return Utils.clamp(strength, 0.03, 0.99);
  }

  function raiseIntent(engine, legal, potFraction) {
    var s = engine.getState();
    var size = Utils.roundToChip(Math.max(s.blinds[1], legal.pot * potFraction), 10);
    var target = legal.isBet ? size : s.currentBet + size;
    target = Utils.clamp(target, legal.minRaiseTo, legal.maxRaiseTo);
    return { type: 'raise', amount: target };
  }

  function scriptedAction(engine, seat, spec) {
    var legal = engine.getLegalActions(seat);
    if (!legal.canFold) return { type: 'check' };
    if (spec.action === 'fold') return { type: 'fold' };
    if (spec.action === 'check') {
      return legal.canCheck ? { type: 'check' } : { type: 'call' };
    }
    if (spec.action === 'call') {
      return legal.canCall ? { type: 'call' } : { type: 'check' };
    }
    if (spec.action === 'bet' || spec.action === 'raise') {
      if (!legal.canRaise) return legal.canCall ? { type: 'call' } : { type: 'check' };
      if (spec.raiseTo) {
        return {
          type: 'raise',
          amount: Utils.clamp(spec.raiseTo, legal.minRaiseTo, legal.maxRaiseTo)
        };
      }
      return raiseIntent(engine, legal, spec.potFraction || 0.55);
    }
    return { type: legal.canCheck ? 'check' : 'call' };
  }

  function passiveAction(engine, seat) {
    var legal = engine.getLegalActions(seat);
    if (legal.canCheck) return { type: 'check' };
    if (legal.callAmount <= Math.max(60, legal.playerStack * 0.3)) return { type: 'call' };
    return { type: 'fold' };
  }

  function normalAction(engine, seat, rng) {
    var s = engine.getState();
    var player = s.players[seat];
    var legal = engine.getLegalActions(seat);
    var profile = PROFILES[player.style] || PROFILES.balanced;
    var strength = madeStrength(player, s.community);
    var noise = (rng() - 0.5) * 0.06;
    var potOdds = legal.callAmount > 0
      ? legal.callAmount / (legal.pot + legal.callAmount)
      : 0;

    if (legal.canCheck) {
      var valueBet = strength > 0.48 - profile.aggression * 0.08;
      var bluff = s.street !== 'preflop' && strength < 0.34 && rng() < profile.bluff;
      if (legal.canRaise && (valueBet || bluff) && rng() < 0.35 + profile.aggression * 0.55) {
        var fraction = bluff ? 0.38 : 0.42 + rng() * 0.28;
        return raiseIntent(engine, legal, fraction);
      }
      return { type: 'check' };
    }

    var strongRaise = strength > 0.70 + noise + (1 - profile.aggression) * 0.08;
    if (strongRaise && legal.canRaise && rng() < 0.25 + profile.aggression * 0.55) {
      return raiseIntent(engine, legal, 0.55 + rng() * 0.3);
    }

    var price = potOdds + 0.08 - profile.looseness + noise;
    var desperateCall = legal.callAmount <= s.blinds[1] && strength > 0.22;
    var tooExpensive = legal.callAmount > legal.playerStack * 0.55 && strength < 0.62;
    if (!tooExpensive && (strength >= price || desperateCall)) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  function chooseAction(engine, seat, rng, options) {
    var opts = options || {};
    if (opts.plan) return scriptedAction(engine, seat, opts.plan);
    if (opts.policy === 'passive') return passiveAction(engine, seat);
    return normalAction(engine, seat, rng);
  }

  TH.AI = {
    PROFILES: PROFILES,
    preflopStrength: preflopStrength,
    madeStrength: madeStrength,
    chooseAction: chooseAction,
    scriptedAction: scriptedAction,
    passiveAction: passiveAction,
    normalAction: normalAction
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
