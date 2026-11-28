(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});

  var HAND_NAMES = [
    '高牌',
    '一对',
    '两对',
    '三条',
    '顺子',
    '同花',
    '葫芦',
    '四条',
    '同花顺'
  ];

  function descending(a, b) {
    return b - a;
  }

  function straightHigh(ranks) {
    var unique = ranks.filter(function (rank, index, array) {
      return array.indexOf(rank) === index;
    }).sort(descending);
    if (unique.indexOf(14) !== -1) unique.push(1);
    var run = 1;
    for (var i = 1; i < unique.length; i += 1) {
      if (unique[i - 1] - unique[i] === 1) {
        run += 1;
        if (run >= 5) return unique[i - 4];
      } else {
        run = 1;
      }
    }
    return null;
  }

  function evaluate5(cards) {
    if (!cards || cards.length !== 5) {
      throw new Error('evaluate5 需要正好 5 张牌');
    }
    var sorted = cards.slice().sort(function (a, b) {
      return b.rank - a.rank;
    });
    var ranks = sorted.map(function (card) { return card.rank; });
    var flush = sorted.every(function (card) { return card.suit === sorted[0].suit; });
    var highStraight = straightHigh(ranks);

    var groups = {};
    sorted.forEach(function (card) {
      if (!groups[card.rank]) groups[card.rank] = 0;
      groups[card.rank] += 1;
    });
    var grouped = Object.keys(groups).map(function (rank) {
      return { rank: Number(rank), count: groups[rank] };
    }).sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return b.rank - a.rank;
    });

    var key;
    if (flush && highStraight) {
      key = [8, highStraight, 0, 0, 0, 0];
    } else if (grouped[0].count === 4) {
      key = [7, grouped[0].rank, grouped[1].rank, 0, 0, 0];
    } else if (grouped[0].count === 3 && grouped[1] && grouped[1].count === 2) {
      key = [6, grouped[0].rank, grouped[1].rank, 0, 0, 0];
    } else if (flush) {
      key = [5].concat(ranks).concat([0]);
      key = key.slice(0, 6);
    } else if (highStraight) {
      key = [4, highStraight, 0, 0, 0, 0];
    } else if (grouped[0].count === 3) {
      var tripKickers = sorted.filter(function (card) {
        return card.rank !== grouped[0].rank;
      }).map(function (card) { return card.rank; });
      key = [3, grouped[0].rank, tripKickers[0], tripKickers[1], 0, 0];
    } else if (grouped[0].count === 2 && grouped[1] && grouped[1].count === 2) {
      var pairKicker = sorted.filter(function (card) {
        return card.rank !== grouped[0].rank && card.rank !== grouped[1].rank;
      })[0].rank;
      key = [2, grouped[0].rank, grouped[1].rank, pairKicker, 0, 0];
    } else if (grouped[0].count === 2) {
      var pairKickers = sorted.filter(function (card) {
        return card.rank !== grouped[0].rank;
      }).map(function (card) { return card.rank; });
      key = [1, grouped[0].rank, pairKickers[0], pairKickers[1], pairKickers[2], 0];
    } else {
      key = [0].concat(ranks).slice(0, 6);
    }

    return {
      key: key,
      category: key[0],
      name: HAND_NAMES[key[0]],
      cards: sorted
    };
  }

  function compareKeys(left, right) {
    var length = Math.max(left.length, right.length);
    for (var i = 0; i < length; i += 1) {
      var a = left[i] || 0;
      var b = right[i] || 0;
      if (a !== b) return a > b ? 1 : -1;
    }
    return 0;
  }

  function compareHands(left, right) {
    return compareKeys(left.key, right.key);
  }

  function combinations5(cards) {
    var result = [];
    for (var a = 0; a < cards.length - 4; a += 1) {
      for (var b = a + 1; b < cards.length - 3; b += 1) {
        for (var c = b + 1; c < cards.length - 2; c += 1) {
          for (var d = c + 1; d < cards.length - 1; d += 1) {
            for (var e = d + 1; e < cards.length; e += 1) {
              result.push([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            }
          }
        }
      }
    }
    return result;
  }

  function bestFive(cards) {
    if (!cards || cards.length < 5 || cards.length > 7) {
      throw new Error('bestFive 需要 5 至 7 张牌');
    }
    if (cards.length === 5) return evaluate5(cards);
    var best = null;
    combinations5(cards).forEach(function (combo) {
      var hand = evaluate5(combo);
      if (!best || compareHands(hand, best) > 0) best = hand;
    });
    return best;
  }

  function categoryStrength(category) {
    return [
      0.16, 0.30, 0.48, 0.62, 0.70,
      0.78, 0.88, 0.95, 1.0
    ][category] || 0.16;
  }

  TH.Evaluator = {
    HAND_NAMES: HAND_NAMES,
    evaluate5: evaluate5,
    bestFive: bestFive,
    compareKeys: compareKeys,
    compareHands: compareHands,
    categoryStrength: categoryStrength
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
