(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});

  var SUITS = ['s', 'h', 'd', 'c'];
  var SUIT_SYMBOLS = { s: '♠', h: '♥', d: '♦', c: '♣' };
  var SUIT_NAMES = { s: '黑桃', h: '红桃', d: '方块', c: '梅花' };
  var RANK_LABELS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  var LABEL_RANKS = { T: 10, J: 11, Q: 12, K: 13, A: 14 };

  function rankLabel(rank) {
    return RANK_LABELS[rank] || String(rank);
  }

  function suitSymbol(suit) {
    return SUIT_SYMBOLS[suit];
  }

  function isRed(card) {
    return card.suit === 'h' || card.suit === 'd';
  }

  function parseCard(code) {
    if (typeof code !== 'string' || code.length < 2) {
      throw new Error('无效牌面: ' + code);
    }
    var suit = code.slice(-1);
    var rankCode = code.slice(0, -1).toUpperCase();
    var rank = LABEL_RANKS[rankCode] || Number(rankCode);
    if (SUITS.indexOf(suit) === -1 || !rank || rank < 2 || rank > 14) {
      throw new Error('无效牌面: ' + code);
    }
    return {
      id: rankCode + suit,
      rank: rank,
      suit: suit
    };
  }

  function makeCard(rank, suit) {
    return parseCard(rankLabel(rank) + suit);
  }

  function newDeck() {
    var deck = [];
    for (var suitIndex = 0; suitIndex < SUITS.length; suitIndex += 1) {
      for (var rank = 2; rank <= 14; rank += 1) {
        deck.push(makeCard(rank, SUITS[suitIndex]));
      }
    }
    return deck;
  }

  function cardName(card) {
    return SUIT_NAMES[card.suit] + rankLabel(card.rank);
  }

  function removeCards(deck, cards) {
    var used = {};
    cards.forEach(function (card) {
      used[card.id] = true;
    });
    return deck.filter(function (card) {
      return !used[card.id];
    });
  }

  TH.Cards = {
    SUITS: SUITS,
    parseCard: parseCard,
    makeCard: makeCard,
    newDeck: newDeck,
    rankLabel: rankLabel,
    suitSymbol: suitSymbol,
    isRed: isRed,
    cardName: cardName,
    removeCards: removeCards
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
