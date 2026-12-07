(function () {
  'use strict';

  const ENEMY_TEMPLATES = {
    crab: {
      name: '深海甲壳兽', sprite: 'art/sprite/crab.png', hp: 24,
      trait: { id: 'carapace', name: '甲壳护体', icon: '🦀', desc: '敌方回合结束若无护盾，自动生成 3 点护盾' },
      intents: [{ kind: 'attack', value: 6 }, { kind: 'attack_defend', attack: 4, defend: 4 }],
    },
    jelly: {
      name: '电弧水母', sprite: 'art/sprite/jelly.png', hp: 20,
      trait: { id: 'bio_toxin', name: '生物毒素', icon: '🪼', desc: '攻击时额外施加 +8% 深渊侵蚀' },
      intents: [{ kind: 'multi_attack', value: 3, hits: 2 }, { kind: 'attack', value: 7 }],
    },
    eel: {
      name: '高压电鳗', sprite: 'art/sprite/eel.svg', hp: 23,
      trait: { id: 'shock_leak', name: '高压漏电', icon: '⚡', desc: '攻击时往弃牌堆塞入 1 张《信号干扰》' },
      intents: [{ kind: 'attack', value: 7 }, { kind: 'multi_attack', value: 3, hits: 3 }],
    },
    aegis: {
      name: '护盾守卫', sprite: 'art/sprite/aegis.svg', hp: 28,
      trait: { id: 'thorns', name: '甲壳反震', icon: '🛡️', desc: '持有护盾时受击，反弹 3 点伤害给核心' },
      intents: [{ kind: 'defend', value: 8 }, { kind: 'attack_defend', attack: 6, defend: 4 }],
    },
    splitter: {
      name: '分裂母体', sprite: 'art/sprite/splitter.svg', hp: 26,
      trait: { id: 'mitosis', name: '裂变增殖', icon: '🧬', desc: '生命首次跌破 50% 时，分裂出 1 只同血量幼体' },
      intents: [{ kind: 'attack', value: 5 }, { kind: 'multi_attack', value: 2, hits: 3 }],
    },
    jammer: {
      name: '脉冲干扰鳐', sprite: 'art/sprite/jammer.svg', hp: 24,
      trait: { id: 'signal_jam', name: '信号劫持', icon: '📡', desc: '行动时往弃牌堆塞入 1 张《信号干扰》' },
      intents: [{ kind: 'corrupt', attack: 5, corruption: 12 }, { kind: 'attack', value: 7 }],
    },
    phantom: {
      name: '幽灵潜行体', sprite: 'art/sprite/phantom.svg', hp: 22,
      trait: { id: 'phase_shift', name: '相位虚化', icon: '👻', desc: '奇数回合受到的伤害降低 40%' },
      intents: [{ kind: 'attack_defend', attack: 5, defend: 5 }, { kind: 'attack', value: 8 }],
    },
    giant: {
      name: '重甲巨兽', sprite: 'art/sprite/giant.png', hp: 34,
      trait: { id: 'abyss_charge', name: '深海重压', icon: '🐋', desc: '蓄力 1 回合后，释放双倍伤害深海重锤' },
      intents: [
        { kind: 'defend', value: 6 }, { kind: 'attack', value: 11 },
        { kind: 'charge', value: 0 }, { kind: 'heavy_attack', value: 24 },
      ],
    },
    boss_leviathan: {
      name: '深渊利维坦', sprite: 'art/sprite/boss-leviathan.svg', hp: 105, isBoss: true,
      trait: { id: 'leviathan_maw', name: '深海吞噬', icon: '👑',
        desc: '≤50% HP 狂暴转阶段；蓄力期间未破盾将释放 28 伤深海巨浪！' },
      intents: [
        { kind: 'attack_defend', attack: 10, defend: 7 },
        { kind: 'multi_attack', value: 5, hits: 3 },
        { kind: 'attack', value: 16 },
      ],
      phase2Intents: [
        { kind: 'boss_charge', defend: 20 },
        { kind: 'boss_tidal_maw', value: 28, stunnedValue: 10 },
        { kind: 'attack_defend', attack: 16, defend: 10 },
      ],
    },
    boss_siren: {
      name: '深海塞壬', sprite: 'art/sprite/boss-siren.svg', hp: 155, isBoss: true,
      trait: { id: 'siren_chorus', name: '深渊歌谣', icon: '🧜‍♀️',
        desc: '≤50% HP 二阶段：打出战术/能力牌时 +5% 侵蚀并自回 4 HP；持续塞入《塞壬幻音》！' },
      intents: [
        { kind: 'corrupt', attack: 8, corruption: 20 },
        { kind: 'attack_defend', attack: 10, defend: 6 },
        { kind: 'multi_attack', value: 4, hits: 3 },
      ],
      phase2Intents: [
        { kind: 'boss_siren_song', attack: 12, corruption: 22, statusCardId: 'status_siren_echo' },
        { kind: 'multi_attack', value: 7, hits: 3 },
        { kind: 'corrupt', attack: 10, corruption: 20 },
      ],
    },
  };
  const ELITE_TEMPLATES = {
    elite_furnace_crab: {
      name: '深渊熔炉蟹', sprite: 'art/sprite/enemy-aegis.png', fallbackSprite: ENEMY_TEMPLATES.aegis.sprite,
      hp: 82, isElite: true, stunned: false,
      trait: { id: 'furnace_shell', name: '过热装甲', icon: '🔥',
        desc: '每回合叠盾并塞过热牌；单回合击破护盾触发外壳爆裂(-14真伤并眩晕)！' },
      intents: [{ kind: 'attack_defend', attack: 10, defend: 12 }, { kind: 'defend', value: 16 }],
    },
    elite_volt_matriarch: {
      name: '电磁母鳗', sprite: 'art/sprite/enemy-eel.png', fallbackSprite: ENEMY_TEMPLATES.eel.sprite,
      hp: 78, isElite: true, filmStacks: 2,
      trait: { id: 'volt_film', name: '静电护膜', icon: '⚡',
        desc: '持膜时挨打反电 2 伤；触发节点技能或协议骰直接震碎护膜并挂 2 易伤！' },
      intents: [{ kind: 'attack', value: 12 }, { kind: 'multi_attack', value: 5, hits: 3 }],
    },
    elite_bone_swarm: {
      name: '骸骨水母群', sprite: 'art/sprite/enemy-jelly.png', fallbackSprite: ENEMY_TEMPLATES.jelly.sprite,
      hp: 128, isElite: true, bonusAttack: 0, hitByAoeThisTurn: false,
      trait: { id: 'regen_swarm', name: '再生触须', icon: '🦴',
        desc: '回合内未受全体 AOE 伤害，回合末自回 10 HP 且永久攻击 +3！' },
      intents: [{ kind: 'multi_attack', value: 5, hits: 2 }, { kind: 'attack', value: 13 }],
    },
    elite_void_eye: {
      name: '虚空观测眼', sprite: 'art/sprite/enemy-phantom.png', fallbackSprite: ENEMY_TEMPLATES.phantom.sprite,
      hp: 136, isElite: true,
      trait: { id: 'void_mirror', name: '侵蚀镜像', icon: '👁️',
        desc: '高频推高玩家侵蚀；但玩家深渊共鸣(≥50%)时对其伤害额外 +40%！' },
      intents: [{ kind: 'corrupt', attack: 11, corruption: 20 }, { kind: 'corrupt', attack: 8, corruption: 24 }],
    },
    elite_dreadnought: {
      name: '铁壁潜艇残骸', sprite: 'art/sprite/enemy-giant.png', fallbackSprite: ENEMY_TEMPLATES.giant.sprite,
      hp: 185, isElite: true,
      trait: { id: 'doomsday_cannon', name: '倒计时歼星炮', icon: '🚀',
        desc: '蓄力 2 回合后轰出 32 伤主炮！每层虚弱/易伤/腐蚀减少 4 点威力。' },
      intents: [{ kind: 'boss_charge', defend: 14 }, { kind: 'boss_charge', defend: 14 },
        { kind: 'doomsday_beam', value: 32 }],
    },
    elite_twin_wraiths: {
      name: '噬魂双子', sprite: 'art/sprite/enemy-splitter.png', fallbackSprite: ENEMY_TEMPLATES.splitter.sprite,
      hp: 115, isElite: true,
      trait: { id: 'soul_bond', name: '生死契约', icon: '👯',
        desc: '双体同场；若仅击杀一只，存活者下回合末复活同伴至 40% 血！' },
      intents: [{ kind: 'attack', value: 10 }, { kind: 'multi_attack', value: 4, hits: 3 }],
    },
    elite_abyss_weaver: {
      name: '深渊编织者', sprite: 'art/sprite/enemy-jammer.png', fallbackSprite: ENEMY_TEMPLATES.jammer.sprite,
      hp: 255, isElite: true,
      trait: { id: 'abyss_web', name: '侵蚀织网', icon: '🕸️',
        desc: '每打出 3 张牌触发织网(+6%侵蚀与+6盾)；行动推高侵蚀并塞入《塞壬幻音》！' },
      intents: [{ kind: 'boss_siren_song', attack: 14, corruption: 22, statusCardId: 'status_siren_echo' },
        { kind: 'attack_defend', attack: 16, defend: 14 }],
    },
    elite_void_maw: {
      name: '虚空巨口', sprite: 'art/sprite/enemy-crab.png', fallbackSprite: ENEMY_TEMPLATES.crab.sprite,
      hp: 275, isElite: true,
      trait: { id: 'shield_devour', name: '吞盾重咬', icon: '🦷',
        desc: '打出战术牌时永久攻击 +3；攻击前先吞噬玩家 50% 护盾再造成伤害！' },
      intents: [{ kind: 'heavy_attack', value: 20 }, { kind: 'attack_defend', attack: 15, defend: 12 }],
    },
    elite_abyss_arbiter: {
      name: '终局裁决者', sprite: 'art/sprite/enemy-giant.png', fallbackSprite: ENEMY_TEMPLATES.giant.sprite,
      hp: 295, isElite: true, isHidden: true,
      trait: { id: 'shield_siphon', name: '护盾虹吸', icon: '⚖️',
        desc: '【隐藏精英】攻击前吸取玩家 50% 护盾并等额转化为额外伤害！' },
      intents: [{ kind: 'heavy_attack', value: 24 }, { kind: 'corrupt', attack: 18, corruption: 22 },
        { kind: 'attack_defend', attack: 20, defend: 18 }],
    },
    elite_singularity_hive: {
      name: '奇点母体', sprite: 'art/sprite/enemy-jammer.png', fallbackSprite: ENEMY_TEMPLATES.jammer.sprite,
      hp: 315, isElite: true, isHidden: true,
      trait: { id: 'singularity_regen', name: '奇点再生', icon: '🧬',
        desc: '【隐藏精英】每回合塞入过热与幻音；若单回合受击少于 2 次则回复 14 HP！' },
      intents: [{ kind: 'boss_siren_song', attack: 18, corruption: 20, statusCardId: 'status_siren_echo' },
        { kind: 'titan_overheat_barrage', attack: 20 }, { kind: 'multi_attack', value: 9, hits: 3 }],
    },
  };
  const HIDDEN_ENEMY_TEMPLATES = {
    hidden_echo_wraith: {
      name: '回响残影', sprite: 'art/sprite/enemy-phantom.png', fallbackSprite: ENEMY_TEMPLATES.phantom.sprite,
      hp: 145, isHidden: true,
      trait: { id: 'echo_counter', name: '回响反噬', icon: '🪞',
        desc: '【隐藏敌】每次受到卡牌攻击时获得 4 护盾并反弹 3 点伤害！' },
      intents: [{ kind: 'multi_attack', value: 9, hits: 2 }, { kind: 'attack_defend', attack: 16, defend: 14 }],
    },
    hidden_inquisitor: {
      name: '律令审判官', sprite: 'art/sprite/enemy-jammer.png', fallbackSprite: ENEMY_TEMPLATES.jammer.sprite,
      hp: 155, isHidden: true,
      trait: { id: 'decree_tax', name: '审判律令', icon: '📜',
        desc: '【隐藏敌】攻击塞入《信号干扰》，并压制玩家下回合最多只能打出 4 张牌！' },
      intents: [{ kind: 'corrupt', attack: 16, corruption: 18 }, { kind: 'heavy_attack', value: 22 }],
    },
    hidden_phase_watcher: {
      name: '双相观测体', sprite: 'art/sprite/enemy-aegis.png', fallbackSprite: ENEMY_TEMPLATES.aegis.sprite,
      hp: 160, isHidden: true,
      trait: { id: 'phase_barrier', name: '双相护幕', icon: '👁️',
        desc: '【隐藏敌】玩家侵蚀 <50% 时受直接伤害 -35%；≥50% 时每回合额外 +12 护盾！' },
      intents: [{ kind: 'attack_defend', attack: 17, defend: 12 }, { kind: 'heavy_attack', value: 24 }],
    },
  };
  const OMEGA_ASPECTS = Object.freeze({
    truth_return: Object.freeze({
      name: '审判方舟 · ABYSS-Ω',
      trait: Object.freeze({
        id: 'omega_ark', name: '归航裁决态', icon: '🌅',
        desc: '【真结局 BOSS】开场 60 护盾，有盾时反伤 4 点；≤50% HP 开启灭口炮击！',
      }),
      bonusShield: 60,
      phase2Intents: [
        Object.freeze({ kind: 'boss_charge', defend: 28 }),
        Object.freeze({ kind: 'boss_tidal_maw', value: 38, stunnedValue: 14 }),
        Object.freeze({ kind: 'multi_attack', value: 12, hits: 3 }),
      ],
    }),
    abyss_assimilation: Object.freeze({
      name: '原初母巢 · ABYSS-Ω',
      trait: Object.freeze({
        id: 'omega_hive', name: '同化胎动态', icon: '🌀',
        desc: '【真结局 BOSS】高额侵蚀潮汐与双重塞牌；≤50% HP 每回合额外吞噬 8 HP 与 +12% 侵蚀！',
      }),
      bonusShield: 35,
      phase2Intents: [
        Object.freeze({ kind: 'boss_siren_song', attack: 22, corruption: 26, statusCardId: 'status_siren_echo' }),
        Object.freeze({ kind: 'titan_overheat_barrage', attack: 24 }),
        Object.freeze({ kind: 'corrupt', attack: 20, corruption: 24 }),
      ],
    }),
    machine_ascension: Object.freeze({
      name: '铁律主脑 · ABYSS-Ω',
      trait: Object.freeze({
        id: 'omega_mainframe', name: '飞升奇点态', icon: '⚙️',
        desc: '【真结局 BOSS】每逢偶数回合压制玩家下回合最多出 4 张牌，并释放过热弹幕！',
      }),
      bonusShield: 50,
      phase2Intents: [
        Object.freeze({ kind: 'titan_overheat_barrage', attack: 24 }),
        Object.freeze({ kind: 'boss_charge', defend: 30 }),
        Object.freeze({ kind: 'heavy_attack', value: 34 }),
      ],
    }),
    silent_vigil: Object.freeze({
      name: '无名守门人 · ABYSS-Ω',
      trait: Object.freeze({
        id: 'omega_vigil', name: '静默潮汐态', icon: '⚓',
        desc: '【真结局 BOSS】常驻 25% 减伤外壳；蓄力灭世潮汐若未破盾将造成 48 点毁灭伤害！',
      }),
      bonusShield: 45,
      phase2Intents: [
        Object.freeze({ kind: 'boss_charge', defend: 32 }),
        Object.freeze({ kind: 'boss_tidal_maw', value: 48, stunnedValue: 16 }),
        Object.freeze({ kind: 'attack_defend', attack: 24, defend: 20 }),
      ],
    }),
  });
  const BOSS_TEMPLATES = {
    boss_leviathan: ENEMY_TEMPLATES.boss_leviathan,
    boss_siren: ENEMY_TEMPLATES.boss_siren,
    boss_titan: {
      name: '沉没泰坦 · 喀戎', sprite: 'art/sprite/boss-leviathan.png',
      fallbackSprite: ENEMY_TEMPLATES.boss_leviathan.sprite, hp: 290, isBoss: true,
      trait: { id: 'titan_meltdown', name: '反应堆熔毁', icon: '🤖',
        desc: '≤50% HP 熔毁二阶段：每回合轰炸并塞《反应堆过热》，但自身承受 +25% 伤害！' },
      intents: [{ kind: 'attack_defend', attack: 16, defend: 14 }, { kind: 'multi_attack', value: 8, hits: 2 },
        { kind: 'heavy_attack', value: 22 }],
      phase2Intents: [{ kind: 'titan_overheat_barrage', attack: 18 }, { kind: 'heavy_attack', value: 26 }],
    },
    boss_warden: {
      name: '铁律巨像 · 反应堆守卫', sprite: 'art/sprite/boss-leviathan.png',
      fallbackSprite: ENEMY_TEMPLATES.boss_leviathan.sprite, hp: 360, isBoss: true,
      trait: { id: 'reactor_bastion', name: '铁律壁垒', icon: '🏛️',
        desc: '有盾反伤 3 点；≤50% HP 二阶段每受 1 张攻击牌自增 +4 护盾并开启超载炮！' },
      intents: [{ kind: 'boss_charge', defend: 22 }, { kind: 'boss_tidal_maw', value: 30, stunnedValue: 12 },
        { kind: 'attack_defend', attack: 18, defend: 16 }],
      phase2Intents: [{ kind: 'titan_overheat_barrage', attack: 22 }, { kind: 'multi_attack', value: 11, hits: 3 },
        { kind: 'boss_charge', defend: 26 }],
    },
    boss_abyss_zero: {
      name: 'ABYSS-00 · 初代母巢核心', sprite: 'art/sprite/boss-siren.png',
      fallbackSprite: ENEMY_TEMPLATES.boss_siren.sprite, hp: 440, isBoss: true,
      trait: { id: 'abyss_law', name: '深渊法则', icon: '🌌',
        desc: '≤50% HP 二阶段玩家每打 1 张牌受 2 点深渊脉动；释放节点技能反炸其 15 真伤！' },
      intents: [{ kind: 'corrupt', attack: 16, corruption: 18 }, { kind: 'attack_defend', attack: 18, defend: 16 },
        { kind: 'multi_attack', value: 10, hits: 2 }],
      phase2Intents: [{ kind: 'boss_siren_song', attack: 18, corruption: 24, statusCardId: 'status_siren_echo' },
        { kind: 'boss_charge', defend: 24 }, { kind: 'boss_tidal_maw', value: 34, stunnedValue: 12 }],
    },
    boss_abyss_omega: {
      name: '原初奇点 · ABYSS-Ω', sprite: 'art/sprite/boss-siren.png',
      fallbackSprite: ENEMY_TEMPLATES.boss_siren.sprite, hp: 560, isBoss: true, isHidden: true,
      trait: { id: 'omega_vigil', name: '奇点形态', icon: '🕳️',
        desc: '终局裂隙真 BOSS！会根据所选结局觉醒专属终局形态与二阶段毁灭协议！' },
      intents: [{ kind: 'corrupt', attack: 20, corruption: 20 }, { kind: 'multi_attack', value: 11, hits: 3 },
        { kind: 'attack_defend', attack: 22, defend: 22 }],
      phase2Intents: [{ kind: 'boss_charge', defend: 30 }, { kind: 'boss_tidal_maw', value: 44, stunnedValue: 16 },
        { kind: 'boss_siren_song', attack: 22, corruption: 26, statusCardId: 'status_siren_echo' }],
    },
  };
  const ALL_ENEMY_TEMPLATES = Object.freeze({
    ...ENEMY_TEMPLATES, ...HIDDEN_ENEMY_TEMPLATES, ...ELITE_TEMPLATES, ...BOSS_TEMPLATES,
  });
  for (const template of Object.values(ALL_ENEMY_TEMPLATES)) {
    template.intents.forEach(Object.freeze);
    Object.freeze(template.intents);
    Object.freeze(template.trait);
    if (template.phase2Intents) {
      template.phase2Intents.forEach(Object.freeze);
      Object.freeze(template.phase2Intents);
    }
    Object.freeze(template);
  }
  Object.freeze(ENEMY_TEMPLATES);
  Object.freeze(HIDDEN_ENEMY_TEMPLATES);
  Object.freeze(ELITE_TEMPLATES);
  Object.freeze(BOSS_TEMPLATES);

  const RESONANCE_THRESHOLD = 50;
  const MAX_VIRTUE_USES = 2;
  const MAX_TURRETS = 12;
  const VIRTUE_NODES = Object.freeze([
    Object.freeze({
      id: 'pure_prism', name: '纯净棱镜', threshold: 0, icon: '💎',
      desc: '侵蚀归 0% 时充能：免费获得 10 点护盾并抽 1 张牌',
    }),
    Object.freeze({
      id: 'resonant_surge', name: '深渊放电', threshold: RESONANCE_THRESHOLD, icon: '⚡',
      desc: '跨过 50% 侵蚀线时充能：免费对全体造成 10 点伤害并回复 1 点电力',
    }),
    Object.freeze({
      id: 'critical_nova', name: '禁忌超载', threshold: 80, icon: '🟣',
      desc: '跨过 80% 临界线时充能：免费对全体造成 18 点伤害并抽 2 张牌，自身侵蚀 +10%',
    }),
  ]);
  const VIRTUE_EFFECTS = {
    pure_prism: { effects: [{ kind: 'shield', value: 10 }, { kind: 'draw', value: 1 }] },
    resonant_surge: {
      vfx: 'abyss', effects: [{ kind: 'damage_all', value: 10 }, { kind: 'gain_power', value: 1 }],
    },
    critical_nova: {
      vfx: 'abyss', effects: [{ kind: 'damage_all', value: 18 }, { kind: 'draw', value: 2 },
        { kind: 'add_corruption', value: 10 }],
    },
  };

  const DICE_CATALOG = {
    prism_die: { id: 'prism_die', name: '净海棱镜骰', color: '#54e8ff', faces: [
      { id: 'purify_15', label: '净化 -15%', icon: '✨', vfx: 'sonar', effects: [{ kind: 'purify', value: 15 }] },
      { id: 'shield_6', label: '护盾 +6', icon: '🛡️', vfx: 'shield', effects: [{ kind: 'shield', value: 6 }] },
      { id: 'purify_shield', label: '净化-10% · 盾+4', icon: '💠', vfx: 'shield', effects: [
        { kind: 'purify', value: 10 }, { kind: 'shield', value: 4 },
      ] },
      { id: 'draw_1', label: '抽 1 牌', icon: '🃏', vfx: 'sonar', effects: [{ kind: 'draw', value: 1 }] },
      { id: 'heal_4', label: '修复 +4 HP', icon: '💚', vfx: 'shield', effects: [{ kind: 'heal', value: 4 }] },
      { id: 'corrupt_10_power', label: '侵蚀+10% · 电力+1', icon: '⚡', vfx: 'abyss', effects: [
        { kind: 'add_corruption', value: 10 }, { kind: 'gain_power', value: 1 },
      ] },
    ] },
    abyss_die: { id: 'abyss_die', name: '深渊过载骰', color: '#c084fc', faces: [
      { id: 'corrupt_15_dmg_8', label: '全体8伤 · 侵蚀+15%', icon: '🟣', vfx: 'abyss', effects: [
        { kind: 'damage_all', value: 8 }, { kind: 'add_corruption', value: 15 },
      ] },
      { id: 'corrupt_20_power', label: '电力+1 · 侵蚀+20%', icon: '⚡', vfx: 'abyss', effects: [
        { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 20 },
      ] },
      { id: 'vuln_all_1', label: '全体易伤1 · 侵蚀+10%', icon: '🎯', vfx: 'sonar', effects: [
        { kind: 'apply_vulnerable', value: 1 }, { kind: 'add_corruption', value: 10 },
      ] },
      { id: 'dmg_10_corrupt_10', label: '全体6伤 · 侵蚀+10%', icon: '💥', vfx: 'pulse', effects: [
        { kind: 'damage_all', value: 6 }, { kind: 'add_corruption', value: 10 },
      ] },
      { id: 'purify_10_dmg_5', label: '净化-10% · 全体5伤', icon: '❄️', vfx: 'sonar', effects: [
        { kind: 'purify', value: 10 }, { kind: 'damage_all', value: 5 },
      ] },
      { id: 'corrupt_25_draw_2', label: '抽2牌 · 侵蚀+25%', icon: '👁️', vfx: 'abyss', effects: [
        { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 25 },
      ] },
    ] },
  };
  for (const die of Object.values(DICE_CATALOG)) {
    for (const face of die.faces) {
      face.effects.forEach(Object.freeze);
      Object.freeze(face.effects);
      Object.freeze(face);
    }
    Object.freeze(die.faces);
    Object.freeze(die);
  }
  Object.freeze(DICE_CATALOG);

  const BUILTIN_NOAH = Object.freeze({
    id: 'noah',
    maxHp: 80,
    maxPower: 3,
    rerollsPerTurn: 1,
    resonanceThreshold: RESONANCE_THRESHOLD,
    resonanceDamageMult: 1.35,
    passive: Object.freeze({ id: 'balanced_nav' }),
    diceIds: Object.freeze(['prism_die', 'abyss_die']),
    virtues: Object.freeze(VIRTUE_NODES.map(node => Object.freeze({
      ...node,
      vfx: VIRTUE_EFFECTS[node.id]?.vfx ?? 'shield',
      effects: Object.freeze(VIRTUE_EFFECTS[node.id]?.effects ?? []),
    }))),
  });

  let characterApi;
  function getCharacterApi() {
    if (characterApi !== undefined) return characterApi;
    if (globalThis.AbyssCardCharacters) characterApi = globalThis.AbyssCardCharacters;
    else if (typeof require === 'function') {
      try { characterApi = require('./card-characters.js'); } catch { characterApi = null; }
    } else characterApi = null;
    return characterApi;
  }

  function getCharacterDef(characterId) {
    const api = getCharacterApi();
    if (!api) return null;
    if (typeof api.getCharacterDef === 'function') return api.getCharacterDef(characterId);
    if (api.CHARACTERS && Object.hasOwn(api.CHARACTERS, characterId)) return api.CHARACTERS[characterId];
    return null;
  }

  function resolveCharacterDef(characterId) {
    return getCharacterDef(characterId) ?? getCharacterDef('noah') ?? BUILTIN_NOAH;
  }

  function getCharacterVirtues(characterId) {
    return resolveCharacterDef(characterId).virtues;
  }

  function getDieCatalogEntry(dieId) {
    const api = getCharacterApi();
    if (api?.getDieDef) {
      const die = api.getDieDef(dieId);
      if (die) return die;
    } else if (api?.CHARACTER_DICE && Object.hasOwn(api.CHARACTER_DICE, dieId)) {
      return api.CHARACTER_DICE[dieId];
    }
    return DICE_CATALOG[dieId] ?? null;
  }

  function hasNegativeBloodEffect(def) {
    if (def?.type === 'status' || def?.archetype === 'status') return true;
    const kinds = new Set((def?.effects ?? []).map(effect => effect.kind));
    return kinds.has('self_damage') || kinds.has('self_vulnerable') ||
      kinds.has('self_weak') || kinds.has('add_status_card');
  }

  const LEGACY_BOSS_IDS = ['boss_leviathan', 'boss_siren'];
  const ENEMY_IDS = Object.keys(ENEMY_TEMPLATES).filter(id => !LEGACY_BOSS_IDS.includes(id));
  const HIDDEN_ENEMY_IDS = Object.keys(HIDDEN_ENEMY_TEMPLATES);
  const ELITE_IDS_BY_ACT = [
    ['elite_furnace_crab', 'elite_volt_matriarch'],
    ['elite_bone_swarm', 'elite_void_eye'],
    ['elite_dreadnought', 'elite_twin_wraiths'],
    ['elite_abyss_weaver', 'elite_void_maw'],
    ['elite_abyss_weaver', 'elite_void_maw'],
    ['elite_abyss_arbiter', 'elite_singularity_hive'],
  ];
  const BOSS_IDS_BY_ACT = [undefined, 'boss_siren', 'boss_titan', 'boss_warden', 'boss_abyss_zero', 'boss_abyss_omega'];

  function randomIndex(length, rng) {
    const sample = rng();
    const index = Number.isFinite(sample) ? Math.floor(sample * length) : 0;
    return Math.max(0, Math.min(length - 1, index));
  }

  function createEncounter(act = 1, type = 'combat', rng = Math.random, forcedBossId, opts = {}) {
    const stage = Math.min(6, Math.max(1, Math.trunc(act) || 1));
    const actIndex = stage - 1;
    const isHiddenAct = stage === 6;
    let templateIds;
    let shield;
    if (type === 'boss') {
      const bossId = Object.hasOwn(BOSS_TEMPLATES, forcedBossId) ? forcedBossId : BOSS_IDS_BY_ACT[actIndex];
      templateIds = [bossId ?? LEGACY_BOSS_IDS[randomIndex(LEGACY_BOSS_IDS.length, rng)]];
      shield = [0, 0, 30, 36, 44, 50][actIndex];
    } else if (type === 'elite') {
      const pool = ELITE_IDS_BY_ACT[actIndex];
      const eliteId = pool[randomIndex(pool.length, rng)];
      templateIds = eliteId === 'elite_twin_wraiths' ? [eliteId, eliteId] : [eliteId];
      shield = [0, 0, 16, 22, 26, 30][actIndex];
    } else if (isHiddenAct) {
      templateIds = Array.from({ length: 2 }, () => HIDDEN_ENEMY_IDS[randomIndex(HIDDEN_ENEMY_IDS.length, rng)]);
      shield = 18;
    } else {
      const count = type === 'combat' ? [1, 2, 2, 3, 3, 2][actIndex] : 1;
      templateIds = Array.from({ length: count }, () => ENEMY_IDS[randomIndex(ENEMY_IDS.length, rng)]);
      shield = [0, 0, 6, 10, 12, 18][actIndex];
    }

    const hpScale = [1.0, 1.45, 2.05, 2.65, 3.25, 1.0][actIndex];
    const damageScale = [1.0, 1.25, 1.5, 1.75, 2.0, 1.0][actIndex];
    return templateIds.map((templateId, index) => {
      const { hp: baseHp, sprite, fallbackSprite, ...template } = ALL_ENEMY_TEMPLATES[templateId];
      const fixedStats = template.isElite || template.isBoss || template.isHidden;
      const hp = fixedStats ? baseHp : Math.round(baseHp * hpScale);
      const intents = template.intents.map(intent => {
        if (fixedStats || intent.kind === 'defend') return { ...intent };
        if ('attack' in intent) return { ...intent, attack: Math.round(intent.attack * damageScale) };
        return { ...intent, value: Math.round(intent.value * damageScale) };
      });
      let name = templateId === 'elite_twin_wraiths' ? `${template.name}·${index === 0 ? '左' : '右'}` : template.name;
      let trait = { ...template.trait };
      let phase2Intents = template.phase2Intents?.map(intent => ({ ...intent }));
      let enemyShield = shield;
      let endingRoute = null;
      if (templateId === 'boss_abyss_omega') {
        const routeKey = Object.hasOwn(OMEGA_ASPECTS, opts?.endingRoute) ? opts.endingRoute : 'silent_vigil';
        const aspect = OMEGA_ASPECTS[routeKey];
        endingRoute = routeKey;
        name = aspect.name;
        trait = { ...aspect.trait };
        phase2Intents = aspect.phase2Intents.map(intent => ({ ...intent }));
        enemyShield = aspect.bonusShield;
      }
      return {
        ...template, id: `${templateId}-${index + 1}`, templateId, name, sprite: fallbackSprite ?? sprite,
        trait, phase: 1, hasSplit: false, charged: false, endingRoute, hitsTakenThisTurn: 0,
        isBoss: type === 'boss', act: stage,
        phase2Intents,
        hp, maxHp: hp, shield: enemyShield, vulnerable: 0, weak: 0, burn: 0,
        intents, intentIndex: 0, intent: intents[0],
      };
    });
  }

  function normalizeDeck(deck) {
    const reservedUids = new Set(deck.map(card => card?.uid));
    const usedUids = new Set();
    let nextUid = 1;
    return deck.map(entry => {
      const card = typeof entry === 'string' ? { id: entry } : entry;
      let uid = card.uid;
      if (uid == null || usedUids.has(uid)) {
        do {
          uid = `card-${nextUid++}`;
        } while (reservedUids.has(uid));
      }
      usedUids.add(uid);
      return {
        uid,
        id: card.id,
        upgraded: card.upgraded === true,
        ...(card.welded ? { welded: card.welded } : {}),
      };
    });
  }

  function shuffle(cards, rng) {
    for (let index = cards.length - 1; index > 0; index--) {
      const other = randomIndex(index + 1, rng);
      [cards[index], cards[other]] = [cards[other], cards[index]];
    }
  }

  function drawCards(state, count, rng) {
    for (let index = 0; index < count; index++) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length === 0) break;
        state.drawPile = state.discardPile;
        state.discardPile = [];
        shuffle(state.drawPile, rng);
      }
      state.hand.push(state.drawPile.pop());
    }
  }

  function hasRelic(state, relicId) {
    return Array.isArray(state?.relicIds) && state.relicIds.includes(relicId);
  }

  function emitRelic(state, relicId, label, extra = null) {
    state.vfxEvents.push({ kind: 'relic_trigger', relicId, label, ...(extra || {}) });
  }

  function checkEmergencyBeacon(state) {
    if (!hasRelic(state, 'relic_emergency_beacon')) return;
    if (state.relicState?.beaconUsed) return;
    const { hp, maxHp } = state.player;
    if (hp > 0 && hp <= Math.floor(maxHp * 0.5)) {
      state.relicState.beaconUsed = true;
      state.player.shield += 18;
      emitRelic(state, 'relic_emergency_beacon', '🚨 紧急浮标 +18 护盾', { amount: 18 });
    }
  }

  function applyBattleStartRelics(state, rng) {
    if (hasRelic(state, 'relic_noah_compass')) {
      state.player.shield += 4;
      drawCards(state, 1, rng);
      emitRelic(state, 'relic_noah_compass', '🧭 深潜声呐罗盘 +1抽/+4盾');
    }
    if (hasRelic(state, 'relic_hephaestus_anvil')) {
      state.player.shield += 8;
      emitRelic(state, 'relic_hephaestus_anvil', '🔨 钛金锻造核心 +8 护盾');
    }
    if (hasRelic(state, 'relic_auris_astrolabe')) {
      state.player.rerolls += 1;
      emitRelic(state, 'relic_auris_astrolabe', '🕰️ 量子星盘怀表 重投+1');
    }
    if (hasRelic(state, 'relic_vela_prism_locket')) {
      state.player.shield += 6;
      state.player.corruption = Math.max(state.player.corruption, 40);
      emitRelic(state, 'relic_vela_prism_locket', '🌸 玫瑰声呐棱镜 +6盾 · 初始40%侵蚀');
    }
    if (hasRelic(state, 'relic_nyx_taiji_core')) {
      state.player.shield += 6;
      emitRelic(state, 'relic_nyx_taiji_core', '☯️ 太极奇点印 +6 护盾');
    }
    if (hasRelic(state, 'relic_titanium_plating')) {
      state.player.shield += 10;
      emitRelic(state, 'relic_titanium_plating', '🛡️ 钛合金外板 +10 护盾');
    }
    if (hasRelic(state, 'relic_capacitor_bank')) {
      state.player.power += 1;
      emitRelic(state, 'relic_capacitor_bank', '🔋 备用电容组 +1 电力');
    }
    if (hasRelic(state, 'relic_thermal_vent')) {
      for (const enemy of state.enemies) {
        if (enemy.hp > 0) enemy.burn += 3;
      }
      emitRelic(state, 'relic_thermal_vent', '🌋 热液喷口 全体+3灼烧');
    }
    if (hasRelic(state, 'relic_sonar_amplifier')) {
      for (const enemy of state.enemies) {
        if (enemy.hp > 0) enemy.vulnerable += 1;
      }
      emitRelic(state, 'relic_sonar_amplifier', '📡 声呐增幅器 全体+1易伤');
    }
  }

  function startPlayerTurn(state, rng) {
    const player = state.player;
    if (state.relicState) {
      state.relicState.firstDieUsedThisTurn = false;
      state.relicState.velaHighCostEchoUsed = false;
      state.relicState.velaWindowDrawUsed = false;
    }
    if (state.passiveId === 'bastion_turret' && player.shield > 0) {
      const retained = Math.floor(player.shield * 0.3);
      player.shield = retained;
      if (retained > 0) {
        state.vfxEvents.push({
          kind: 'passive_trigger', passiveId: 'bastion_turret', label: '🛡️ 堡垒护盾保留', amount: retained,
        });
      }
    } else {
      player.shield = 0;
    }
    player.power = player.maxPower;
    player.cardsPlayedThisTurn = 0;
    const prevCorruption = player.corruption;
    if (hasRelic(state, 'relic_purifier_filter') && player.corruption > 0) {
      player.corruption = Math.max(0, player.corruption - 5);
      emitRelic(state, 'relic_purifier_filter', '💧 净海滤芯 -5% 侵蚀');
    }
    if (hasRelic(state, 'relic_void_battery')) {
      addCorruption(state, 10);
      player.power += 1;
      emitRelic(state, 'relic_void_battery', '🟣 虚空蓄电池 +1电力/+10%侵蚀');
    }
    player.virtues = Object.fromEntries(state.virtueNodes.map(({ id, threshold }) => {
      const meetsThreshold = threshold === 0 ? player.corruption === 0 : player.corruption >= threshold;
      return [id, { ready: player.virtues?.[id]?.ready === true || meetsThreshold, usedThisTurn: 0 }];
    }));
    if (prevCorruption !== player.corruption) armVirtues(state, prevCorruption);
    player.rerolls = state.rerollsPerTurn;
    if (hasRelic(state, 'relic_loaded_prism')) {
      player.rerolls += 1;
      emitRelic(state, 'relic_loaded_prism', '🎲 灌铅棱镜骰 重投+1');
    }
    for (const enemy of state.enemies) {
      if (enemy.trait?.id === 'regen_swarm') enemy.hitByAoeThisTurn = false;
      enemy.hitsTakenThisTurn = 0;
    }
    state.turnCardCap = state.nextTurnCardCap ?? null;
    state.nextTurnCardCap = null;
    let drawCount = state.drawPerTurn;
    if (hasRelic(state, 'relic_abyss_heart') && player.corruption >= RESONANCE_THRESHOLD) {
      drawCount += 1;
      emitRelic(state, 'relic_abyss_heart', '🖤 深渊之心 额外抽1牌');
    }
    drawCards(state, drawCount, rng);
    // Keep dice rolls after any shuffle needed to draw the turn's hand.
    state.dice = state.diceIds.map((id, index) => {
      const faces = getDieCatalogEntry(id)?.faces ?? [];
      const faceIndex = randomIndex(faces.length, rng);
      return { instanceId: `die_t${state.turn}_${index}`, dieId: id, faceIndex, face: faces[faceIndex], used: false };
    });
  }

  function updatePhase(state) {
    if (state.player.hp <= 0) state.phase = 'defeat';
    else if (state.enemies.every(enemy => enemy.hp <= 0)) state.phase = 'victory';
  }

  function createBattleState({
    deck = [], enemies = [], characterId = 'noah', relicIds = [], maxHp, hp, maxPower, drawPerTurn = 5,
    modifiers = null, rng = Math.random,
  } = {}) {
    const charDef = resolveCharacterDef(characterId);
    const resolvedMaxHp = maxHp ?? charDef.maxHp;
    const modPowerDelta = Number(modifiers?.maxPowerDelta) || 0;
    const modDrawDelta = Number(modifiers?.drawPerTurnDelta) || 0;
    const modDiceDelta = Number(modifiers?.diceCountDelta) || 0;
    const modCardCap = Number.isInteger(modifiers?.maxCardsPerTurn) && modifiers.maxCardsPerTurn > 0
      ? modifiers.maxCardsPerTurn : null;
    const modShieldMult = Number.isFinite(modifiers?.shieldMultiplier) && modifiers.shieldMultiplier > 0
      ? modifiers.shieldMultiplier : 1;
    const modStartCorruption = Math.max(0, Number(modifiers?.startCorruptionBonus) || 0);

    const baseMaxPower = maxPower ?? charDef.maxPower;
    const resolvedMaxPower = modPowerDelta < 0
      ? Math.max(2, baseMaxPower + modPowerDelta)
      : baseMaxPower + modPowerDelta;
    const resolvedDrawPerTurn = modDrawDelta < 0
      ? Math.max(3, drawPerTurn + modDrawDelta)
      : drawPerTurn + modDrawDelta;
    const baseDiceIds = Array.isArray(charDef.diceIds) ? [...charDef.diceIds] : [];
    const diceCount = Math.max(1, baseDiceIds.length + modDiceDelta);
    const resolvedDiceIds = baseDiceIds.slice(0, diceCount);

    const drawPile = normalizeDeck(deck);
    shuffle(drawPile, rng);
    const state = {
      characterId: charDef.id,
      passiveId: charDef.passive?.id,
      relicIds: Array.isArray(relicIds) ? [...new Set(relicIds.filter(Boolean))] : [],
      relicState: { beaconUsed: false, seleneVialUsed: false, firstDieUsedThisTurn: false },
      resonanceThreshold: charDef.resonanceThreshold,
      resonanceDamageMult: charDef.resonanceDamageMult,
      rerollsPerTurn: charDef.rerollsPerTurn,
      virtueNodes: getCharacterVirtues(charDef.id),
      diceIds: resolvedDiceIds,
      maxCardsPerTurn: modCardCap,
      turnCardCap: null,
      nextTurnCardCap: null,
      shieldMultiplier: modShieldMult,
      diceUsedThisBattle: 0,
      player: {
        hp: Math.max(0, Math.min(hp ?? resolvedMaxHp, resolvedMaxHp)), maxHp: resolvedMaxHp,
        shield: 0, power: resolvedMaxPower, maxPower: resolvedMaxPower,
        corruption: Math.min(95, modStartCorruption), vulnerable: 0, weak: 0, cardsPlayedThisTurn: 0,
        turrets: 0, thorns: 0,
      },
      enemies: enemies.map((enemy, index) => {
        const intents = (enemy.intents ?? (enemy.intent ? [enemy.intent] : [])).map(intent => ({ ...intent }));
        const intentIndex = intents.length ? (enemy.intentIndex ?? 0) % intents.length : 0;
        return {
          id: `enemy-${index + 1}`, maxHp: enemy.hp, shield: 0, vulnerable: 0, weak: 0, burn: 0, hitsTakenThisTurn: 0,
          ...enemy, intents, intentIndex, intent: intents[intentIndex] ?? null,
        };
      }),
      phase: 'player', turn: 1, drawPerTurn: resolvedDrawPerTurn,
      drawPile, hand: [], discardPile: [], exhaustPile: [], vfxEvents: [],
    };
    startPlayerTurn(state, rng);
    applyBattleStartRelics(state, rng);
    updatePhase(state);
    return state;
  }

  function getEffectiveCardCap(state) {
    const perm = Number.isInteger(state?.maxCardsPerTurn) && state.maxCardsPerTurn > 0 ? state.maxCardsPerTurn : null;
    const temp = Number.isInteger(state?.turnCardCap) && state.turnCardCap > 0 ? state.turnCardCap : null;
    if (perm != null && temp != null) return Math.min(perm, temp);
    return perm ?? temp;
  }

  function gainPlayerShield(state, rawAmount) {
    const amount = Math.max(0, Math.round(rawAmount * (state.shieldMultiplier ?? 1)));
    state.player.shield += amount;
    return amount;
  }

  function copyForAction(state) {
    const virtues = Object.fromEntries(state.virtueNodes.map(({ id }) => [
      id, { ready: false, usedThisTurn: 0, ...state.player.virtues?.[id] },
    ]));
    return {
      ...state,
      relicIds: Array.isArray(state.relicIds) ? [...state.relicIds] : [],
      relicState: { beaconUsed: false, seleneVialUsed: false, firstDieUsedThisTurn: false, ...(state.relicState || {}) },
      player: { ...state.player, virtues },
      enemies: state.enemies.map(enemy => ({ ...enemy })),
      hand: [...state.hand],
      drawPile: [...state.drawPile],
      discardPile: [...state.discardPile],
      exhaustPile: [...state.exhaustPile],
      vfxEvents: [],
    };
  }

  function resolveCard(card, catalog = globalThis.AbyssCards) {
    if (typeof catalog === 'function') return catalog(card.id, card.upgraded);
    if (typeof catalog?.getCardDef === 'function') return catalog.getCardDef(card.id, card.upgraded);
    const cards = catalog?.CARDS ?? catalog;
    if (!cards || !Object.hasOwn(cards, card.id)) return null;
    const def = cards[card.id];
    return card.upgraded && def?.upgraded ? { ...def, ...def.upgraded } : def;
  }

  function getEffectiveCardCost(state, def) {
    if (state?.player?.corruption >= RESONANCE_THRESHOLD && Number.isFinite(def?.resonantCost)) {
      return Math.max(0, Math.floor(def.resonantCost));
    }
    return Math.max(0, Math.floor(def?.cost || 0));
  }

  function validatePlay(state, handIndex, targetEnemyId, catalog) {
    if (state.phase !== 'player') return { reason: 'battle-ended' };
    const cardCap = getEffectiveCardCap(state);
    if (cardCap != null && (state.player.cardsPlayedThisTurn || 0) >= cardCap) {
      return { reason: 'card-limit-reached' };
    }
    const card = Number.isInteger(handIndex) ? state.hand[handIndex] : null;
    if (!card) return { reason: 'invalid-card' };
    const def = resolveCard(card, catalog);
    if (!def) return { reason: 'unknown-card' };
    const cost = getEffectiveCardCost(state, def);
    if (state.player.power < cost) return { reason: 'insufficient-power' };
    if (def.target === 'enemy') {
      const targetIndex = state.enemies.findIndex(enemy => enemy.id === targetEnemyId && enemy.hp > 0);
      if (targetIndex === -1) return { reason: 'invalid-target' };
      return { def, cost, targetIndex };
    }
    return { def, cost };
  }

  function canPlayCard(state, handIndex, targetEnemyId, getCardDef) {
    return !validatePlay(state, handIndex, targetEnemyId, getCardDef).reason;
  }

  function takeDamage(target, amount) {
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  }

  function splitEnemy(state, enemy) {
    const id = `${enemy.id}_split`;
    enemy.hasSplit = true;
    state.enemies.push({
      ...enemy, id, name: `${enemy.name}·幼体`, maxHp: enemy.hp,
      shield: 0, vulnerable: 0, weak: 0, burn: 0,
    });
    state.vfxEvents.push({ kind: 'enemy_split', enemyId: enemy.id, childId: id });
  }

  function startBossPhase2(state, enemy) {
    enemy.phase = 2;
    enemy.vulnerable = 0;
    enemy.weak = 0;
    if (enemy.templateId === 'boss_leviathan') enemy.shield += 16;
    if (enemy.templateId === 'boss_siren') enemy.shield += 12;
    if (enemy.templateId === 'boss_warden') enemy.shield += 24;
    if (enemy.templateId === 'boss_abyss_omega') enemy.shield += 30;
    enemy.intents = enemy.phase2Intents;
    enemy.intentIndex = 0;
    enemy.intent = enemy.intents[0];
    state.vfxEvents.push({ kind: 'boss_phase2', enemyId: enemy.id, templateId: enemy.templateId, name: enemy.name });
  }

  function hitEnemy(state, enemy, amount, vfx, { fromCard, aoe, trueDamage } = {}) {
    const hadShield = enemy.shield > 0;
    const trait = enemy.trait?.id;
    const phaseThreshold = Math.max(1, Math.floor(enemy.maxHp / 2));
    const canEnterPhase2 = enemy.hp > 0 && enemy.isBoss && enemy.phase === 1 && enemy.phase2Intents?.length > 0;
    if (trueDamage) {
      enemy.hp = Math.max(0, enemy.hp - amount);
    } else {
      if (trait === 'phase_shift' && state.turn % 2 === 1) amount = Math.round(amount * 0.6);
      if (trait === 'phase_barrier' && state.player.corruption < RESONANCE_THRESHOLD) amount = Math.round(amount * 0.65);
      if (trait === 'omega_vigil') amount = Math.round(amount * 0.75);
      if (trait === 'void_mirror' && state.player.corruption >= RESONANCE_THRESHOLD) amount = Math.round(amount * 1.4);
      if (trait === 'titan_meltdown' && enemy.phase >= 2) amount = Math.round(amount * 1.25);
      takeDamage(enemy, amount);
    }
    if (amount > 0) enemy.hitsTakenThisTurn = (enemy.hitsTakenThisTurn || 0) + 1;
    if (trait === 'regen_swarm' && aoe && amount > 0) enemy.hitByAoeThisTurn = true;
    const shieldBroken = hadShield && enemy.shield === 0;
    const furnaceBurst = shieldBroken && trait === 'furnace_shell' && enemy.hp > 0;
    if (furnaceBurst) {
      enemy.hp = Math.max(0, enemy.hp - 14);
      enemy.stunned = true;
    }
    const entersPhase2 = canEnterPhase2 && enemy.hp <= phaseThreshold;
    if (entersPhase2) enemy.hp = phaseThreshold;
    state.vfxEvents.push({
      kind: 'hit', vfx, targetId: enemy.id, amount, shieldBroken, killed: enemy.hp === 0,
    });
    if (furnaceBurst) {
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '💥 外壳爆裂 -14 & 眩晕!' });
    }
    const thorns = (trait === 'thorns' || trait === 'reactor_bastion') && hadShield ? 3
      : trait === 'omega_ark' && hadShield ? 4
      : trait === 'echo_counter' && fromCard ? 3
      : trait === 'volt_film' && fromCard && enemy.filmStacks > 0 ? 2 : 0;
    if (trait === 'echo_counter' && fromCard && amount > 0 && enemy.hp > 0) {
      enemy.shield += 4;
    }
    if (thorns > 0 && amount > 0) {
      takeDamage(state.player, thorns);
      state.vfxEvents.push({ kind: 'thorns', enemyId: enemy.id, amount: thorns });
    }
    if (entersPhase2) startBossPhase2(state, enemy);
    if (enemy.hp <= 0 || enemy.hp > Math.floor(enemy.maxHp / 2)) return;
    if (trait === 'mitosis' && !enemy.hasSplit && state.enemies.filter(other => other.hp > 0).length < 4) {
      splitEnemy(state, enemy);
    }
  }

  function attackEnemy(state, enemy, base, vfx, { fromCard, aoe,
    resonant = state.player.corruption >= (state.resonanceThreshold ?? RESONANCE_THRESHOLD) && state.player.corruption < 100 } = {}) {
    if (!enemy || enemy.hp <= 0) return;
    let adjustedBase = base;
    if (fromCard && hasRelic(state, 'relic_abyssal_lens')) {
      adjustedBase += 2;
    }
    const corruptionMult = resonant ? (state.resonanceDamageMult ?? 1.35) : 1;
    const vulnerableMult = enemy.vulnerable > 0 ? 1.5 : 1;
    const weakMult = state.player.weak > 0 ? 0.75 : 1;
    hitEnemy(state, enemy, Math.round(adjustedBase * corruptionMult * vulnerableMult * weakMult), vfx, { fromCard, aoe });
  }

  function fireTurrets(state, damage, rng, { target, auto } = {}) {
    let shots = 0;
    for (; shots < state.player.turrets; shots++) {
      let enemy = target;
      if (!(enemy?.hp > 0)) {
        const living = state.enemies.filter(enemy => enemy.hp > 0);
        if (living.length === 0) break;
        enemy = living[randomIndex(living.length, rng)];
      }
      hitEnemy(state, enemy, damage, 'laser');
    }
    if (shots > 0) {
      const event = { kind: 'turret_fire', shots, damage };
      if (auto) event.auto = true;
      state.vfxEvents.push(event);
    }
  }

  function addCorruption(state, amount, rng = Math.random) {
    const player = state.player;
    player.corruption += amount;
    if (player.corruption >= 100) {
      const hasValve = hasRelic(state, 'relic_pressure_valve');
      const isTaiji = state.passiveId === 'taiji_overload';
      const damage = isTaiji ? (hasValve ? 3 : 5) : (hasValve ? 6 : 12);
      player.hp = Math.max(0, player.hp - damage);
      player.corruption = 30;
      state.vfxEvents.push({ kind: 'backlash', amount: damage });
      if (isTaiji) {
        player.shield += 10;
        for (const enemy of [...state.enemies]) {
          if (enemy.hp > 0) hitEnemy(state, enemy, 12, 'gravity');
        }
        for (const node of state.virtueNodes || []) {
          if (player.virtues?.[node.id]) {
            player.virtues[node.id].ready = true;
            player.virtues[node.id].usedThisTurn = 0;
            state.vfxEvents.push({ kind: 'virtue_armed', virtueId: node.id });
          }
        }
        state.vfxEvents.push({
          kind: 'passive_trigger', passiveId: 'taiji_overload',
          label: '☯️ 阴阳反噬炉 · +10盾/全体12伤/全节点重置!',
        });
        if (hasRelic(state, 'relic_nyx_taiji_core')) {
          player.shield += 6;
          drawCards(state, 1, rng);
          emitRelic(state, 'relic_nyx_taiji_core', '☯️ 太极奇点印 +6盾/+1抽');
        }
      }
      if (hasValve) {
        for (const enemy of [...state.enemies]) {
          if (enemy.hp > 0) hitEnemy(state, enemy, 12, 'emp');
        }
        emitRelic(state, 'relic_pressure_valve', '⚙️ 泄压安全阀 反噬减半 & 全体12伤');
      }
      checkEmergencyBeacon(state);
    }
  }

  function armVirtues(state, previousCorruption) {
    const { corruption, virtues } = state.player;
    if (previousCorruption === corruption) return;
    for (const { id, threshold } of state.virtueNodes) {
      const crossed = threshold === 0 ? previousCorruption > 0 && corruption === 0
        : previousCorruption < threshold && corruption >= threshold;
      if (crossed && virtues[id].usedThisTurn < MAX_VIRTUE_USES) {
        virtues[id].ready = true;
        state.vfxEvents.push({ kind: 'virtue_armed', virtueId: id });
      }
    }
  }

  function addStatusCards(state, cardId, pile = 'discard', count = 1, resolvingUid) {
    const usedUids = new Set([
      ...state.hand, ...state.drawPile, ...state.discardPile, ...state.exhaustPile,
    ].map(card => card.uid));
    usedUids.add(resolvingUid);
    const cards = pile === 'hand' ? state.hand : state.discardPile;
    let nextUid = 1;
    for (let index = 0; index < count; index++) {
      let uid;
      do {
        uid = `status-${nextUid++}`;
      } while (usedUids.has(uid));
      cards.push({ uid, id: cardId, upgraded: false });
    }
    state.vfxEvents.push({ kind: 'status_added', cardId, count });
  }

  function isStatusCard(card) {
    return typeof card.id === 'string' && card.id.startsWith('status_');
  }

  function applyEffect(state, effect, def, target, rng, { fromCard, resolvingUid }) {
    const player = state.player;
    if (effect.minCorruption !== undefined && player.corruption < effect.minCorruption) return;
    if (effect.maxCorruption !== undefined && player.corruption >= effect.maxCorruption) return;
    const { value } = effect;
    const previousCorruption = player.corruption;
    switch (effect.kind) {
      case 'damage':
        attackEnemy(state, target, value, def.vfx, { fromCard });
        break;
      case 'damage_all':
        for (const enemy of [...state.enemies]) attackEnemy(state, enemy, value, def.vfx, { fromCard, aoe: true });
        break;
      case 'consume_corruption_damage_all': {
        player.corruption = 0;
        const damage = Math.floor(previousCorruption / 10) * effect.perTen;
        if (damage > 0) {
          for (const enemy of [...state.enemies]) {
            attackEnemy(state, enemy, damage, def.vfx, {
              fromCard, aoe: true, resonant: previousCorruption >= RESONANCE_THRESHOLD,
            });
          }
        }
        break;
      }
      case 'damage_if_resonant':
        attackEnemy(state, target, player.corruption >= RESONANCE_THRESHOLD ? effect.resonant : effect.base,
          def.vfx, { fromCard });
        break;
      case 'multi_damage':
        for (let hit = 0; hit < effect.hits && target?.hp > 0; hit++) {
          attackEnemy(state, target, value, def.vfx, { fromCard });
        }
        break;
      case 'combo_damage':
        attackEnemy(state, target, effect.base + effect.perCard * player.cardsPlayedThisTurn, def.vfx, { fromCard });
        break;
      case 'damage_per_card_played': {
        const damage = (effect.base || 0) + (effect.perCard || 3) * (player.cardsPlayedThisTurn || 0);
        if (def.target === 'enemy') {
          attackEnemy(state, target, damage, def.vfx, { fromCard });
        } else if (def.target === 'all') {
          for (const enemy of [...state.enemies]) attackEnemy(state, enemy, damage, def.vfx, { fromCard, aoe: true });
        }
        break;
      }
      case 'damage_per_dice_used': {
        const usedCount = (state.dice ?? []).filter(die => die.used).length;
        const damage = (effect.base || 0) + (effect.perDie || 6) * usedCount;
        if (def.target === 'enemy') {
          attackEnemy(state, target, damage, def.vfx, { fromCard });
        } else if (def.target === 'all') {
          for (const enemy of [...state.enemies]) attackEnemy(state, enemy, damage, def.vfx, { fromCard, aoe: true });
        }
        break;
      }
      case 'execute_below_hp': {
        attackEnemy(state, target, value, def.vfx, { fromCard });
        if (target?.hp > 0) {
          const cutoff = effect.percent ? Math.floor(target.maxHp * effect.percent / 100) : (effect.threshold || 20);
          if (target.hp <= cutoff) hitEnemy(state, target, target.hp, 'abyss', { trueDamage: true });
        }
        break;
      }
      case 'shield_slam':
        attackEnemy(state, target, Math.round(player.shield * effect.mult), def.vfx, { fromCard });
        break;
      case 'shield':
        gainPlayerShield(state, value);
        break;
      case 'gain_turrets':
        player.turrets = Math.min(MAX_TURRETS, (player.turrets || 0) + value);
        state.vfxEvents.push({ kind: 'turret_deploy', amount: value, total: player.turrets });
        break;
      case 'turret_salvo':
        fireTurrets(state, value || 4, rng, { target: def.target === 'enemy' ? target : undefined });
        break;
      case 'shield_per_turret':
        gainPlayerShield(state, value * (player.turrets || 0));
        break;
      case 'gain_thorns':
        player.thorns = (player.thorns || 0) + value;
        state.vfxEvents.push({ kind: 'thorns_gain', amount: value, total: player.thorns });
        break;
      case 'double_shield':
        player.shield *= 2;
        if (effect.cap !== undefined) player.shield = Math.min(player.shield, effect.cap);
        break;
      case 'shield_per_card_played':
        gainPlayerShield(state, (effect.base || 0) + (effect.perCard || 2) * (player.cardsPlayedThisTurn || 0));
        break;
      case 'shield_if_pure':
        gainPlayerShield(state, player.corruption < RESONANCE_THRESHOLD ? effect.pure : effect.base);
        break;
      case 'purify_to_shield': {
        const actual = Math.min(player.corruption, effect.purify);
        player.corruption -= actual;
        gainPlayerShield(state, Math.floor(actual / 10) * effect.shieldPerTen);
        break;
      }
      case 'draw':
        drawCards(state, value, rng);
        break;
      case 'gain_power':
        player.power += value;
        break;
      case 'gain_rerolls':
        player.rerolls = (player.rerolls || 0) + value;
        break;
      case 'refresh_dice': {
        const dice = state.dice ?? [];
        const limit = effect.count ?? dice.length;
        let refreshedCount = 0;
        state.dice = dice.map(die => {
          if (die.used !== true || refreshedCount >= limit) return die;
          refreshedCount++;
          const faces = getDieCatalogEntry(die.dieId)?.faces;
          if (!faces?.length) return { ...die, used: false };
          const faceIndex = randomIndex(faces.length, rng);
          return { ...die, used: false, faceIndex, face: faces[faceIndex] };
        });
        if (refreshedCount > 0) state.vfxEvents.push({ kind: 'dice_refresh', count: refreshedCount });
        break;
      }
      case 'trigger_all_dice': {
        state.dice = (state.dice ?? []).map(die => ({ ...die }));
        const unusedDice = state.dice.filter(die => !die.used);
        for (const die of unusedDice) {
          if (!effect.keepUnused) die.used = true;
          state.diceUsedThisBattle = (state.diceUsedThisBattle || 0) + 1;
          applyEffects(state, { ...die.face, target: 'all' }, undefined, rng);
        }
        if (unusedDice.length > 0) state.vfxEvents.push({ kind: 'dice_burst', count: unusedDice.length });
        // Each face effect has already checked for virtue crossings.
        return;
      }
      case 'heal':
        player.hp = Math.min(player.maxHp, player.hp + value);
        break;
      case 'blood_leech': {
        if (def.target === 'enemy') {
          attackEnemy(state, target, value, def.vfx, { fromCard });
        } else if (def.target === 'all') {
          for (const enemy of [...state.enemies]) attackEnemy(state, enemy, value, def.vfx, { fromCard, aoe: true });
        }
        const heal = effect.heal ?? Math.max(1, Math.floor(value / 2));
        player.hp = Math.min(player.maxHp, player.hp + heal);
        break;
      }
      case 'self_damage':
        player.hp = Math.max(0, player.hp - value);
        state.vfxEvents.push({ kind: 'self_damage', amount: value });
        if (hasRelic(state, 'relic_selene_vial') && !state.relicState?.seleneVialUsed) {
          state.relicState.seleneVialUsed = true;
          for (const enemy of state.enemies) {
            if (enemy.hp > 0) enemy.burn += 3;
          }
          emitRelic(state, 'relic_selene_vial', '🧪 活体萃取安瓿 全体+3灼烧');
        }
        checkEmergencyBeacon(state);
        break;
      case 'self_vulnerable':
        player.vulnerable = (player.vulnerable ?? 0) + value;
        break;
      case 'self_weak':
        player.weak = (player.weak ?? 0) + value;
        break;
      case 'lose_shield':
        player.shield = 0;
        break;
      case 'add_status_card':
        addStatusCards(state, effect.cardId, effect.pile, effect.count || 1, resolvingUid);
        break;
      case 'devour_status_cards': {
        const piles = ['hand', 'discardPile'];
        if (effect.includeDrawPile) piles.push('drawPile');
        const previousExhaustCount = state.exhaustPile.length;
        for (const pile of piles) {
          state[pile] = state[pile].filter(card => {
            if (!isStatusCard(card)) return true;
            state.exhaustPile.push(card);
            return false;
          });
        }
        const count = state.exhaustPile.length - previousExhaustCount;
        if (count === 0) break;
        if (effect.shieldPer > 0) player.shield += count * effect.shieldPer;
        if (effect.healPer > 0) player.hp = Math.min(player.maxHp, player.hp + count * effect.healPer);
        if (effect.damageAllPer > 0) {
          for (const enemy of [...state.enemies]) {
            if (enemy.hp > 0) hitEnemy(state, enemy, count * effect.damageAllPer, 'acid', { aoe: true });
          }
        }
        if (effect.drawPer > 0) drawCards(state, count * effect.drawPer, rng);
        state.vfxEvents.push({ kind: 'status_devour', count });
        break;
      }
      case 'apply_vulnerable':
      case 'apply_weak':
      case 'apply_burn': {
        const status = effect.kind.slice('apply_'.length);
        const targets = def.target === 'all' ? state.enemies : target ? [target] : [];
        for (const enemy of targets) {
          if (enemy.hp > 0) enemy[status] += value;
        }
        break;
      }
      case 'detonate_burn':
      case 'double_burn': {
        const targets = def.target === 'all' ? [...state.enemies] : [target];
        for (const enemy of targets) {
          if (!(enemy?.hp > 0 && enemy.burn > 0)) continue;
          if (effect.kind === 'double_burn') {
            enemy.burn *= 2;
          } else {
            const damage = Math.round(enemy.burn * (effect.mult || 2));
            hitEnemy(state, enemy, damage, 'acid', { aoe: def.target === 'all' });
            if (!effect.keepBurn) enemy.burn = 0;
            state.vfxEvents.push({ kind: 'burn_detonate', enemyId: enemy.id, amount: damage });
          }
        }
        break;
      }
      case 'add_corruption':
        addCorruption(state, value);
        break;
      case 'set_corruption':
        player.corruption = Math.max(0, Math.min(95, Math.round(value)));
        break;
      case 'purify':
        player.corruption = Math.max(0, player.corruption - value);
        break;
      case 'shield_burst_all': {
        const burstDamage = Math.max(effect.minDamage || 14, player.shield);
        for (const enemy of [...state.enemies]) {
          attackEnemy(state, enemy, burstDamage, def.vfx, { fromCard, aoe: true });
        }
        if (effect.clearShield) player.shield = 0;
        break;
      }
      case 'phase_invert':
        player.corruption = Math.max(0, Math.min(95, 100 - player.corruption));
        state.vfxEvents.push({ kind: 'phase_invert', from: previousCorruption, to: player.corruption });
        break;
    }
    armVirtues(state, previousCorruption);
  }

  function applyEffects(state, def, target, rng, context = {}) {
    for (const effect of def.effects) applyEffect(state, effect, def, target, rng, context);
  }

  function rejectAction(state) {
    const vfxEvents = [];
    return { ok: false, state: { ...state, vfxEvents }, vfxEvents };
  }

  function breakVoltFilms(state) {
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || enemy.trait?.id !== 'volt_film' || !(enemy.filmStacks > 0)) continue;
      enemy.filmStacks--;
      enemy.vulnerable += 2;
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '⚡ 护膜震碎 · 易伤+2!' });
    }
  }

  function applyCardPlayEnemyReactions(state, def, rng, prePhaseById) {
    if (!def || def.type === 'status') return;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const traitId = enemy.trait?.id;
      const wasPhase2 = prePhaseById ? prePhaseById.get(enemy.id) === 2 : enemy.phase === 2;
      if (traitId === 'shield_devour' && def.type === 'skill') {
        enemy.bonusAttack = (enemy.bonusAttack ?? 0) + 3;
        state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🦷 嗜血狂怒 · 攻击+3!' });
      }
      if (traitId === 'abyss_web' && state.player.cardsPlayedThisTurn > 0 && state.player.cardsPlayedThisTurn % 3 === 0) {
        const before = state.player.corruption;
        addCorruption(state, 6, rng);
        armVirtues(state, before);
        enemy.shield += 6;
        state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🕸️ 织网反噬 · 侵蚀+6%/+6盾!' });
      }
      if (traitId === 'siren_chorus' && wasPhase2 && (def.type === 'skill' || def.type === 'power')) {
        const before = state.player.corruption;
        addCorruption(state, 5, rng);
        armVirtues(state, before);
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + 4);
        state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🧜‍♀️ 塞壬回响 · +5%侵蚀/+4HP!' });
      }
      if (traitId === 'reactor_bastion' && wasPhase2 && def.type === 'attack') {
        enemy.shield += 4;
        state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🏛️ 铁律壁垒 · +4 护盾!' });
      }
      if (traitId === 'abyss_law' && wasPhase2) {
        takeDamage(state.player, 2);
        state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🌌 深渊脉动 -2!' });
      }
    }
  }

  function playCard(state, handIndex, targetEnemyId, getCardDef, rng = Math.random) {
    const { def, cost, targetIndex, reason } = validatePlay(state, handIndex, targetEnemyId, getCardDef);
    if (reason) {
      const vfxEvents = [];
      return { ok: false, reason, state: { ...state, vfxEvents }, vfxEvents };
    }

    const next = copyForAction(state);
    const [card] = next.hand.splice(handIndex, 1);
    const target = next.enemies[targetIndex];
    const preCorruption = next.player.corruption;
    const prePhaseById = new Map(next.enemies.map(e => [e.id, e.phase]));
    next.player.power -= cost;
    next.player.cardsPlayedThisTurn++;
    applyEffects(next, def, target, rng, { fromCard: true, resolvingUid: card.uid });
    if (next.passiveId === 'sonar_echo' && def.type === 'attack') {
      const inGoldenWindow = preCorruption >= 40 && preCorruption <= 75;
      const echoTarget = (target && target.hp > 0) ? target : next.enemies.find(e => e.hp > 0);
      if (inGoldenWindow && echoTarget) {
        hitEnemy(next, echoTarget, 4, 'sonar');
        next.vfxEvents.push({ kind: 'passive_trigger', passiveId: 'sonar_echo', enemyId: echoTarget.id, label: '🌸 声呐回响 +4' });
        if (hasRelic(next, 'relic_vela_prism_locket') && next.relicState && !next.relicState.velaWindowDrawUsed) {
          next.relicState.velaWindowDrawUsed = true;
          drawCards(next, 1, rng);
          emitRelic(next, 'relic_vela_prism_locket', '🌸 玫瑰声呐棱镜 +1抽');
        }
      }
      if (cost >= 2 && echoTarget && echoTarget.hp > 0 && next.relicState && !next.relicState.velaHighCostEchoUsed) {
        next.relicState.velaHighCostEchoUsed = true;
        hitEnemy(next, echoTarget, 6, 'torpedo', { trueDamage: true });
        next.vfxEvents.push({ kind: 'passive_trigger', passiveId: 'sonar_echo', enemyId: echoTarget.id, label: '📡 二重回响弹幕 +6!' });
      }
    }
    if (next.passiveId === 'blood_tide' && hasNegativeBloodEffect(def)) {
      for (const enemy of next.enemies) {
        if (enemy.hp > 0) enemy.burn += 3;
      }
      next.vfxEvents.push({ kind: 'passive_trigger', passiveId: 'blood_tide', label: '☣️ 毒蚀转化 · 全体+3灼烧' });
    }
    if (hasRelic(next, 'relic_overclock_coil') && next.player.cardsPlayedThisTurn === 3) {
      drawCards(next, 1, rng);
      emitRelic(next, 'relic_overclock_coil', '⚡ 超频线圈 额外抽1牌');
    }
    applyCardPlayEnemyReactions(next, def, rng, prePhaseById);
    (def.exhaust ? next.exhaustPile : next.discardPile).push(card);
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
  }

  function activateVirtue(state, virtueId, rng = Math.random) {
    if (state.phase !== 'player') return rejectAction(state);
    const virtueNode = state.virtueNodes?.find(node => node.id === virtueId);
    if (!virtueNode) return rejectAction(state);
    const virtue = state.player.virtues?.[virtueId];
    if (!virtue?.ready || virtue.usedThisTurn >= MAX_VIRTUE_USES) return rejectAction(state);

    const next = copyForAction(state);
    next.player.virtues[virtueId].ready = false;
    next.player.virtues[virtueId].usedThisTurn++;
    applyEffects(next, { ...virtueNode, target: 'all' }, undefined, rng);
    breakVoltFilms(next);
    for (const enemy of next.enemies) {
      if (enemy.hp > 0 && enemy.trait?.id === 'abyss_law') hitEnemy(next, enemy, 15, 'sonar', { trueDamage: true });
    }
    if (hasRelic(next, 'relic_echo_chamber')) {
      next.player.shield += 6;
      drawCards(next, 1, rng);
      emitRelic(next, 'relic_echo_chamber', '🔔 回声共振腔 +6盾/+1抽');
    }
    next.vfxEvents.push({ kind: 'virtue_triggered', virtueId });
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
  }

  function findUnusedDie(state, instanceId) {
    return state.dice?.findIndex(die => die.instanceId === instanceId && !die.used) ?? -1;
  }

  function playDie(state, dieInstanceId, rng = Math.random) {
    if (state.phase !== 'player') return rejectAction(state);
    const dieIndex = findUnusedDie(state, dieInstanceId);
    if (dieIndex === -1) return rejectAction(state);

    const next = copyForAction(state);
    const die = state.dice[dieIndex];
    next.dice = [...state.dice];
    next.dice[dieIndex] = { ...die, used: true };
    next.diceUsedThisBattle = (next.diceUsedThisBattle || 0) + 1;
    applyEffects(next, { ...die.face, target: 'all' }, undefined, rng);
    if (hasRelic(next, 'relic_auris_astrolabe') && !next.relicState?.firstDieUsedThisTurn) {
      next.relicState.firstDieUsedThisTurn = true;
      next.player.shield += 4;
      emitRelic(next, 'relic_auris_astrolabe', '🕰️ 量子星盘怀表 +4 护盾');
    }
    breakVoltFilms(next);
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
  }

  function rerollDie(state, dieInstanceId, rng = Math.random) {
    if (state.phase !== 'player' || !(state.player.rerolls > 0)) return { ok: false, state };
    const dieIndex = findUnusedDie(state, dieInstanceId);
    if (dieIndex === -1) return { ok: false, state };

    const die = state.dice[dieIndex];
    const faces = getDieCatalogEntry(die.dieId)?.faces ?? [];
    const roll = randomIndex(faces.length - 1, rng);
    const faceIndex = roll < die.faceIndex ? roll : roll + 1;
    const dice = [...state.dice];
    dice[dieIndex] = { ...die, faceIndex, face: faces[faceIndex] };
    return { ok: true, state: { ...state, player: { ...state.player, rerolls: state.player.rerolls - 1 }, dice } };
  }

  function actEnemy(state, enemy, burn) {
    if (enemy.stunned) {
      enemy.stunned = false;
      state.vfxEvents.push({ kind: 'enemy_action', enemyId: enemy.id, intentKind: 'stunned', amount: 0 });
      return;
    }
    const trait = enemy.trait?.id;
    if (trait === 'regen_swarm' && !enemy.hitByAoeThisTurn) {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + 10);
      enemy.bonusAttack = (enemy.bonusAttack ?? 0) + 3;
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🦴 再生 +10 HP & 攻击+3!' });
    }
    if (trait === 'singularity_regen' && (enemy.hitsTakenThisTurn || 0) < 2) {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + 14);
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🧬 奇点再生 +14 HP!' });
    }
    if (trait === 'phase_barrier' && state.player.corruption >= RESONANCE_THRESHOLD) {
      enemy.shield += 12;
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '👁️ 双相护幕 +12 护盾!' });
    }
    const intent = enemy.intent;
    if (!intent) return;
    const weakMult = enemy.weak > 0 ? 0.75 : 1;
    const vulnerableMult = state.player.vulnerable > 0 ? 1.5 : 1;
    const damage = value => Math.round((value + (enemy.bonusAttack ?? 0)) * weakMult * vulnerableMult);
    let attackAmount;
    let intentKind = intent.kind;
    switch (intent.kind) {
      case 'attack':
      case 'heavy_attack':
        attackAmount = damage(intent.value);
        break;
      case 'multi_attack':
        attackAmount = damage(intent.value) * intent.hits;
        break;
      case 'defend':
        enemy.shield += intent.value;
        break;
      case 'attack_defend':
        attackAmount = damage(intent.attack);
        enemy.shield += intent.defend;
        break;
      case 'corrupt':
      case 'boss_siren_song':
      case 'titan_overheat_barrage':
        attackAmount = damage(intent.attack);
        break;
      case 'charge':
        break;
      case 'boss_charge':
        enemy.shield += intent.defend;
        break;
      case 'doomsday_beam': {
        // Burn ticks before the action, so use the stacks present at the start of the enemy turn.
        const raw = Math.max(8, intent.value - (enemy.vulnerable + enemy.weak + burn) * 4);
        attackAmount = damage(raw);
        intentKind = 'heavy_attack';
        break;
      }
      case 'boss_tidal_maw':
        if (enemy.shield > 0) {
          attackAmount = damage(intent.value);
        } else {
          attackAmount = damage(intent.stunnedValue);
          intentKind = 'boss_interrupted';
          state.vfxEvents.push({ kind: 'boss_interrupted', enemyId: enemy.id });
        }
        break;
      default:
        return;
    }

    if (trait === 'shield_devour' && attackAmount > 0 && state.player.shield > 0) {
      state.player.shield = Math.floor(state.player.shield / 2);
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🦷 吞噬护盾!' });
    }
    if (trait === 'shield_siphon' && attackAmount > 0 && state.player.shield > 0) {
      const stolen = Math.floor(state.player.shield / 2);
      state.player.shield -= stolen;
      attackAmount += stolen;
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: `⚖️ 护盾虹吸 +${stolen} 伤害!` });
    }
    if (state.passiveId === 'bastion_turret' && attackAmount > 0 && state.player.shield > 0) {
      hitEnemy(state, enemy, 4, 'laser');
      state.vfxEvents.push({
        kind: 'passive_trigger', passiveId: 'bastion_turret', enemyId: enemy.id, label: '🔫 浮游炮反击 -4!',
      });
    }
    if (attackAmount > 0 && hasRelic(state, 'relic_barbed_hull') && enemy.hp > 0) {
      hitEnemy(state, enemy, 3, 'pulse');
      emitRelic(state, 'relic_barbed_hull', '🐡 倒刺装甲壳 反击-3', { enemyId: enemy.id });
    }
    if (attackAmount !== undefined) {
      takeDamage(state.player, attackAmount);
      checkEmergencyBeacon(state);
    }
    const amount = attackAmount ?? (intent.kind === 'defend' ? intent.value : 0);
    state.vfxEvents.push({ kind: 'enemy_action', enemyId: enemy.id, intentKind, amount });
    if (attackAmount > 0 && state.player.thorns > 0 && enemy.hp > 0) {
      hitEnemy(state, enemy, state.player.thorns, 'pulse');
      state.vfxEvents.push({ kind: 'player_thorns', enemyId: enemy.id, amount: state.player.thorns });
    }
    const sirenSong = intent.kind === 'boss_siren_song';
    if (intent.kind === 'corrupt' || sirenSong) addCorruption(state, intent.corruption);
    else if (trait === 'abyss_web') addCorruption(state, 22);
    if (sirenSong) addStatusCards(state, intent.statusCardId);
    else if (trait === 'abyss_web') addStatusCards(state, 'status_siren_echo');
    if (trait === 'furnace_shell' || intent.kind === 'titan_overheat_barrage') addStatusCards(state, 'status_overheat');

    if (trait === 'bio_toxin' && attackAmount > 0) addCorruption(state, 8);
    if (trait === 'signal_jam' || trait === 'decree_tax' || (trait === 'shock_leak' && attackAmount !== undefined)) {
      addStatusCards(state, 'status_jam');
    }
    if (trait === 'decree_tax') {
      state.nextTurnCardCap = state.nextTurnCardCap == null ? 4 : Math.min(state.nextTurnCardCap, 4);
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '📜 审判律令 · 下回合限出4牌!' });
    }
    if (trait === 'omega_mainframe' && state.turn % 2 === 0) {
      state.nextTurnCardCap = state.nextTurnCardCap == null ? 4 : Math.min(state.nextTurnCardCap, 4);
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '⚙️ 铁律主脑 · 下回合限出4牌!' });
    }
    if (trait === 'omega_hive' && enemy.phase >= 2) {
      state.player.hp = Math.max(0, state.player.hp - 8);
      addCorruption(state, 12);
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🌀 胎动吞噬 -8 HP / +12% 侵蚀!' });
    }
    if (trait === 'carapace' && enemy.hp > 0 && enemy.shield === 0) enemy.shield += 3;
    if (trait === 'soul_bond') {
      const partner = state.enemies.find(other => other !== enemy && other.templateId === 'elite_twin_wraiths' && other.hp <= 0);
      if (partner) {
        partner.hp = Math.round(partner.maxHp * 0.4);
        state.vfxEvents.push({ kind: 'elite_revive', enemyId: enemy.id, targetId: partner.id });
      }
    }
    if (state.turn % 2 === 0 && enemy.hp > 0 && enemy.isBoss &&
        (enemy.act >= 3 || enemy.templateId === 'boss_titan' || enemy.templateId === 'boss_warden' ||
          enemy.templateId === 'boss_abyss_zero' || enemy.templateId === 'boss_abyss_omega')) {
      enemy.bonusAttack = (enemy.bonusAttack ?? 0) + 2;
      state.vfxEvents.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🔥 深海狂压 · 攻击+2!' });
    }
  }

  function endPlayerTurn(state, rng = Math.random, getCardDef = null) {
    if (state.phase !== 'player') return { ...state, vfxEvents: [] };

    const next = copyForAction(state);
    const lookup = getCardDef || globalThis.AbyssCards?.getCardDef;
    for (const card of next.hand) {
      const def = lookup?.(card.id, card.upgraded);
      if (def?.endTurnSelfDamage > 0) {
        const amount = def.endTurnSelfDamage;
        next.player.hp = Math.max(0, next.player.hp - amount);
        next.vfxEvents.push({ kind: 'status_trigger', cardId: card.id, effect: 'damage', amount });
        checkEmergencyBeacon(next);
      }
      if (def?.endTurnCorruption > 0) {
        const amount = def.endTurnCorruption;
        addCorruption(next, amount);
        next.vfxEvents.push({ kind: 'status_trigger', cardId: card.id, effect: 'corruption', amount });
      }
    }
    next.discardPile.push(...next.hand);
    next.hand = [];

    if (next.passiveId === 'blood_tide' && next.player.corruption >= 70) {
      next.player.hp = Math.max(0, next.player.hp - 4);
      next.vfxEvents.push({ kind: 'passive_trigger', passiveId: 'blood_tide', amount: 4, label: '🩸 血脉狂潮 -4 HP' });
      checkEmergencyBeacon(next);
    }

    if (hasRelic(next, 'relic_hephaestus_anvil') && next.player.shield > 0) {
      const living = next.enemies.filter(e => e.hp > 0);
      if (living.length > 0) {
        const picked = living[randomIndex(living.length, rng)];
        hitEnemy(next, picked, 3, 'laser');
        emitRelic(next, 'relic_hephaestus_anvil', '🔨 钛金锻造核心 炮台-3', { enemyId: picked.id });
      }
    }
    if (hasRelic(next, 'relic_cryo_core') && next.player.shield === 0) {
      next.player.shield += 4;
      emitRelic(next, 'relic_cryo_core', '❄️ 低温护盾核 +4 护盾');
    }
    fireTurrets(next, 3, rng, { auto: true });

    for (const enemy of next.enemies.filter(enemy => enemy.hp > 0)) {
      if (next.player.hp <= 0) break;
      if (enemy.hp <= 0) continue;
      const burn = enemy.burn;
      if (burn > 0) {
        const burnDmg = hasRelic(next, 'relic_toxic_gland') ? burn + 2 : burn;
        if (hasRelic(next, 'relic_toxic_gland')) {
          emitRelic(next, 'relic_toxic_gland', '☣️ 深渊毒腺 灼烧+2', { enemyId: enemy.id });
        }
        hitEnemy(next, enemy, burnDmg, 'acid');
        enemy.burn = 0;
        if (next.player.hp <= 0) break;
        if (enemy.hp <= 0) continue;
      }
      actEnemy(next, enemy, burn);
      enemy.vulnerable = Math.max(0, enemy.vulnerable - 1);
      enemy.weak = Math.max(0, enemy.weak - 1);
      if (enemy.intents.length > 0) {
        enemy.intentIndex = (enemy.intentIndex + 1) % enemy.intents.length;
        enemy.intent = enemy.intents[enemy.intentIndex];
      }
    }

    next.player.vulnerable = Math.max(0, (next.player.vulnerable ?? 0) - 1);
    next.player.weak = Math.max(0, (next.player.weak ?? 0) - 1);
    updatePhase(next);
    if (next.phase === 'player') {
      next.turn++;
      startPlayerTurn(next, rng);
      updatePhase(next);
    }
    return next;
  }

  const API = {
    ENEMY_TEMPLATES, HIDDEN_ENEMY_TEMPLATES, ELITE_TEMPLATES, BOSS_TEMPLATES, OMEGA_ASPECTS,
    createEncounter, createBattleState, canPlayCard, getEffectiveCardCap, playCard, endPlayerTurn,
    getEffectiveCardCost, VIRTUE_NODES, activateVirtue, DICE_CATALOG, playDie, rerollDie,
  };
  globalThis.AbyssCardBattle = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
