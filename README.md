# Playloop · 买量钩子的可玩验证闭环

> 用 9000 条真实商店评论找「玩家为什么停」，做成一个 60 秒能玩的体验，用试玩埋点证明哪条钩子真的留人，最后输出投放素材与带样本量的测试方案。

**它不是**：AI 工具评分表、又一个数据看板、纯动效展示页。

## 四页一条线

| 页面 | 给你看什么 |
|---|---|
| `public/index.html` | 叙事首页：三个钩子、三个素材位、入口 |
| `public/hooks.html` | 钩子地图：真实评论 → 聚类 → 可点回原文 |
| `public/play.html` | 60 秒合成解压 demo，`?v=a|b|fix` 三个变体 |
| `public/report.html` | 漏斗、A/B、素材包、测试方案、局限声明 |

## 数据诚实规则

- 真实：商店评论（附抓取日期/来源）、试玩 session（附 n）、统计脚本（可复算）。
- 模拟：曝光/点击/CPI/ROI 一律标注「模拟数据 · 仅用于演示」，假设写在 `docs/03-评测协议.md`。
- 真人 n < 30 时只报描述统计与效应方向；要显著性用公开生成器造的合成大盘，并注明它验证的是分析管线。

## 本地跑

```bash
node scripts/spike-reviews.mjs     # 拉评论（已抓的先跳过）
node scripts/serve.mjs             # 起本地静态服务，打开 http://localhost:4173
node scripts/analyze.mjs           # 漏斗 + A/B
```

无网络、无 CDN、无构建步骤、无框架。

## 环境

- Node 24 + npm。**本机没有 pip**，不要引入 Python 依赖。
- 页面必须能双击打开（`file://` 下也要能用，图表/粒子全部手写 SVG/Canvas）。
