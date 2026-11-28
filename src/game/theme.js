(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});

  var C = {
    paper: '#F4EEDF',
    paperWarm: '#EDE2CC',
    paperDeep: '#E1D2B8',
    ivory: '#FBF7EC',
    ink: '#1B2A24',
    inkSoft: '#4D5A52',
    muted: '#7A8078',
    line: 'rgba(35, 49, 41, 0.14)',
    lineStrong: 'rgba(35, 49, 41, 0.26)',
    green: '#174A38',
    greenDeep: '#0D3427',
    greenMid: '#235B46',
    greenLight: '#3C755D',
    brass: '#B89355',
    brassDark: '#866532',
    brassLight: '#D9C08D',
    red: '#AE453B',
    redDark: '#7E3029',
    white: '#FFFFFF',
    shadow: 'rgba(11, 30, 22, 0.22)',
    success: '#2F6B4F',
    successBg: '#E4EFE2'
  };

  function serif(size, weight) {
    return (weight || 500) + ' ' + size + 'px Georgia, "Songti SC", "STSong", "Noto Serif SC", serif';
  }

  function sans(size, weight) {
    return (weight || 400) + ' ' + size + 'px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function strokeRoundRect(ctx, x, y, w, h, r, stroke, lineWidth) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 1;
    ctx.stroke();
  }

  function text(ctx, value, x, y, options) {
    var opts = options || {};
    ctx.save();
    ctx.font = opts.font || sans(opts.size || 13, opts.weight || 400);
    ctx.fillStyle = opts.color || C.ink;
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = opts.baseline || 'alphabetic';
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.fillText(String(value), x, y);
    ctx.restore();
  }

  function wrapLines(ctx, value, maxWidth, font) {
    ctx.save();
    ctx.font = font;
    var punctuation = '。，、；：！？）》」』”’';
    var paragraphs = String(value).split('\n');
    var lines = [];
    paragraphs.forEach(function (paragraph) {
      if (!paragraph) {
        lines.push('');
        return;
      }
      var line = '';
      for (var i = 0; i < paragraph.length; i += 1) {
        var character = paragraph[i];
        var test = line + character;
        if (ctx.measureText(test).width > maxWidth && line) {
          if (punctuation.indexOf(character) !== -1) {
            lines.push(line + character);
            line = '';
          } else {
            lines.push(line);
            line = character;
          }
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
    });
    ctx.restore();
    return lines;
  }

  function paragraph(ctx, value, x, y, maxWidth, options) {
    var opts = options || {};
    var font = opts.font || sans(opts.size || 13, opts.weight || 400);
    var lineHeight = opts.lineHeight || Math.round((opts.size || 13) * 1.7);
    var lines = wrapLines(ctx, value, maxWidth, font);
    var limit = opts.maxLines || lines.length;
    lines.slice(0, limit).forEach(function (line, index) {
      text(ctx, line, x, y + index * lineHeight, {
        font: font,
        color: opts.color || C.inkSoft,
        align: opts.align || 'left'
      });
    });
    return y + Math.min(lines.length, limit) * lineHeight;
  }

  function button(ctx, rect, label, options) {
    var opts = options || {};
    var disabled = !!opts.disabled;
    var variant = opts.variant || 'primary';
    var fill = C.green;
    var stroke = C.green;
    var color = C.ivory;
    var subColor = 'rgba(251, 247, 236, 0.72)';
    if (variant === 'secondary') {
      fill = 'rgba(251, 247, 236, 0.06)';
      stroke = C.brassDark;
      color = C.ink;
      subColor = C.muted;
    } else if (variant === 'brass') {
      fill = C.brass;
      stroke = C.brass;
      color = C.greenDeep;
      subColor = 'rgba(13, 52, 39, 0.72)';
    } else if (variant === 'danger') {
      fill = 'rgba(174, 69, 59, 0.07)';
      stroke = 'rgba(174, 69, 59, 0.45)';
      color = C.redDark;
      subColor = 'rgba(126, 48, 41, 0.7)';
    } else if (variant === 'paper') {
      fill = C.paper;
      stroke = C.lineStrong;
      color = C.ink;
      subColor = C.muted;
    }

    ctx.save();
    if (disabled) ctx.globalAlpha = 0.42;
    if (opts.shadow && !disabled) {
      ctx.shadowColor = 'rgba(13, 52, 39, 0.14)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
    }
    fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, opts.radius || 12, fill);
    ctx.shadowColor = 'transparent';
    strokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, opts.radius || 12, stroke, opts.focus ? 1.4 : 0.8);
    ctx.restore();

    ctx.save();
    if (disabled) ctx.globalAlpha = 0.42;
    if (rect.subLabel) {
      text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 5, {
        font: sans(opts.fontSize || 14, 500),
        color: color,
        align: 'center',
        baseline: 'middle'
      });
      text(ctx, rect.subLabel, rect.x + rect.w / 2, rect.y + rect.h / 2 + 12, {
        font: sans(10, 400),
        color: subColor,
        align: 'center',
        baseline: 'middle'
      });
    } else {
      text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, {
        font: sans(opts.fontSize || 14, 500),
        color: color,
        align: 'center',
        baseline: 'middle'
      });
    }
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, outer, inner, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 10; i += 1) {
      var radius = i % 2 === 0 ? outer : inner;
      var angle = -Math.PI / 2 + (i * Math.PI) / 5;
      var x = cx + Math.cos(angle) * radius;
      var y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  function crest(ctx, cx, cy, radius, options) {
    var opts = options || {};
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = opts.fill || C.green;
    ctx.fill();
    ctx.strokeStyle = opts.stroke || C.brass;
    ctx.lineWidth = opts.lineWidth || 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217, 192, 141, 0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    text(ctx, 'TH', cx, cy + radius * 0.06, {
      font: serif(radius * 0.78, 500),
      color: opts.color || C.brassLight,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
  }

  function card(ctx, playingCard, x, y, w, h, options) {
    var opts = options || {};
    var radius = Math.max(4, Math.min(7, w * 0.12));
    ctx.save();
    if (opts.dim) ctx.globalAlpha = 0.38;
    if (opts.shadow !== false) {
      ctx.shadowColor = 'rgba(13, 30, 22, 0.24)';
      ctx.shadowBlur = opts.selected ? 12 : 7;
      ctx.shadowOffsetY = opts.selected ? 4 : 3;
    }
    fillRoundRect(ctx, x, y, w, h, radius, C.ivory);
    ctx.shadowColor = 'transparent';
    strokeRoundRect(ctx, x, y, w, h, radius, opts.selected ? C.brass : 'rgba(27, 42, 36, 0.18)', opts.selected ? 2 : 0.7);

    if (playingCard) {
      var color = TH.Cards.isRed(playingCard) ? C.red : C.ink;
      var rank = TH.Cards.rankLabel(playingCard.rank);
      var suit = TH.Cards.suitSymbol(playingCard.suit);
      if (w < 34) {
        var compactRank = Math.max(5.5, Math.min(w * 0.62, Math.max(7, h * 0.32)));
        if (rank.length > 1) compactRank *= 0.86;
        text(ctx, rank, x + w / 2, y + h * 0.32, {
          font: serif(compactRank, 500),
          color: color,
          align: 'center',
          baseline: 'middle'
        });
        text(ctx, suit, x + w / 2, y + h * 0.72, {
          font: sans(Math.max(5.5, Math.min(w * 0.55, h * 0.26)), 400),
          color: color,
          align: 'center',
          baseline: 'middle'
        });
        ctx.restore();
        return;
      }
      var rankSize = Math.max(10, Math.round(h * 0.22));
      text(ctx, rank, x + w * 0.16, y + h * 0.16, {
        font: serif(rankSize, 500),
        color: color,
        align: 'center',
        baseline: 'middle'
      });
      text(ctx, suit, x + w * 0.16, y + h * 0.36, {
        font: sans(Math.max(8, rankSize * 0.7), 400),
        color: color,
        align: 'center',
        baseline: 'middle'
      });
      text(ctx, suit, x + w / 2, y + h * 0.58, {
        font: sans(Math.max(14, h * 0.38), 400),
        color: color,
        align: 'center',
        baseline: 'middle'
      });
      if (w >= 32) {
        text(ctx, rank, x + w * 0.82, y + h * 0.88, {
          font: serif(rankSize * 0.78, 500),
          color: color,
          align: 'center',
          baseline: 'middle'
        });
      }
    } else {
      fillRoundRect(ctx, x + 2, y + 2, w - 4, h - 4, radius - 1, C.green);
      ctx.save();
      roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, radius - 1);
      ctx.clip();
      ctx.strokeStyle = 'rgba(217, 192, 141, 0.18)';
      ctx.lineWidth = 0.7;
      var step = Math.max(7, w * 0.25);
      for (var offset = -h; offset < w + h; offset += step) {
        ctx.beginPath();
        ctx.moveTo(x + offset, y + h);
        ctx.lineTo(x + offset + h, y);
        ctx.stroke();
      }
      ctx.restore();
      roundRectPath(ctx, x + 4, y + 4, w - 8, h - 8, radius - 2);
      ctx.strokeStyle = 'rgba(217, 192, 141, 0.65)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(13, 52, 39, 0.86)';
      ctx.fill();
      ctx.strokeStyle = C.brass;
      ctx.stroke();
      text(ctx, 'TH', x + w / 2, y + h / 2 + 1, {
        font: serif(Math.max(8, h * 0.15), 500),
        color: C.brassLight,
        align: 'center',
        baseline: 'middle'
      });
    }
    ctx.restore();
  }

  function chip(ctx, cx, cy, radius, color) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = color || C.brass;
    ctx.fill();
    ctx.strokeStyle = 'rgba(80, 55, 25, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 247, 236, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  function pill(ctx, x, y, w, h, fill, stroke) {
    fillRoundRect(ctx, x, y, w, h, h / 2, fill);
    if (stroke) strokeRoundRect(ctx, x, y, w, h, h / 2, stroke, 0.7);
  }

  TH.Theme = {
    colors: C,
    serif: serif,
    sans: sans,
    roundRectPath: roundRectPath,
    fillRoundRect: fillRoundRect,
    strokeRoundRect: strokeRoundRect,
    text: text,
    wrapLines: wrapLines,
    paragraph: paragraph,
    button: button,
    drawStar: drawStar,
    crest: crest,
    card: card,
    chip: chip,
    pill: pill
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
