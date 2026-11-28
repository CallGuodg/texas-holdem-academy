(function (root) {
  'use strict';
  var TH = (root.TH = root.TH || {});

  var CHAPTERS = [
    { id: 1, name: '牌桌基础', range: [1, 3], note: '先看懂一手牌' },
    { id: 2, name: '行动与位置', range: [4, 6], note: '知道什么时候做什么' },
    { id: 3, name: '读牌与赔率', range: [7, 9], note: '开始计算风险' },
    { id: 4, name: '基础策略', range: [10, 12], note: '把知识变成决策' }
  ];

  var PLAYER_NAMES = ['你', '阿衡', '小满', '陆川', '可欣', '老周'];
  var PLAYER_STYLES = ['hero', 'rock', 'caller', 'aggressive', 'balanced', 'rock'];

  var LEVELS = [
    {
      id: 1,
      chapter: 1,
      title: '认识摊牌',
      subtitle: '七张牌里，选出最好的五张',
      goal: '跟完一手牌，看懂摊牌结果',
      concept: '你拿到 2 张底牌，桌面有 5 张公共牌。摊牌时，从 7 张里选最佳 5 张，不是底牌越多越好。',
      intro: ['这一手不考下注，先跟着牌桌走完四个阶段。', '最后会高亮真正参与比大小的五张牌。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 101,
      hands: [['Ah', 'Ad'], ['Kh', 'Qh'], ['9c', '8c'], ['7h', '6h'], ['Qs', 'Js'], ['Jc', 'Tc']],
      board: ['Kc', '9h', '4s', '2d', '7c'],
      aiPolicy: 'passive',
      checkpoints: [
        {
          id: 'l1-pre',
          street: 'preflop',
          title: '先花 20 看翻牌',
          prompt: '前面几位都只跟注。你在按钮位，要补齐大盲。',
          accept: ['call', 'check'],
          hints: ['跟注只需补齐当前最高下注。', '按钮位翻牌后最后行动，有信息优势。'],
          success: '跟注 20，翻牌圈见。',
          correction: '这一关先跟注进入翻牌，不必急着加注。',
          explanation: '新手先体验完整流程，再学习加注。你的 AA 很强，但目标不是赢最多，而是看懂摊牌。'
        },
        {
          id: 'l1-flop',
          street: 'flop',
          title: '看三张公共牌',
          prompt: '翻牌是 K、9、4。没人下注，轮到你。',
          accept: ['check'],
          hints: ['无人下注时，可以不投入筹码继续看牌。', '过牌不是弃牌。'],
          success: '过牌，继续看转牌。',
          correction: '没人下注时，最直接的行动是过牌。',
          explanation: '你的 AA 仍是一对 A。公共牌没有改变领先，但也不必每一街都下注。'
        },
        {
          id: 'l1-river',
          street: 'river',
          title: '走到摊牌',
          prompt: '五张公共牌发完，桌面仍没人下注。',
          accept: ['check'],
          hints: ['最后一轮仍可过牌。', '摊牌会自动比较最佳五张。'],
          success: '过牌，进入摊牌。',
          correction: '这里选择过牌，先观察对手的牌型。',
          explanation: '摊牌不是比谁的两张底牌更大，而是比七选五后的最佳组合。'
        }
      ],
      lesson: '你的一对 A 赢下底池。记住：底牌只是素材，最佳五张才决定胜负。'
    },
    {
      id: 2,
      chapter: 1,
      title: '七选五',
      subtitle: '底牌不是越多越好',
      goal: '找出一副只使用 1 张底牌的同花',
      concept: '最佳五张可以只用 1 张底牌。公共牌已经有四张红桃时，手里的 A 红桃就能补成同花。',
      intro: ['公共牌会改变底牌的用法。', '这一手请注意：你不需要把两张底牌都放进最佳组合。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 102,
      hands: [['Ah', '2c'], ['Ks', 'Qs'], ['9c', '9d'], ['Js', 'Jd'], ['Tc', 'Td'], ['8s', '7s']],
      board: ['Kh', 'Qh', '9h', '4h', '3s'],
      aiPolicy: 'passive',
      checkpoints: [
        {
          id: 'l2-pre',
          street: 'preflop',
          title: '用同花潜力看翻牌',
          prompt: '你在按钮位，前面都跟注。',
          accept: ['call', 'check'],
          hints: ['A 带同花潜力，翻牌后可能变成强牌。', '先低成本看三张公共牌。'],
          success: '跟注，进入翻牌。',
          correction: '这一关先跟注，观察红桃公共牌。',
          explanation: '同花潜力只有在翻牌后才开始成形，翻牌前不需要投入太多。'
        },
        {
          id: 'l2-flop',
          street: 'flop',
          title: '四张红桃出现了',
          prompt: '翻牌是 K 红桃、Q 红桃、9 红桃。你手里有 A 红桃。',
          accept: ['check'],
          hints: ['数一数同一种花色已经有几张。', '你只需要再一张红桃就是同花。'],
          success: '过牌，继续观察。',
          correction: '这里先过牌，留意公共牌的四张红桃。',
          explanation: '桌面四张红桃加你的 A 红桃，已经组成 A 高同花。你的一张底牌就够用。'
        },
        {
          id: 'l2-river',
          street: 'river',
          title: '只看一张底牌也能赢',
          prompt: '河牌发完，桌面仍是四张红桃。',
          accept: ['check'],
          hints: ['最佳五张可以从七张里任意选择。', '一张 A 红桃已经能补齐同花。'],
          success: '过牌，进入摊牌。',
          correction: '先过牌看摊牌，注意最佳五张的高亮。',
          explanation: '你的最佳五张是 A、K、Q、9、4 五张红桃，只使用了 A 这一张底牌。'
        }
      ],
      lesson: '七选五只看最终组合。可以使用 2 张、1 张，甚至 0 张底牌。'
    },
    {
      id: 3,
      chapter: 1,
      title: '牌型大小',
      subtitle: '同花为什么赢顺子',
      goal: '确认同花大于顺子，并跟到摊牌',
      concept: '牌型先比类别：同花高于顺子。翻牌已经组成同花时，即使对手有顺子，你仍然领先。',
      intro: ['你在翻牌圈已经组成同花。', '这手牌会展示同花和顺子在摊牌时的直接对比。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 103,
      hands: [['8c', '6c'], ['7d', '8d'], ['Ac', 'Kd'], ['Qs', 'Js'], ['5h', '5c'], ['4d', '3d']],
      board: ['9c', 'Tc', 'Jc', '2d', '3s'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'bet', potFraction: 0.5 }],
        '2:flop': [{ action: 'fold' }],
        '3:flop': [{ action: 'fold' }],
        '4:flop': [{ action: 'fold' }],
        '5:flop': [{ action: 'fold' }],
        '1:turn': [{ action: 'bet', potFraction: 0.5 }],
        '1:river': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l3-pre',
          street: 'preflop',
          title: '同花牌先低成本入局',
          prompt: '同花牌在翻牌前还不强，但看翻牌成本不高。',
          accept: ['call', 'check'],
          hints: ['两张梅花有同花潜力。', '按钮位可以用较小成本看翻牌。'],
          success: '跟注，进入翻牌。',
          correction: '先跟注看翻牌，同花潜力需要公共牌配合。',
          explanation: '翻牌前只用 20 看三张公共牌，符合小成本试错。'
        },
        {
          id: 'l3-flop',
          street: 'flop',
          title: '已经成同花，面对下注',
          prompt: '翻牌 9、10、J 都是梅花，你手里 8、6 也是梅花，已经组成同花。阿衡下注半池。',
          accept: ['call'],
          hints: ['数一数，五张梅花已经齐了。', '同花目前领先顺子和一对。'],
          success: '跟注，保持领先。',
          correction: '你已经成同花，这里不应弃牌，跟注继续。',
          explanation: '同花是强牌。阿衡可能是顺子，但同花在牌型类别上高于顺子。'
        },
        {
          id: 'l3-turn',
          street: 'turn',
          title: '同花仍在，继续跟注',
          prompt: '转牌不是梅花，但你的同花仍然成立。阿衡再次下注半池。',
          accept: ['call'],
          hints: ['五张梅花没有失效。', '底池变大后，半池跟注仍然可控。'],
          success: '跟注，进入河牌。',
          correction: '这里继续跟注，保留已经组成的同花。',
          explanation: '转牌没有改变你的五张梅花；对手仍在为顺子投入。'
        },
        {
          id: 'l3-river',
          street: 'river',
          title: '摊牌前先过牌',
          prompt: '河牌没有梅花，但阿衡选择过牌。',
          accept: ['check'],
          hints: ['对手过牌时，你可以免费看摊牌。', '不要在没有把握时主动扩大底池。'],
          success: '过牌，进入摊牌。',
          correction: '对手已经过牌，先免费摊牌。',
          explanation: '阿衡有顺子，但你的五张梅花是同花。牌型类别决定你获胜。'
        }
      ],
      lesson: '同花高于顺子。比较牌型时先看类别，不要只数最大单牌。'
    },
    {
      id: 4,
      chapter: 2,
      title: '行动训练',
      subtitle: '有人下注时不能过牌',
      goal: '在有人下注时正确选择跟注',
      concept: '过牌只适用于当前无需跟注的情况。面对下注，只能在弃牌、跟注、加注中选择。',
      intro: ['这一关的动作按钮会随局面变化。', '注意“过牌”什么时候消失。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 104,
      hands: [['Qs', 'Qd'], ['Kh', 'Jh'], ['9c', '7c'], ['As', '4s'], ['Td', '9d'], ['6h', '5h']],
      board: ['8h', '5c', '2d', '9s', '3h'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'bet', potFraction: 0.5 }],
        '2:flop': [{ action: 'fold' }],
        '3:flop': [{ action: 'fold' }],
        '4:flop': [{ action: 'fold' }],
        '5:flop': [{ action: 'fold' }],
        '1:turn': [{ action: 'check' }],
        '1:river': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l4-pre',
          street: 'preflop',
          title: '用强对子进入翻牌',
          prompt: '你有一对 Q，前面都只跟注。',
          accept: ['call', 'raise'],
          hints: ['一对 Q 是强起手牌。', '加注也可以，但这一关重点是翻牌后的行动规则。'],
          success: '进入翻牌，观察行动按钮。',
          correction: '一对 Q 值得继续参与，跟注即可进入翻牌。',
          explanation: '翻牌前没有必须加注的硬规则；这一关主要训练翻牌后的行动合法性。'
        },
        {
          id: 'l4-flop',
          street: 'flop',
          title: '面对下注，过牌消失了',
          prompt: '阿衡下注半池，其他人都弃牌。轮到你。',
          accept: ['call', 'raise'],
          hints: ['当前有下注，不能用过牌回应。', '跟注补齐最高下注，继续看转牌。'],
          success: '跟注，继续这一手。',
          correction: '面对下注不能过牌；应跟注、加注或弃牌。',
          explanation: '过牌只适用于没有待跟注金额的情况。按钮禁用不是游戏卡住，而是规则限制。'
        },
        {
          id: 'l4-turn',
          street: 'turn',
          title: '对手过牌了',
          prompt: '转牌 9，阿衡过牌。',
          accept: ['check'],
          hints: ['对手没有下注，你可以免费看河牌。', '你的超对仍有摊牌价值。'],
          success: '过牌，控制底池。',
          correction: '对手过牌时，你也可以过牌，免费看下一张。',
          explanation: '现在没有待跟注金额，“过牌”按钮重新可用。'
        },
        {
          id: 'l4-river',
          street: 'river',
          title: '走到摊牌',
          prompt: '河牌 3，阿衡再次过牌。',
          accept: ['check'],
          hints: ['一对 Q 有摊牌价值。', '没有把握时不要强行扩大底池。'],
          success: '过牌，比较牌型。',
          correction: '这里过牌到摊牌即可。',
          explanation: '你的超对能击败一对 9 和一对 5。'
        }
      ],
      lesson: '行动按钮由规则决定。无需跟注才能过牌；面对下注只能弃牌、跟注或加注。'
    },
    {
      id: 5,
      chapter: 2,
      title: '位置的力量',
      subtitle: '后位多看一步',
      goal: '在按钮位用加注掌握主动',
      concept: '按钮位翻牌后最后行动，可以先看到对手的选择。位置优势能让你用更宽的范围主动加注。',
      intro: ['你在按钮位，这是六人桌最有利的位置。', '前面有人跟注，轮到你决定是否加注。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 105,
      hands: [['Kd', 'Qd'], ['Ah', '6h'], ['7c', '6c'], ['Jc', 'Tc'], ['9s', '9h'], ['4h', '4d']],
      board: ['Ks', '8h', '3c', '2d', '7s'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }, { action: 'call' }],
        '4:preflop': [{ action: 'call' }, { action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'fold' }],
        '2:preflop': [{ action: 'fold' }],
        '3:flop': [{ action: 'check' }],
        '4:flop': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l5-pre',
          street: 'preflop',
          title: '按钮位主动加注',
          prompt: '你拿 K 方块、Q 方块，前面两位跟注。',
          accept: ['raise'],
          hints: ['按钮位翻牌后最后行动。', 'KQ 同花有不错的可玩性，可以加注争取主动。'],
          success: '加注，利用位置掌握主动权。',
          correction: '这一关的推荐动作是加注，不只跟注。',
          explanation: '按钮位可以用更宽的范围加注。对手在不利位置，要先面对你的压力。'
        },
        {
          id: 'l5-flop',
          street: 'flop',
          title: '击中顶对，继续收费',
          prompt: '翻牌 K、8、3。你击中顶对 K，前面两位过牌。',
          accept: ['raise'],
          betRange: [0.35, 0.8],
          hints: ['顶对 K 加 Q 踢脚，是当前强牌。', '无人下注时，主动下注约半池。'],
          success: '下注约半池，继续掌握主动。',
          correction: '击中对子后可以主动下注，建议约半个底池。',
          explanation: '位置优势不只体现在翻牌前。对手过牌后，你用下注把优势转成底池价值。'
        }
      ],
      lesson: '位置越靠后，信息越多。按钮位适合主动加注，但也要根据牌力控制尺度。'
    },
    {
      id: 6,
      chapter: 2,
      title: '起手牌筛选',
      subtitle: '弃牌也是本事',
      goal: '在枪口位放弃 7 和 2',
      concept: '不是每一手牌都值得投入。位置差、牌力弱时，弃牌能避免后续更大的损失。',
      intro: ['你在枪口位，前面还没有人行动。', '手里是 7 梅花、2 方块，最弱的起手牌之一。'],
      buttonIndex: 3,
      stack: 1000,
      blinds: [10, 20],
      seed: 106,
      hands: [['7c', '2d'], ['Ah', 'Kh'], ['Qs', 'Js'], ['Td', '9d'], ['8c', '7d'], ['6h', '5h']],
      board: ['Kd', '9h', '4s', '2c', '8d'],
      endAfterCheckpoint: true,
      checkpoints: [
        {
          id: 'l6-pre',
          street: 'preflop',
          title: '最差位置加最弱牌',
          prompt: '枪口位第一个行动，拿到 7 和 2 不同花。',
          accept: ['fold'],
          hints: ['位置越靠前，越需要强牌。', '7 和 2 不同花既没有高牌，也没有同花和顺子潜力。'],
          success: '弃牌。这一手不参与。',
          correction: '这一关的正确选择是弃牌，不是花 20 看一看。',
          explanation: '弃牌不是认输，而是拒绝负期望投入。省下的筹码可以在更好的位置使用。'
        }
      ],
      lesson: '起手牌质量和位置要一起看。枪口位的 72o 不值得进入底池。'
    },
    {
      id: 7,
      chapter: 3,
      title: '顶对控池',
      subtitle: '别把一对打成全下',
      goal: '顶对遇到同花完成后及时弃牌',
      concept: '一对再大也只是一对。公共牌出现四张同花并且对手持续下注时，要警惕更强的牌。',
      intro: ['你击中了顶对 Q，但公共牌有三张红桃。', '阿衡持续下注，河牌又发出一张红桃。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 107,
      hands: [['As', 'Qd'], ['Ah', '5h'], ['Kc', 'Jc'], ['7d', '7c'], ['8s', '7s'], ['6d', '5d']],
      board: ['Qh', '9h', '8c', '2h', 'Th'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'bet', potFraction: 0.5 }],
        '2:flop': [{ action: 'fold' }],
        '3:flop': [{ action: 'fold' }],
        '4:flop': [{ action: 'fold' }],
        '5:flop': [{ action: 'fold' }],
        '1:turn': [{ action: 'bet', potFraction: 0.6 }]
      },
      checkpoints: [
        {
          id: 'l7-pre',
          street: 'preflop',
          title: 'AQ 不同花进入底池',
          prompt: '按钮位拿到 AQ 不同花，前面有人跟注。',
          accept: ['call', 'raise'],
          hints: ['AQ 是强起手牌。', '跟注即可先看翻牌，不必每次都用最大压力。'],
          success: '进入翻牌。',
          correction: 'AQ 值得继续，跟注即可。',
          explanation: '强起手牌不只有一种打法。这一关重点在翻牌后的风险识别。'
        },
        {
          id: 'l7-flop',
          street: 'flop',
          title: '顶对，但红桃在累积',
          prompt: '翻牌 Q、9、8，其中两张红桃。你击中顶对 Q，阿衡下注半池。',
          accept: ['call'],
          hints: ['你当前领先很多单对牌。', '但公共牌有两张红桃，需要留意同花听牌。'],
          success: '跟注，再看一张转牌。',
          correction: '翻牌圈先跟注，不要因为一张红桃就立刻放弃顶对。',
          explanation: '这时你仍有顶对，跟注成本可控。风险在后续公共牌。'
        },
        {
          id: 'l7-turn',
          street: 'turn',
          title: '第三张红桃出现',
          prompt: '转牌 2 红桃，桌面已有三张红桃。阿衡下注约 60% 底池。',
          accept: ['fold'],
          hints: ['顶对只是一对。', '对手持续下注，公共牌同花风险明显上升。'],
          success: '弃牌，避免把一对打成大底池。',
          correction: '这里应该弃牌，不再用顶对追大注。',
          explanation: '河牌还会发一张红桃，阿衡范围里有同花的可能。控制损失比“不甘心”更重要。'
        }
      ],
      lesson: '顶对有摊牌价值，但不是无敌。公共牌完成同花且对手持续施压时，要学会止损。'
    },
    {
      id: 8,
      chapter: 3,
      title: '补牌入门',
      subtitle: '同花听牌还有几张',
      goal: '识别 9 张同花补牌并跟注',
      concept: '翻牌后已有四张同花时，剩下 9 张同花色牌都能补成同花，这叫补牌。',
      intro: ['你手里是 A 红桃、K 红桃，翻牌又来了两张红桃。', '数一数：还有多少张红桃能帮你完成同花？'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 108,
      hands: [['Ah', 'Kh'], ['Kc', 'Qd'], ['Td', '9d'], ['8c', '7c'], ['6s', '5s'], ['4d', '3d']],
      board: ['Qh', '9h', '3c', '4s', '7h'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'bet', potFraction: 0.5 }],
        '2:flop': [{ action: 'fold' }],
        '3:flop': [{ action: 'fold' }],
        '4:flop': [{ action: 'fold' }],
        '5:flop': [{ action: 'fold' }],
        '1:turn': [{ action: 'bet', potFraction: 0.33 }],
        '1:river': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l8-pre',
          street: 'preflop',
          title: 'AK 同花入局',
          prompt: '按钮位拿到 A 红桃、K 红桃。',
          accept: ['call', 'raise'],
          hints: ['AK 同花是很强的起手牌。', '跟注或加注都合理，这一关先看翻牌。'],
          success: '进入翻牌。',
          correction: 'AK 同花值得继续，先跟注。',
          explanation: '同花 AK 同时具备高牌和同花潜力。'
        },
        {
          id: 'l8-flop',
          street: 'flop',
          title: '四张红桃，九张补牌',
          prompt: '翻牌 Q 红桃、9 红桃、3 梅花。你已有四张红桃。阿衡下注半池。',
          accept: ['call'],
          hints: ['同一种花色还剩 9 张没出现。', '跟注半池，保留两张牌完成同花的机会。'],
          success: '跟注，继续听同花。',
          correction: '四张同花有 9 张补牌，这手牌值得继续。',
          explanation: '你已有四张红桃，剩余 9 张红桃都是补牌。翻牌圈还有转牌和河牌两次机会。'
        },
        {
          id: 'l8-turn',
          street: 'turn',
          title: '转牌没到，价格变小',
          prompt: '转牌 4 梅花，仍不是红桃。阿衡这次只下注约三分之一底池。',
          accept: ['call'],
          hints: ['河牌还有一次机会。', '下注相对底池较小，跟注成本可控。'],
          success: '跟注，等河牌。',
          correction: '对手下注不大，继续跟注听同花。',
          explanation: '9 张补牌在转牌后还有一次机会。小注时，跟注价格更友好。'
        },
        {
          id: 'l8-river',
          street: 'river',
          title: '同花到了',
          prompt: '河牌 7 红桃，你完成了 A 高同花。阿衡过牌。',
          accept: ['check'],
          hints: ['你已经组成同花。', '对手过牌，先看摊牌；价值下注会在后续课程训练。'],
          success: '过牌，进入摊牌。',
          correction: '这一关先过牌看结果，价值下注留到第 11 关。',
          explanation: 'A 红桃、K 红桃、Q 红桃、9 红桃、7 红桃，组成 A 高同花。'
        }
      ],
      lesson: '翻牌后四张同花，通常有 9 张补牌。补牌数量是判断是否继续的重要依据。'
    },
    {
      id: 9,
      chapter: 3,
      title: '底池赔率',
      subtitle: '跟注前先看价格',
      goal: '用底池赔率判断一次跟注',
      concept: '跟注是否划算，要看投入与可赢底池的比例。8 张顺子补牌在单街约有 17% 机会。',
      intro: ['你有 9、8，翻牌是 7、6、2，已经有顺子听牌。', '转牌对手下注不大，注意底池价格。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 109,
      hands: [['9c', '8c'], ['Kd', 'Qs'], ['Ah', 'Jd'], ['Tc', 'Td'], ['8s', '8d'], ['4s', '4d']],
      board: ['7d', '6h', '2s', 'Kc', '5c'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'bet', potFraction: 0.35 }],
        '2:flop': [{ action: 'fold' }],
        '3:flop': [{ action: 'fold' }],
        '4:flop': [{ action: 'fold' }],
        '5:flop': [{ action: 'fold' }],
        '1:turn': [{ action: 'bet', potFraction: 0.25 }],
        '1:river': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l9-pre',
          street: 'preflop',
          title: '同花连牌入局',
          prompt: '9 梅花、8 梅花，按钮位。',
          accept: ['call', 'raise'],
          hints: ['同花连牌有顺子和同花潜力。', '这一关先低成本看翻牌。'],
          success: '进入翻牌。',
          correction: '这手牌有潜力，先跟注看翻牌。',
          explanation: '9 和 8 同花既能连成顺子，也有同花可能。'
        },
        {
          id: 'l9-flop',
          street: 'flop',
          title: '两端顺子听牌',
          prompt: '翻牌 7、6、2。你有 9、8、7、6，差 5 或 10 成顺。阿衡下注约三分之一底池。',
          accept: ['call'],
          hints: ['5 和 10 一共 8 张补牌。', '对手下注不大，跟注成本可控。'],
          success: '跟注，继续听顺子。',
          correction: '你有 8 张顺子补牌，面对小注应继续。',
          explanation: '两端顺子听牌通常有 8 张补牌，是常见的强听牌。'
        },
        {
          id: 'l9-turn',
          street: 'turn',
          title: '算一次价格',
          prompt: '转牌 K。底池约 200，阿衡下注 50。跟注 50 有机会赢约 300。',
          accept: ['call'],
          hints: ['跟注 50，需要约 14% 的胜率才划算。', '8 张补牌在单街约有 17% 机会。'],
          success: '跟注。价格合适。',
          correction: '这里的底池赔率支持跟注，不应弃牌。',
          explanation: '50 / (200 + 50 + 50) 约为 16.7%。8 张补牌单街约 17%，价格接近合理，加上河牌潜在收益更值得跟。'
        },
        {
          id: 'l9-river',
          street: 'river',
          title: '顺子完成',
          prompt: '河牌 5，你完成 5 到 9 的顺子。阿衡过牌。',
          accept: ['check'],
          hints: ['你已经组成顺子。', '先过牌进入摊牌，价值下注在后续课程。'],
          success: '过牌，进入摊牌。',
          correction: '这一关先看摊牌，确认顺子胜出。',
          explanation: '5、6、7、8、9 组成顺子，击败一对 K 和一对 10。'
        }
      ],
      lesson: '跟注前比较“需要多少胜率”和“有多少补牌”。小注不一定便宜，大注也不一定该弃。'
    },
    {
      id: 10,
      chapter: 4,
      title: '下注尺度',
      subtitle: '好牌要收费，但别吓跑对手',
      goal: '用约半池下注收取价值',
      concept: '强牌下注是为了让更弱的牌跟注。下注太小收益不足，太大容易让对手直接弃牌。',
      intro: ['你击中顶对 K，踢脚 Q。', '前面全部过牌，轮到你主动下注。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 110,
      hands: [['Ks', 'Qs'], ['Kh', 'Jd'], ['9s', '9d'], ['7c', '6c'], ['5h', '5d'], ['4s', '4d']],
      board: ['Kd', '8c', '3h', '2s', '7d'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'check' }, { action: 'call' }],
        '2:flop': [{ action: 'check' }, { action: 'fold' }],
        '3:flop': [{ action: 'check' }, { action: 'fold' }],
        '4:flop': [{ action: 'check' }, { action: 'fold' }],
        '5:flop': [{ action: 'check' }, { action: 'fold' }],
        '1:turn': [{ action: 'check' }],
        '1:river': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l10-pre',
          street: 'preflop',
          title: 'KQ 同花进入翻牌',
          prompt: '按钮位 K 黑桃、Q 黑桃，前面都跟注。',
          accept: ['call', 'raise'],
          hints: ['KQ 同花可玩性高。', '先进入翻牌，重点看下注尺度。'],
          success: '进入翻牌。',
          correction: '先跟注看翻牌，下一轮再练习尺度。',
          explanation: '这一关的核心是翻牌后的下注大小，不是翻牌前再加注。'
        },
        {
          id: 'l10-flop',
          street: 'flop',
          title: '顶对，轮到你收费',
          prompt: '翻牌 K、8、3。你击中顶对 K。前面五人都过牌。',
          accept: ['raise'],
          betRange: [0.35, 0.8],
          hints: ['顶对 K 加 Q 踢脚，明显领先。', '下注约半个底池，让一对 J 或一对 9 愿意跟。'],
          success: '下注尺度合适，开始收价值。',
          correction: '这里应主动下注，建议约半个底池。',
          explanation: '约半池下注既能扩大底池，也不至于让所有更弱的牌立刻弃牌。'
        },
        {
          id: 'l10-turn',
          street: 'turn',
          title: '转牌安全，可以控池',
          prompt: '转牌 2，阿衡过牌。',
          accept: ['check'],
          hints: ['牌面没有明显听牌。', '你已经下注一次，可以在转牌控制底池。'],
          success: '过牌，保留河牌选择。',
          correction: '这一关转牌选择过牌，练习节奏控制。',
          explanation: '不是每一街都要连续下注。转牌过牌可以让更弱的牌留在底池，也控制风险。'
        },
        {
          id: 'l10-river',
          street: 'river',
          title: '河牌再看一次',
          prompt: '河牌 7，阿衡过牌。',
          accept: ['check'],
          hints: ['你的顶对仍有摊牌价值。', '这一关先过牌看结果。'],
          success: '过牌，进入摊牌。',
          correction: '这里过牌，确认顶对胜出。',
          explanation: '顶对 K 击败对手的一对 K 带 J 踢脚。'
        }
      ],
      lesson: '价值下注要看对手愿不愿意跟。约半池是新手最容易执行的尺度之一。'
    },
    {
      id: 11,
      chapter: 4,
      title: '价值下注',
      subtitle: '河牌用强牌再收一笔',
      goal: '在河牌用三条主动收取价值',
      concept: '强牌在河牌仍应主动下注，让对手用更弱的牌支付。过牌只能赢底池，下注才可能多赢。',
      intro: ['你翻牌击中三条 9。', '前面一直控池，河牌对手过牌，这是收价值的机会。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 111,
      hands: [['9s', '9d'], ['Ks', 'Qh'], ['8c', '8d'], ['7s', '7c'], ['6h', '4h'], ['As', 'Js']],
      board: ['9c', '5h', '2d', 'Kc', '4c'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }],
        '4:preflop': [{ action: 'call' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'check' }],
        '1:flop': [{ action: 'check' }],
        '2:flop': [{ action: 'check' }],
        '3:flop': [{ action: 'check' }],
        '4:flop': [{ action: 'check' }],
        '5:flop': [{ action: 'check' }],
        '1:turn': [{ action: 'check' }],
        '2:turn': [{ action: 'check' }],
        '3:turn': [{ action: 'check' }],
        '4:turn': [{ action: 'check' }],
        '5:turn': [{ action: 'check' }],
        '1:river': [{ action: 'check' }, { action: 'call' }],
        '2:river': [{ action: 'check' }, { action: 'fold' }],
        '3:river': [{ action: 'check' }, { action: 'fold' }],
        '4:river': [{ action: 'check' }, { action: 'fold' }],
        '5:river': [{ action: 'check' }, { action: 'fold' }]
      },
      checkpoints: [
        {
          id: 'l11-pre',
          street: 'preflop',
          title: '中 pair 入局',
          prompt: '一对 9，按钮位。',
          accept: ['call', 'raise'],
          hints: ['中小对子能中三条。', '这一关重点在河牌价值下注。'],
          success: '进入翻牌。',
          correction: '一对 9 值得看翻牌，先跟注。',
          explanation: '小对子只要中三条，往往能赢得大底池。'
        },
        {
          id: 'l11-flop',
          street: 'flop',
          title: '击中三条，先控池',
          prompt: '翻牌 9、5、2。你击中三条 9，所有人过牌到你。',
          accept: ['check'],
          hints: ['三条非常强，但这一关先练习慢打。', '让对手留在底池，河牌再收价值。'],
          success: '过牌，隐藏牌力。',
          correction: '这一关先过牌，目标是河牌收价值。',
          explanation: '慢打不是每次都正确，但在对手牌力很弱时，可以让对手继续留在底池。'
        },
        {
          id: 'l11-turn',
          street: 'turn',
          title: '继续控池',
          prompt: '转牌 K，所有人再次过牌到你。',
          accept: ['check'],
          hints: ['K 可能让对手击中一对。', '继续隐藏三条，等待河牌。'],
          success: '过牌，进入河牌。',
          correction: '这一关继续过牌，把价值留到河牌。',
          explanation: '对手可能因为 K 而愿意在河牌支付。'
        },
        {
          id: 'l11-river',
          street: 'river',
          title: '河牌，开始收费',
          prompt: '河牌 4，阿衡过牌。你仍有三条 9。',
          accept: ['raise'],
          betRange: [0.4, 0.85],
          hints: ['三条 9 是当前强牌。', '下注约半池到三分之二底池，让一对 K 跟注。'],
          success: '河牌下注，收取价值。',
          correction: '这里有强牌，应在河牌主动下注。',
          explanation: '过牌只能赢当前底池；下注能让更弱的牌再支付一次。'
        }
      ],
      lesson: '价值下注不是诈唬，而是让更弱的牌付钱。河牌强牌不要只会过牌。'
    },
    {
      id: 12,
      chapter: 4,
      title: '综合考核',
      subtitle: '没有提示，独立完成',
      goal: '独立完成翻牌前加注和翻牌后加注',
      concept: '把位置、牌力、下注尺度放在一起。考核关仍然可以犯错，但反馈会等到你做出选择后。',
      intro: ['你拿到一对 J，按钮位。', '这一关没有策略提示，完成两次关键决策。'],
      buttonIndex: 0,
      stack: 1000,
      blinds: [10, 20],
      seed: 112,
      exam: true,
      hands: [['Js', 'Jh'], ['9h', '8h'], ['Kd', 'Qd'], ['Ac', 'Tc'], ['7c', '7d'], ['6c', '5c']],
      board: ['Jd', '7s', '4h', '9c', '2s'],
      aiPlan: {
        '3:preflop': [{ action: 'call' }, { action: 'call' }],
        '4:preflop': [{ action: 'call' }, { action: 'fold' }],
        '5:preflop': [{ action: 'fold' }],
        '1:preflop': [{ action: 'call' }],
        '2:preflop': [{ action: 'fold' }],
        '1:flop': [{ action: 'bet', potFraction: 0.4 }],
        '2:flop': [{ action: 'fold' }],
        '3:flop': [{ action: 'fold' }],
        '1:turn': [{ action: 'check' }],
        '1:river': [{ action: 'check' }]
      },
      checkpoints: [
        {
          id: 'l12-pre',
          street: 'preflop',
          title: '强对子，主动加注',
          prompt: '一对 J，按钮位，前面两位跟注。',
          accept: ['raise'],
          hints: ['考核关不提供策略提示。'],
          success: '加注，掌握主动。',
          correction: '一对 J 在按钮位应主动加注。',
          explanation: '一对 J 是强起手牌，位置又靠后，加注能建立底池并争取主动。'
        },
        {
          id: 'l12-flop',
          street: 'flop',
          title: '击中三条，面对下注',
          prompt: '翻牌 J、7、4。你击中三条 J。阿衡下注约 40% 底池。',
          accept: ['raise'],
          hints: ['考核关不提供策略提示。'],
          success: '加注，向更强范围收费。',
          correction: '三条 J 是强牌，面对下注应加注。',
          explanation: '三条 J 领先大多数单对和听牌，加注能扩大底池，也能保护牌力。'
        }
      ],
      lesson: '你完成了综合考核。独立做决策，再用复盘检查理由，比背答案更重要。'
    }
  ];

  function getLevel(id) {
    return LEVELS.filter(function (level) { return level.id === Number(id); })[0] || null;
  }

  TH.Levels = {
    CHAPTERS: CHAPTERS,
    PLAYER_NAMES: PLAYER_NAMES,
    PLAYER_STYLES: PLAYER_STYLES,
    list: LEVELS,
    get: getLevel
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis);
