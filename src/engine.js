(function () {
  'use strict';

  const CORE_HP = 120;
  const CORE_RADIUS = 36;
  const BASE_POWER = 6;
  const MAX_POWER = 24;
  const POWER_STEP = 2;
  const DISTANCE_TO_SLOT = 96;
  const BASE_SLOTS = 3;
  const RING_SLOT_COUNTS = Object.freeze([3, 4, 6]);
  const RING_BONUSES = Object.freeze([
    Object.freeze({ ring: 0, name: '内环 · 核卫', rangeMult: 1, damageMult: 1, auraRadius: 135 }),
    Object.freeze({ ring: 1, name: '中环 · 枢纽', rangeMult: 1.05, damageMult: 1, auraRadius: 175 }),
    Object.freeze({ ring: 2, name: '外环 · 截击', rangeMult: 1.15, damageMult: 1.06, auraRadius: 150 }),
  ]);
  const MAX_BASE_TIER = 3;
  const MAX_SLOTS = 13;
  const TECH_MAX_LEVEL = 5;
  const DEFAULT_TECH = Object.freeze({ firepower: 0, salvage: 0, hull: 0 });
  const MAX_LEVEL = 6;
  const BRANCH_LEVEL = 6;
  const OVERCLOCK_DURATION_MS = 15000;
  const OVERCLOCK_RATE_MULT = 1.75;
  const OVERCLOCK_CRIT_BONUS = 0.25;
  const STARTING_SCRAP = 60;
  const REFUND_RATE = 0.7;
  const SPEED_OPTIONS = [1, 2, 4];
  const SONAR_PULSE = { durationMs: 4000, cooldownMs: 14000, slow: 0.65 };
  const BASE_UNLOCKED_MODULES = Object.freeze(['turret', 'sonar', 'armor']);
  const CHEST_POOL_MODULES = Object.freeze(['torpedo', 'laser', 'emp', 'drone', 'gravity', 'acid', 'amplifier', 'harvester']);
  const ATTACKING_MODULE_TYPES = Object.freeze(['turret', 'torpedo', 'laser', 'emp', 'drone', 'gravity', 'acid']);
  const ENERGY_MODULE_TYPES = Object.freeze(['laser', 'emp']);
  const TARGET_PRIORITIES = Object.freeze(['nearest', 'strongest', 'shielded', 'jammer']);
  const TARGET_PRIORITY_LABELS = Object.freeze({ nearest: '最近', strongest: '高血', shielded: '破盾', jammer: '反干扰' });

  const OUTPOST_UPGRADES = {
    base: {
      id: 'base', name: '基地扩建', detail: '扩建外环甲板，解锁更多可建槽位区域',
      costs: [450, 1400], max: MAX_BASE_TIER,
    },
    slots: {
      id: 'slots', name: '开辟槽位', detail: '在已扩建的甲板区域新增 1 个防御槽位',
      costs: [180, 260, 360, 480, 620, 780, 960, 1180, 1420, 1700], max: MAX_SLOTS,
    },
    power: {
      id: 'power', name: '反应堆扩容', detail: '电力上限 +2 ⚡',
      costs: [160, 340, 560, 820, 1120, 1480, 1900, 2400, 3000], step: POWER_STEP, max: MAX_POWER,
    },
    firepower: {
      id: 'firepower', name: '武器超频科技', detail: '全体炮塔伤害 +10%',
      costs: [140, 290, 540, 920, 1450], perLevel: 0.10, max: TECH_MAX_LEVEL,
    },
    salvage: {
      id: 'salvage', name: '残骸精炼科技', detail: '击杀与波次残骸 +12%',
      costs: [120, 260, 480, 840, 1320], perLevel: 0.12, max: TECH_MAX_LEVEL,
    },
    hull: {
      id: 'hull', name: '钛合金龙骨', detail: '核心最大生命 +60',
      costs: [110, 240, 450, 780, 1240], perLevel: 60, max: TECH_MAX_LEVEL,
    },
  };

  const MODULES = {
    turret: {
      name: '脉冲炮塔',
      detail: '自动攻击',
      description: '均衡稳定的自动脉冲火力，可进化为极速清群或重炮破甲。',
      powerCost: 2,
      buildScrap: 35,
      upgradeCosts: [50, 100, 185, 340, 620],
      branches: {
        plasma: {
          id: 'plasma',
          name: '等离子速射塔',
          tag: '高频连射 · 电弧弹射',
          color: '#38f0ff',
          summary: '攻速大幅提升，命中后电弧弹射 2 个邻近目标，专克群怪',
          fireIntervalMs: 260,
          damagePerShot: 22,
          range: 205,
          chainTargets: 2,
          chainDamageRatio: 0.55,
          chainRange: 105,
          aoeRadius: 0,
          aoeDamageRatio: 0,
          armorPenBonus: 0,
        },
        heavy: {
          id: 'heavy',
          name: '深海巨炮',
          tag: '重炮慢射 · 范围破甲',
          color: '#ff7b3b',
          summary: '射速大幅降低，单发核爆重击附带大范围溅射与重甲破甲',
          fireIntervalMs: 2200,
          damagePerShot: 195,
          range: 230,
          aoeRadius: 72,
          aoeDamageRatio: 0.7,
          armorPenBonus: 0.45,
          chainTargets: 0,
          chainDamageRatio: 0,
          chainRange: 0,
        },
      },
    },
    sonar: {
      name: '声呐阵列',
      detail: '减速易伤',
      description: '提供全局减速与易伤光环，可进化为极寒冰冻或暴击标记。',
      powerCost: 2,
      buildScrap: 30,
      upgradeCosts: [45, 90, 165, 300, 540],
      branches: {
        cryo: {
          id: 'cryo',
          name: '极寒共鸣塔',
          tag: '极致减速 · 周期冰冻',
          color: '#6ce8ff',
          summary: '减速上限跃升至 72%，每 6 秒释放极寒脉冲冻结全场敌群 1.4 秒',
          slow: 0.72,
          vulnerability: 0.22,
          freezeIntervalMs: 6000,
          freezeDurationMs: 1400,
          critBonus: 0,
          critMultiplier: 1,
          rangeBonus: 0,
        },
        beacon: {
          id: 'beacon',
          name: '战术标记台',
          tag: '极限易伤 · 暴击光环',
          color: '#ffc857',
          summary: '敌方易伤飙升至 +55%，赋予全体炮塔 +25% 暴击率与 +35 射程',
          slow: 0.42,
          vulnerability: 0.55,
          critBonus: 0.25,
          critMultiplier: 1.75,
          rangeBonus: 35,
          freezeIntervalMs: 0,
          freezeDurationMs: 0,
        },
      },
    },
    armor: {
      name: '装甲板',
      detail: '加固自修',
      description: '大幅强化核心生命与自修能力，可进化为高压反伤或纳米护盾。',
      powerCost: 1,
      buildScrap: 25,
      upgradeCosts: [40, 80, 150, 270, 490],
      branches: {
        thorns: {
          id: 'thorns',
          name: '电磁反甲壁垒',
          tag: '重甲减伤 · 高压反伤',
          color: '#b47cff',
          summary: '核心减伤 35%，受击时释放高压电弧反伤并震退近身敌群',
          maxHp: 260,
          regen: 4.5,
          damageReduction: 0.35,
          thornsDamage: 55,
          thornsKnockback: 42,
          shieldMax: 0,
          shieldIntervalMs: 0,
          scrapBonus: 0,
        },
        nano: {
          id: 'nano',
          name: '纳米维修舱',
          tag: '超速自修 · 周期护盾',
          color: '#4ef29b',
          summary: '极速自修，每 12 秒生成 75 点临时护盾并提升 25% 残骸掉落',
          maxHp: 210,
          regen: 9.5,
          damageReduction: 0.12,
          shieldMax: 75,
          shieldIntervalMs: 12000,
          scrapBonus: 0.25,
          thornsDamage: 0,
          thornsKnockback: 0,
        },
      },
    },
    torpedo: {
      name: '鱼雷发射井',
      detail: '远程高爆',
      description: '超远射程发射追踪高爆鱼雷，附带范围溅射与破甲效果。',
      powerCost: 2,
      buildScrap: 45,
      upgradeCosts: [65, 130, 240, 430, 760],
      color: '#ff944d',
      branches: {
        cluster: {
          id: 'cluster',
          name: '集束齐射井',
          tag: '三联齐射 · 广域覆盖',
          color: '#ffb84d',
          summary: '每次齐射 3 枚追踪鱼雷覆盖大片海域，清剿中大型集群',
          fireIntervalMs: 1350,
          damagePerShot: 52,
          range: 295,
          aoeRadius: 38,
          aoeDamageRatio: 0.5,
          armorPenBonus: 0.25,
          projectileSpeed: 260,
          salvoCount: 3,
        },
        nuke: {
          id: 'nuke',
          name: '深海核鱼雷',
          tag: '超距核爆 · 毁灭溅射',
          color: '#ff5238',
          summary: '超长射程发射深海核鱼雷，引发巨型冲击波并重创重甲',
          fireIntervalMs: 2600,
          damagePerShot: 260,
          range: 340,
          aoeRadius: 96,
          aoeDamageRatio: 0.75,
          armorPenBonus: 0.5,
          projectileSpeed: 220,
          salvoCount: 1,
        },
      },
    },
    laser: {
      name: '棱镜激光塔',
      detail: '聚焦升温',
      description: '持续锁定同一目标时伤害不断飙升，专克高血巨兽与关底 BOSS。',
      powerCost: 2,
      buildScrap: 45,
      upgradeCosts: [65, 130, 235, 420, 740],
      color: '#ff5ca8',
      branches: {
        meltdown: {
          id: 'meltdown',
          name: '熔毁灼烧束',
          tag: '极限升温 · 专杀BOSS',
          color: '#ff3b7f',
          summary: '锁定同一目标伤害最高飙升至 320%，附带 50% 重甲穿透',
          fireIntervalMs: 180,
          damagePerShot: 14,
          range: 235,
          rampMaxBonus: 2.2,
          beamTargets: 1,
          armorPenBonus: 0.5,
        },
        prism: {
          id: 'prism',
          name: '折射棱镜塔',
          tag: '三束折射 · 稳定清场',
          color: '#ff85d0',
          summary: '同时折射 3 道高温激光束锁定多个目标，全面压制多线敌群',
          fireIntervalMs: 200,
          damagePerShot: 11.5,
          range: 225,
          rampMaxBonus: 0.9,
          beamTargets: 3,
          armorPenBonus: 0.2,
        },
      },
    },
    emp: {
      name: '电磁干扰塔',
      detail: '破盾麻痹',
      description: '释放高压电磁脉冲，对护盾造成高倍伤害并短暂麻痹敌军。',
      powerCost: 2,
      buildScrap: 40,
      upgradeCosts: [55, 115, 210, 380, 680],
      color: '#6e9eff',
      branches: {
        breaker: {
          id: 'breaker',
          name: '脉冲破盾仪',
          tag: '四倍破盾 · 范围震荡',
          color: '#52b8ff',
          summary: '对护盾造成 4 倍毁灭打击，附带大范围电磁震荡与麻痹',
          fireIntervalMs: 880,
          damagePerShot: 52,
          range: 225,
          shieldDamageMult: 4.0,
          stunDurationMs: 650,
          aoeRadius: 82,
          aoeDamageRatio: 0.75,
          chainTargets: 0,
          chainDamageRatio: 0,
          chainRange: 0,
        },
        storm: {
          id: 'storm',
          name: '高压雷暴塔',
          tag: '全图落雷 · 连锁麻痹',
          color: '#9c7bff',
          summary: '释放高压雷暴链式打击 5 个目标并造成近 1 秒强效麻痹',
          fireIntervalMs: 1450,
          damagePerShot: 78,
          range: 245,
          shieldDamageMult: 2.6,
          stunDurationMs: 950,
          aoeRadius: 0,
          aoeDamageRatio: 0,
          chainTargets: 4,
          chainDamageRatio: 0.75,
          chainRange: 140,
        },
      },
    },
    drone: {
      name: '无人机母巢',
      detail: '全图追猎',
      description: '派出自律深海无人机全图追击漏网高速敌军，攻击无视射程死角。',
      powerCost: 2,
      buildScrap: 45,
      upgradeCosts: [60, 120, 220, 400, 720],
      color: '#52f0c8',
      branches: {
        swarm: {
          id: 'swarm',
          name: '蜂群截击巢',
          tag: '五机蜂群 · 极速追杀',
          color: '#2ee6b8',
          summary: '派出 5 架高速截击机全图高频追猎，彻底清除漏网快怪',
          fireIntervalMs: 220,
          damagePerShot: 21,
          range: 480,
          droneCount: 5,
          coreHealPerShot: 0,
          shieldMax: 0,
          shieldIntervalMs: 0,
        },
        support: {
          id: 'support',
          name: '工程支援巢',
          tag: '攻守兼备 · 维修护航',
          color: '#7ef7b0',
          summary: '追击敌军的同时每次攻击修复核心生命并周期生成护盾',
          fireIntervalMs: 360,
          damagePerShot: 22,
          range: 460,
          droneCount: 3,
          coreHealPerShot: 1.8,
          shieldMax: 45,
          shieldIntervalMs: 10000,
        },
      },
    },
    gravity: {
      name: '引力奇点塔',
      detail: '聚怪推斥',
      description: '操控深海引力场拉聚敌群或震退近身威胁，是范围炮塔的绝佳搭档。',
      powerCost: 2,
      buildScrap: 40,
      upgradeCosts: [55, 110, 200, 360, 650],
      color: '#a36bff',
      branches: {
        blackhole: {
          id: 'blackhole',
          name: '黑洞坍缩器',
          tag: '强力聚怪 · 引力压碎',
          color: '#c47dff',
          summary: '制造小型黑洞将大范围敌群强力拉聚并压碎，配合巨炮/核鱼雷打出爆炸 Combo',
          fireIntervalMs: 1200,
          damagePerShot: 56,
          range: 245,
          aoeRadius: 95,
          aoeDamageRatio: 0.85,
          pullRadius: 105,
          pullStrength: 42,
          knockback: 22,
        },
        repulsor: {
          id: 'repulsor',
          name: '潮汐推斥塔',
          tag: '巨浪震退 · 守护核心',
          color: '#6ec6ff',
          summary: '周期释放深海潮汐冲击波，将贴脸敌群大幅震退回外圈',
          fireIntervalMs: 1350,
          damagePerShot: 42,
          range: 240,
          aoeRadius: 110,
          aoeDamageRatio: 0.7,
          pullRadius: 0,
          pullStrength: 0,
          knockback: 68,
        },
      },
    },
    acid: {
      name: '腐蚀酸液塔',
      detail: '毒伤削甲',
      description: '低电耗辅助火力，喷射腐蚀酸液造成持续毒伤并削弱敌方护甲。',
      powerCost: 1,
      buildScrap: 30,
      upgradeCosts: [45, 90, 165, 300, 540],
      color: '#95f042',
      branches: {
        mist: {
          id: 'mist',
          name: '深渊毒雾喷口',
          tag: '广域毒雾 · 持续熔解',
          color: '#7ef53b',
          summary: '喷洒大范围强腐蚀毒雾，令整片敌群持续掉血并削弱护甲 30%',
          fireIntervalMs: 680,
          damagePerShot: 18,
          acidDps: 28,
          acidDurationMs: 5500,
          armorShred: 0.3,
          aoeRadius: 84,
          aoeDamageRatio: 0.8,
          range: 220,
        },
        corrosive: {
          id: 'corrosive',
          name: '强酸破甲炮',
          tag: '极限削甲 · 强酸穿蚀',
          color: '#c9ff3b',
          summary: '大幅削弱目标护甲 50% 并附加高额强酸持续伤害，专克重甲巨兽',
          fireIntervalMs: 760,
          damagePerShot: 28,
          acidDps: 36,
          acidDurationMs: 6000,
          armorShred: 0.5,
          aoeRadius: 40,
          aoeDamageRatio: 0.6,
          range: 240,
        },
      },
    },
    amplifier: {
      name: '能量增幅塔',
      detail: '全塔增伤',
      description: '低电耗纯光环辅助塔，不直接攻击，但全面增幅全体炮塔伤害与射速。',
      powerCost: 1,
      buildScrap: 35,
      upgradeCosts: [50, 100, 185, 340, 620],
      color: '#ffd95e',
      branches: {
        overclock: {
          id: 'overclock',
          name: '超频矩阵',
          tag: '极速超频 · 射速光环',
          color: '#ffea6b',
          summary: '全体攻击塔射速 +38%、伤害 +24%，极致放大高频火力流派',
          auraDamageBonus: 0.24,
          auraFireRateBonus: 0.38,
          critBonus: 0,
          critMultiplier: 1,
        },
        focus: {
          id: 'focus',
          name: '聚能增压塔',
          tag: '聚能暴伤 · 核爆光环',
          color: '#ffaa3b',
          summary: '全体攻击塔伤害 +45%、暴击率 +18%，配合重炮与核鱼雷毁天灭地',
          auraDamageBonus: 0.45,
          auraFireRateBonus: 0.14,
          critBonus: 0.18,
          critMultiplier: 1.85,
        },
      },
    },
    harvester: {
      name: '采集钻探机',
      detail: '自动产骸',
      description: '低电耗深海经济设施，持续自动钻探残骸并提升击杀收益，前期运营核心。',
      powerCost: 1,
      buildScrap: 30,
      upgradeCosts: [45, 95, 175, 320, 580],
      color: '#4de8a5',
      branches: {
        miner: {
          id: 'miner',
          name: '深海采矿阵',
          tag: '高速采矿 · 稳定印钞',
          color: '#3cf2b5',
          summary: '每秒自动产出 12.5 残骸并提升 20% 击杀残骸，快速撑起三环要塞',
          scrapPerSec: 12.5,
          scrapBonus: 0.2,
          waveBonusScrap: 0,
        },
        smelter: {
          id: 'smelter',
          name: '残骸拆解炉',
          tag: '精炼暴利 · 波次分红',
          color: '#ffd166',
          summary: '击杀残骸 +42%，每波清剿额外发放 +140 残骸红利',
          scrapPerSec: 6.0,
          scrapBonus: 0.42,
          waveBonusScrap: 140,
        },
      },
    },
  };

  const ENEMIES = {
    small: { name: '发光水母', baseHp: 14, speed: 28, damage: 7, scrap: 8 },
    medium: { name: '装甲蟹', baseHp: 52, speed: 21, damage: 14, scrap: 24 },
    giant: { name: '深渊巨兽', baseHp: 180, speed: 14, damage: 32, scrap: 90 },
    eel: { name: '电鳗潜行者', baseHp: 11, speed: 44, damage: 9, scrap: 12, trait: 'fast' },
    splitter: { name: '分裂母体', baseHp: 68, speed: 19, damage: 16, scrap: 30, trait: 'split', splitCount: 2 },
    phantom: {
      name: '幽灵潜行体', baseHp: 38, speed: 31, damage: 13, scrap: 24,
      trait: 'stealth', stealth: true,
    },
    aegis: { name: '深海盾卫', baseHp: 85, baseShield: 55, speed: 17, damage: 18, scrap: 38, trait: 'shield' },
    frostbite: { name: '冰霜潜伏者', baseHp: 64, speed: 26, damage: 15, scrap: 34, trait: 'immune_freeze', immuneFreeze: true },
    jammer: {
      name: '脉冲干扰鳐', baseHp: 78, speed: 22, damage: 14, scrap: 42, trait: 'jammer',
      jamTargets: 1, jamDurationMs: 2600, jamIntervalMs: 5500,
    },
    insulator: {
      name: '绝缘水母', baseHp: 96, speed: 20, damage: 17, scrap: 36,
      trait: 'immune_energy', immuneEnergy: true,
    },
    bulwark: {
      name: '重甲深渊壳', baseHp: 135, speed: 14, damage: 24, scrap: 54, trait: 'armor_resist',
      armorResist: 0.45, immuneFreeze: true,
    },
  };

  const BOSS_PROFILES = Object.freeze({
    leviathan: Object.freeze({
      id: 'leviathan', stage: 1, title: '深渊利维坦', sprite: 'boss-leviathan.svg',
      shieldRatio: 0.35, immuneFreeze: false, armorResist: 0,
      abilities: Object.freeze(['summon', 'shield_enrage']), jamCount: 0, jamDurationMs: 0,
    }),
    siren: Object.freeze({
      id: 'siren', stage: 2, title: '电弧海妖', sprite: 'boss-siren.svg',
      shieldRatio: 0.45, immuneFreeze: false, armorResist: 0.15,
      abilities: Object.freeze(['jam_towers', 'summon_eels']), jamCount: 3, jamDurationMs: 3200,
    }),
    colossus: Object.freeze({
      id: 'colossus', stage: 3, title: '高压巨像', sprite: 'boss-colossus.svg',
      shieldRatio: 0.40, immuneFreeze: true, armorResist: 0.40,
      abilities: Object.freeze(['armor_shell', 'shield_enrage']), jamCount: 0, jamDurationMs: 0,
    }),
    overlord: Object.freeze({
      id: 'overlord', stage: 4, title: '深渊主宰', sprite: 'boss-overlord.svg',
      shieldRatio: 0.55, immuneFreeze: true, armorResist: 0.30,
      abilities: Object.freeze(['jam_towers', 'summon', 'shield_enrage']), jamCount: 3, jamDurationMs: 3500,
    }),
  });

  function isValidPriority(priority) {
    return typeof priority === 'string' && TARGET_PRIORITIES.includes(priority);
  }

  function sortTargets(candidates, priority = 'nearest') {
    if (!Array.isArray(candidates) || candidates.length === 0) return [];

    const targets = [...candidates];
    const byRadius = (a, b) => a.radius - b.radius;
    switch (priority) {
      case 'strongest': {
        const strength = (enemy) => enemy.hp + (enemy.shield || 0);
        return targets.sort((a, b) => strength(b) - strength(a) || byRadius(a, b));
      }
      case 'shielded': {
        const shield = (enemy) => enemy.shield > 0 ? enemy.shield : 0;
        return targets.sort((a, b) => shield(b) - shield(a) || byRadius(a, b));
      }
      case 'jammer': {
        const canJam = (enemy) => (enemy.jamTargets || 0) > 0 || (enemy.jamCount || 0) > 0;
        return targets.sort((a, b) => Number(canJam(b)) - Number(canJam(a)) || byRadius(a, b));
      }
      default:
        return targets.sort(byRadius);
    }
  }

  function selectTarget(candidates, priority = 'nearest') {
    return sortTargets(candidates, priority)[0] || null;
  }

  function isValidBranch(type, branch) {
    return typeof branch === 'string' && Object.hasOwn(MODULES, type) && Object.hasOwn(MODULES[type].branches, branch);
  }

  function getModuleBranches(type) {
    return Object.hasOwn(MODULES, type) ? Object.values(MODULES[type].branches) : [];
  }

  function isBranchTaken(loadout, type, branch, excludeSlot = null) {
    if (!Array.isArray(loadout) || !isValidBranch(type, branch)) return false;
    return loadout.some((item, index) => {
      if (!item || (excludeSlot !== null && (index === excludeSlot || item.slot === excludeSlot))) return false;
      return item.type === type && item.level === MAX_LEVEL && item.branch === branch;
    });
  }

  function getBranchAvailability(type, loadout = null, excludeSlot = null) {
    return getModuleBranches(type).map((branchDef) => ({
      ...branchDef,
      taken: isBranchTaken(loadout, type, branchDef.id, excludeSlot),
    }));
  }

  function hasAllBranchesTaken(type, loadout = null, excludeSlot = null) {
    const branches = getBranchAvailability(type, loadout, excludeSlot);
    return branches.length > 0 && branches.every(({ taken }) => taken);
  }

  function needsBranchChoice(moduleEntry) {
    return Boolean(moduleEntry && Object.hasOwn(MODULES, moduleEntry.type) &&
      moduleEntry.level === BRANCH_LEVEL - 1 && !moduleEntry.branch);
  }

  function moduleUpgradeCost(type, currentLevel) {
    if (!Object.hasOwn(MODULES, type) || !Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel >= MAX_LEVEL) {
      return null;
    }
    return MODULES[type].upgradeCosts[currentLevel - 1];
  }

  function moduleInvestedScrap(type, level) {
    if (!Object.hasOwn(MODULES, type)) return 0;
    const def = MODULES[type];
    let total = def.buildScrap;
    for (let lv = 1; lv < Math.min(level, MAX_LEVEL); lv++) {
      total += moduleUpgradeCost(type, lv);
    }
    return total;
  }

  function moduleRefundScrap(type, level) {
    return Math.round(moduleInvestedScrap(type, level) * REFUND_RATE);
  }

  function damagePerSecond(damagePerShot, fireIntervalMs) {
    return Math.round((damagePerShot / (fireIntervalMs / 1000)) * 10) / 10;
  }

  const NEW_MODULE_BASE_STATS = {
    torpedo: (step) => ({
      fireIntervalMs: 1500 - step * 75,
      damagePerShot: Math.round((24 + step * 13) * 10) / 10,
      range: 260 + step * 10,
      aoeRadius: 42,
      aoeDamageRatio: 0.55,
      armorPenBonus: 0.25,
      projectileSpeed: 240,
      salvoCount: 1,
    }),
    laser: (step) => ({
      fireIntervalMs: 220,
      damagePerShot: Math.round((3.4 + step * 1.9) * 10) / 10,
      range: 200 + step * 6,
      rampMaxBonus: Math.round((0.8 + step * 0.15) * 100) / 100,
      beamTargets: 1,
      armorPenBonus: 0.1,
    }),
    emp: (step) => ({
      fireIntervalMs: 1100 - step * 50,
      damagePerShot: Math.round((14 + step * 7.5) * 10) / 10,
      range: 195 + step * 6,
      shieldDamageMult: 2.4,
      stunDurationMs: 280 + step * 50,
      aoeRadius: 48,
      aoeDamageRatio: 0.6,
      chainTargets: 0,
      chainDamageRatio: 0,
      chainRange: 0,
    }),
    drone: (step) => ({
      fireIntervalMs: 520 - step * 25,
      damagePerShot: Math.round((8.5 + step * 4.8) * 10) / 10,
      range: 420,
      droneCount: 1 + Math.floor((step + 1) / 2),
      coreHealPerShot: 0,
      shieldMax: 0,
      shieldIntervalMs: 0,
    }),
    gravity: (step) => ({
      fireIntervalMs: 1600 - step * 70,
      damagePerShot: Math.round((11 + step * 6) * 10) / 10,
      range: 210 + step * 6,
      aoeRadius: 68,
      aoeDamageRatio: 0.7,
      pullRadius: 72,
      pullStrength: 18 + step * 4,
      knockback: 14 + step * 3,
    }),
    acid: (step) => ({
      fireIntervalMs: 850 - step * 35,
      damagePerShot: Math.round((6 + step * 3.2) * 10) / 10,
      acidDps: Math.round((5 + step * 3.5) * 10) / 10,
      acidDurationMs: 4000,
      armorShred: Math.round((0.12 + step * 0.04) * 100) / 100,
      range: 195 + step * 5,
      aoeRadius: 34,
      aoeDamageRatio: 0.6,
    }),
    amplifier: (step) => ({
      auraDamageBonus: Math.round((0.08 + step * 0.04) * 100) / 100,
      auraFireRateBonus: Math.round((0.05 + step * 0.03) * 100) / 100,
      critBonus: 0,
      critMultiplier: 1,
    }),
    harvester: (step) => ({
      scrapPerSec: Math.round((1.8 + step * 1.1) * 10) / 10,
      scrapBonus: Math.round((0.06 + step * 0.03) * 100) / 100,
      waveBonusScrap: 0,
    }),
  };

  function moduleDps(stats) {
    const hitsPerVolley = stats.salvoCount ?? stats.beamTargets ?? 1;
    const directDps = damagePerSecond(stats.damagePerShot * hitsPerVolley, stats.fireIntervalMs);
    return stats.acidDps === undefined ? directDps : Math.round((directDps + stats.acidDps) * 10) / 10;
  }

  function moduleStats(type, level = 1, branch = null) {
    if (!Object.hasOwn(MODULES, type)) return null;
    if (level === MAX_LEVEL && isValidBranch(type, branch)) {
      const branchDef = MODULES[type].branches[branch];
      const stats = { ...branchDef, branch, branchName: branchDef.name, perk: branchDef.tag };
      if (ATTACKING_MODULE_TYPES.includes(type)) stats.dps = moduleDps(stats);
      return stats;
    }

    const lv = Math.max(1, Math.min(BRANCH_LEVEL - 1, Math.floor(level)));
    const base = { color: '#2ee6c9', branch: null, branchName: null };
    if (Object.hasOwn(NEW_MODULE_BASE_STATS, type)) {
      const stats = { ...base, color: MODULES[type].color, ...NEW_MODULE_BASE_STATS[type](lv - 1) };
      if (ATTACKING_MODULE_TYPES.includes(type)) stats.dps = moduleDps(stats);
      return stats;
    }
    if (type === 'turret') {
      const fireIntervalMs = 650 - (lv - 1) * 35;
      const damagePerShot = Math.round((9 + (lv - 1) * 5.5) * 10) / 10;
      return {
        ...base,
        fireIntervalMs,
        damagePerShot,
        dps: damagePerSecond(damagePerShot, fireIntervalMs),
        range: 185 + (lv - 1) * 5,
        aoeRadius: 0,
        aoeDamageRatio: 0,
        chainTargets: 0,
        chainDamageRatio: 0,
        chainRange: 0,
        armorPenBonus: 0,
      };
    }
    if (type === 'sonar') {
      return {
        ...base,
        slow: Math.min(0.55, Math.round((0.20 + (lv - 1) * 0.07) * 100) / 100),
        vulnerability: Math.round(((lv - 1) * 0.05) * 100) / 100,
        freezeIntervalMs: 0,
        freezeDurationMs: 0,
        critBonus: 0,
        critMultiplier: 1,
        rangeBonus: 0,
      };
    }
    return {
      ...base,
      maxHp: 45 + (lv - 1) * 35,
      regen: Math.round((1.2 + (lv - 1) * 0.9) * 10) / 10,
      damageReduction: lv >= 4 ? 0.08 : 0,
      thornsDamage: 0,
      thornsKnockback: 0,
      shieldMax: 0,
      shieldIntervalMs: 0,
      scrapBonus: 0,
    };
  }

  function canUpgradeModule(moduleEntry, scrap, branch = null, loadout = null) {
    if (!moduleEntry || !Object.hasOwn(MODULES, moduleEntry.type) ||
        !Number.isInteger(moduleEntry.level) || moduleEntry.level < 1) {
      return { ok: false, reason: 'invalid_module' };
    }
    const { type, level } = moduleEntry;
    if (level >= MAX_LEVEL) return { ok: false, reason: 'max_level' };
    if (moduleEntry.branch) return { ok: false, reason: 'branch_locked' };
    if (level === BRANCH_LEVEL - 1) {
      const hasLoadout = Array.isArray(loadout);
      const excludeSlot = hasLoadout && Number.isInteger(moduleEntry.slot) ? moduleEntry.slot : null;
      if (hasLoadout && hasAllBranchesTaken(type, loadout, excludeSlot)) {
        return { ok: false, reason: 'all_branches_taken' };
      }
      if (branch === null) return { ok: false, reason: 'branch_required', requiresBranch: true };
      if (!isValidBranch(type, branch)) return { ok: false, reason: 'invalid_branch' };
      if (hasLoadout && isBranchTaken(loadout, type, branch, excludeSlot)) {
        return { ok: false, reason: 'branch_taken', branch };
      }
    } else if (branch !== null) {
      return { ok: false, reason: 'branch_too_early' };
    }

    const cost = moduleUpgradeCost(type, level);
    if (!(scrap >= cost)) return { ok: false, reason: 'no_scrap', cost };
    return { ok: true, cost, nextLevel: level + 1, branch };
  }

  function applyUpgrade(moduleEntry, scrap, branch = null, loadout = null) {
    const result = canUpgradeModule(moduleEntry, scrap, branch, loadout);
    if (!result.ok) return result;

    const { cost, nextLevel, branch: chosenBranch } = result;
    return {
      ok: true,
      module: { ...moduleEntry, level: nextLevel, branch: chosenBranch },
      scrap: scrap - cost,
      cost,
    };
  }

  function getSlotCapacityForTier(baseTier) {
    const tier = Number.isFinite(baseTier) ? Math.floor(baseTier) : 1;
    const clampedTier = Math.min(MAX_BASE_TIER, Math.max(1, tier));
    return RING_SLOT_COUNTS.slice(0, clampedTier).reduce((total, count) => total + count, 0);
  }

  function getMinTierForSlots(slotCount) {
    if (slotCount <= BASE_SLOTS) return 1;
    if (slotCount <= getSlotCapacityForTier(2)) return 2;
    return MAX_BASE_TIER;
  }

  function getRingForSlot(slot) {
    if (typeof slot !== 'number') return 0;
    if (slot >= getSlotCapacityForTier(2)) return 2;
    if (slot >= BASE_SLOTS) return 1;
    return 0;
  }

  function getRingBonusForSlot(slot) {
    return RING_BONUSES[getRingForSlot(slot)];
  }

  function getOutpostUpgradeCost(state, kind) {
    if (kind === 'base') {
      const tier = state.baseTier ?? 1;
      return tier < MAX_BASE_TIER ? OUTPOST_UPGRADES.base.costs[tier - 1] ?? null : null;
    }
    if (kind === 'slots') {
      const maxSlots = state.maxSlots ?? BASE_SLOTS;
      const index = maxSlots - BASE_SLOTS;
      return maxSlots < MAX_SLOTS ? OUTPOST_UPGRADES.slots.costs[index] ?? null : null;
    }
    if (kind === 'power') {
      const maxPower = state.maxPower ?? BASE_POWER;
      const index = Math.floor((maxPower - BASE_POWER) / POWER_STEP);
      return maxPower < MAX_POWER ? OUTPOST_UPGRADES.power.costs[index] ?? null : null;
    }
    if (Object.hasOwn(DEFAULT_TECH, kind)) {
      const level = state.tech?.[kind] ?? 0;
      return level < TECH_MAX_LEVEL ? OUTPOST_UPGRADES[kind].costs[level] ?? null : null;
    }
    return null;
  }

  function canPurchaseOutpostUpgrade(state, kind) {
    if (!Object.hasOwn(OUTPOST_UPGRADES, kind)) return { ok: false, reason: 'unknown' };
    const cost = getOutpostUpgradeCost(state, kind);
    if (cost === null) return { ok: false, reason: 'maxed' };
    if (kind === 'slots') {
      const tier = state.baseTier ?? 1;
      const capacity = getSlotCapacityForTier(tier);
      const slots = state.maxSlots ?? BASE_SLOTS;
      if (slots >= capacity) return { ok: false, reason: 'need_base_expansion', cost, requiredTier: tier + 1 };
    }
    if (!(state.scrap >= cost)) return { ok: false, reason: 'no_scrap', cost };
    return { ok: true, cost };
  }

  function applyOutpostUpgrade(state, kind) {
    const check = canPurchaseOutpostUpgrade(state, kind);
    if (!check.ok) return check;

    const { cost } = check;
    const next = { ...state, scrap: state.scrap - cost };
    if (kind === 'base') {
      next.baseTier = (state.baseTier ?? 1) + 1;
    } else if (kind === 'slots') {
      const currentSlots = state.maxSlots ?? BASE_SLOTS;
      next.maxSlots = currentSlots + 1;
      next.loadout = Array.from({ length: currentSlots }, (_, slot) => state.loadout?.[slot] ?? null);
      next.loadout.push(null);
    } else if (kind === 'power') {
      next.maxPower = Math.min(MAX_POWER, (state.maxPower ?? BASE_POWER) + POWER_STEP);
    } else {
      next.tech = { ...DEFAULT_TECH, ...state.tech, [kind]: (state.tech?.[kind] ?? 0) + 1 };
    }
    return { ok: true, cost, state: next };
  }

  function computeLoadoutStats(loadout, maxPower = BASE_POWER, baseHp = CORE_HP, tech = null) {
    const hullBonus = (tech?.hull ?? 0) * OUTPOST_UPGRADES.hull.perLevel;
    const firepowerMult = Math.round((1 + (tech?.firepower ?? 0) * OUTPOST_UPGRADES.firepower.perLevel) * 100) / 100;
    const salvageBonus = (tech?.salvage ?? 0) * OUTPOST_UPGRADES.salvage.perLevel;
    let powerUsed = 0;
    let maxHp = baseHp + hullBonus;
    let regen = 0.4; // Base core micro-repair so idle play stabilizes between waves
    let passiveSlow = 0;
    let vulnerability = 0;
    let damageReduction = 0;
    let totalDps = 0;
    let critChance = 0;
    let critMultiplier = 1;
    let rangeBonus = 0;
    let freezeIntervalMs = 0;
    let freezeDurationMs = 0;
    let thornsDamage = 0;
    let thornsKnockback = 0;
    let shieldMax = 0;
    let shieldIntervalMs = 0;
    let scrapBonus = 0;
    let auraDamageBonus = 0;
    let auraFireRateBonus = 0;
    let scrapPerSec = 0;
    let waveBonusScrap = 0;

    for (const item of loadout) {
      if (!item || !Object.hasOwn(MODULES, item.type)) continue;
      const def = MODULES[item.type];
      const stats = moduleStats(item.type, item.level ?? 1, item.branch ?? null);
      powerUsed += def.powerCost;
      if (ATTACKING_MODULE_TYPES.includes(item.type)) {
        totalDps += stats.dps;
      }
      if (item.type === 'sonar') {
        passiveSlow = Math.max(passiveSlow, stats.slow);
        vulnerability = Math.max(vulnerability, stats.vulnerability);
        rangeBonus = Math.max(rangeBonus, stats.rangeBonus);
        if (stats.freezeIntervalMs > 0 && (freezeIntervalMs === 0 || stats.freezeIntervalMs < freezeIntervalMs)) {
          freezeIntervalMs = stats.freezeIntervalMs;
        }
        freezeDurationMs = Math.max(freezeDurationMs, stats.freezeDurationMs);
      } else if (item.type === 'armor') {
        maxHp += stats.maxHp;
        regen += stats.regen;
        damageReduction += stats.damageReduction;
        thornsDamage += stats.thornsDamage;
        thornsKnockback = Math.max(thornsKnockback, stats.thornsKnockback);
      } else if (item.type === 'amplifier') {
        auraDamageBonus += stats.auraDamageBonus;
        auraFireRateBonus += stats.auraFireRateBonus;
      } else if (item.type === 'harvester') {
        scrapPerSec += stats.scrapPerSec;
        waveBonusScrap += stats.waveBonusScrap;
      }
      critChance = Math.max(critChance, stats.critBonus ?? 0);
      critMultiplier = Math.max(critMultiplier, stats.critMultiplier ?? 1);
      shieldMax += stats.shieldMax ?? 0;
      if (stats.shieldIntervalMs > 0 && (shieldIntervalMs === 0 || stats.shieldIntervalMs < shieldIntervalMs)) {
        shieldIntervalMs = stats.shieldIntervalMs;
      }
      scrapBonus += stats.scrapBonus ?? 0;
    }

    critChance = Math.min(0.5, critChance);
    auraDamageBonus = Math.min(1.2, Math.round(auraDamageBonus * 100) / 100);
    auraFireRateBonus = Math.min(0.9, Math.round(auraFireRateBonus * 100) / 100);
    const critDpsMultiplier = 1 + critChance * (critMultiplier - 1);
    const auraDpsMultiplier = (1 + auraDamageBonus) * (1 + auraFireRateBonus);
    const effectiveDps = Math.round(totalDps * firepowerMult * (1 + vulnerability) * critDpsMultiplier * auraDpsMultiplier * 10) / 10;
    return {
      powerUsed,
      powerLeft: maxPower - powerUsed,
      maxHp,
      regen: Math.round(regen * 10) / 10,
      passiveSlow,
      vulnerability,
      damageReduction: Math.min(0.65, damageReduction),
      totalDps: effectiveDps,
      firepowerMult,
      critChance,
      critMultiplier,
      rangeBonus,
      freezeIntervalMs,
      freezeDurationMs,
      thornsDamage,
      thornsKnockback,
      shieldMax,
      shieldIntervalMs,
      scrapBonus: Math.round(Math.min(1.2, scrapBonus + salvageBonus) * 100) / 100,
      auraDamageBonus,
      auraFireRateBonus,
      scrapPerSec: Math.round(scrapPerSec * 10) / 10,
      waveBonusScrap,
    };
  }

  function canPlaceModule(loadout, {
    type, slot, scrap, maxSlots = BASE_SLOTS, maxPower = BASE_POWER, originSlot = null, unlockedModules = null,
  }) {
    if (!Object.hasOwn(MODULES, type)) return { ok: false, reason: 'unknown' };
    if (originSlot === null && Array.isArray(unlockedModules) && !unlockedModules.includes(type)) {
      return { ok: false, reason: 'locked' };
    }
    if (slot == null || slot < 0 || slot >= maxSlots) return { ok: false, reason: 'out_of_bounds' };
    if (slot === originSlot) return { ok: false, reason: 'same_slot' };
    if (loadout[slot]) return { ok: false, reason: 'occupied' };
    if (originSlot !== null) return { ok: true }; // Moving an existing module costs 0 power & 0 scrap
    const def = MODULES[type];
    const stats = computeLoadoutStats(loadout, maxPower);
    if (stats.powerLeft < def.powerCost) return { ok: false, reason: 'no_power' };
    if (scrap < def.buildScrap) return { ok: false, reason: 'no_scrap' };
    return { ok: true };
  }

  function getBossProfileForWave(waveNumber) {
    const stage = Math.floor((Math.max(1, Math.floor(waveNumber)) - 1) / 10) + 1;
    if (stage === 1) return BOSS_PROFILES.leviathan;
    if (stage === 2) return BOSS_PROFILES.siren;
    if (stage === 3) return BOSS_PROFILES.colossus;
    return BOSS_PROFILES.overlord;
  }

  function getWaveScrapDecay(wave) {
    const w = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    if (w <= 10) return 1;
    if (w <= 20) return 0.72;
    if (w <= 30) return 0.50;
    return 0.35;
  }

  function getOverclockCost(wave) {
    const w = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    return Math.round(160 + w * 8);
  }

  function computeEarlyCallBonus(wave, remainingMs, totalWaitMs = 1600) {
    const w = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    const safeTotal = Number.isFinite(totalWaitMs) && totalWaitMs > 0 ? totalWaitMs : 1600;
    const ratio = Math.max(0, Math.min(1, (Number.isFinite(remainingMs) ? remainingMs : 0) / safeTotal));
    if (ratio <= 0) return 0;
    return Math.max(1, Math.round((12 + w * 3) * getWaveScrapDecay(w) * ratio));
  }

  function generateWave(waveNumber) {
    const wave = Math.max(1, Math.floor(waveNumber));
    const tier = Math.floor((wave - 1) / 10);
    const isBoss = wave % 10 === 0;
    const isMiniBoss = !isBoss && wave % 5 === 0;
    const hpScale = 1 + (wave - 1) * 0.18 + tier * 0.45;
    const dmgScale = 1 + (wave - 1) * 0.08;
    const scrapScale = (1 + (wave - 1) * 0.05) * getWaveScrapDecay(wave);

    const makeGroup = (kind, count, extraHpMult = 1, extraScrapMult = 1) => {
      const base = ENEMIES[kind];
      return {
        kind,
        count,
        hp: Math.round(base.baseHp * hpScale * extraHpMult),
        speed: base.speed,
        damage: Math.round(base.damage * dmgScale),
        scrap: Math.max(1, Math.round(base.scrap * scrapScale * extraScrapMult)),
      };
    };

    const spawn = [];
    const smallCount = Math.min(18, 5 + Math.floor(wave * 1.1));
    spawn.push(makeGroup('small', smallCount));

    if (wave >= 3) {
      const medCount = Math.min(8, 1 + Math.floor((wave - 2) / 2));
      spawn.push(makeGroup('medium', medCount));
    }
    if (wave >= 4) {
      const eelCount = Math.min(10, 2 + Math.floor((wave - 4) / 2));
      spawn.push(makeGroup('eel', eelCount));
    }
    if (wave >= 6) {
      const splitterCount = Math.min(5, 1 + Math.floor((wave - 6) / 3));
      spawn.push(makeGroup('splitter', splitterCount));
    }
    if (wave >= 7) {
      const phantomCount = Math.min(6, 2 + Math.floor((wave - 7) / 3));
      spawn.push({ ...makeGroup('phantom', phantomCount), stealth: true });
    }
    if (wave >= 8) {
      const aegisCount = Math.min(5, 1 + Math.floor((wave - 8) / 3));
      const shield = Math.round(ENEMIES.aegis.baseShield * hpScale);
      spawn.push({ ...makeGroup('aegis', aegisCount), shield });
    }
    if (wave >= 11) {
      const frostbiteCount = Math.min(6, 2 + Math.floor((wave - 11) / 3));
      const { immuneFreeze } = ENEMIES.frostbite;
      spawn.push({ ...makeGroup('frostbite', frostbiteCount), immuneFreeze });
    }
    if (wave >= 12) {
      const jammerCount = Math.min(4, 1 + Math.floor((wave - 12) / 4));
      const { jamTargets, jamDurationMs, jamIntervalMs } = ENEMIES.jammer;
      spawn.push({ ...makeGroup('jammer', jammerCount), jamTargets, jamDurationMs, jamIntervalMs });
    }
    if (wave >= 14) {
      const insulatorCount = Math.min(5, 1 + Math.floor((wave - 14) / 3));
      spawn.push({ ...makeGroup('insulator', insulatorCount), immuneEnergy: true });
    }
    if (wave >= 21) {
      const bulwarkCount = Math.min(5, 1 + Math.floor((wave - 21) / 3));
      const { armorResist, immuneFreeze } = ENEMIES.bulwark;
      spawn.push({ ...makeGroup('bulwark', bulwarkCount), armorResist, immuneFreeze });
    }
    if (isMiniBoss) {
      spawn.push(makeGroup('giant', 1, 1.0, 1.2));
    }
    if (isBoss) {
      const boss = getBossProfileForWave(wave);
      const group = makeGroup('giant', 1, 1.85, 2.5);
      spawn.push({
        ...group,
        isBossUnit: true,
        bossId: boss.id,
        bossTitle: boss.title,
        bossSprite: boss.sprite,
        shield: Math.round(group.hp * boss.shieldRatio),
        immuneFreeze: boss.immuneFreeze,
        armorResist: boss.armorResist,
        bossAbilities: [...boss.abilities],
        jamCount: boss.jamCount,
        jamDurationMs: boss.jamDurationMs,
      });
    }

    const clearBonus = Math.round((16 + wave * 4) * getWaveScrapDecay(wave) * (isBoss ? 2.2 : 1));
    const sectorAngle = (((wave - 1) * 0.61803398875) % 1) * Math.PI * 2;
    return { wave, isBoss, isMiniBoss, clearBonus, sectorAngle, spawn };
  }

  const API = {
    CORE_HP,
    CORE_RADIUS,
    BASE_POWER,
    MAX_POWER,
    POWER_STEP,
    DISTANCE_TO_SLOT,
    BASE_SLOTS,
    RING_SLOT_COUNTS,
    RING_BONUSES,
    MAX_BASE_TIER,
    MAX_SLOTS,
    TECH_MAX_LEVEL,
    DEFAULT_TECH,
    MAX_LEVEL,
    BRANCH_LEVEL,
    OVERCLOCK_DURATION_MS,
    OVERCLOCK_RATE_MULT,
    OVERCLOCK_CRIT_BONUS,
    STARTING_SCRAP,
    REFUND_RATE,
    SPEED_OPTIONS,
    SONAR_PULSE,
    BASE_UNLOCKED_MODULES,
    CHEST_POOL_MODULES,
    ATTACKING_MODULE_TYPES,
    ENERGY_MODULE_TYPES,
    TARGET_PRIORITIES,
    TARGET_PRIORITY_LABELS,
    OUTPOST_UPGRADES,
    MODULES,
    ENEMIES,
    BOSS_PROFILES,
    isValidPriority,
    sortTargets,
    selectTarget,
    isValidBranch,
    getModuleBranches,
    isBranchTaken,
    getBranchAvailability,
    hasAllBranchesTaken,
    needsBranchChoice,
    moduleUpgradeCost,
    moduleInvestedScrap,
    moduleRefundScrap,
    moduleStats,
    canUpgradeModule,
    applyUpgrade,
    getSlotCapacityForTier,
    getMinTierForSlots,
    getRingForSlot,
    getRingBonusForSlot,
    getOutpostUpgradeCost,
    canPurchaseOutpostUpgrade,
    applyOutpostUpgrade,
    computeLoadoutStats,
    canPlaceModule,
    getBossProfileForWave,
    getWaveScrapDecay,
    getOverclockCost,
    computeEarlyCallBonus,
    generateWave,
  };

  globalThis.AbyssEngine = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
