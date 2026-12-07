# ABYSS-07 · 深渊潜航令

这是个在浏览器里玩的深海卡牌肉鸽，选一名干员，边打边换牌，自己挑路往下潜。打起来要盯着反应堆的侵蚀度，用卡牌和骰子把它推过刻度线，就有不耗电的技能可用。

[在线试玩（PC 网页直开）](https://salute.howard-ai.cloud) · [玩法特点](#gameplay) · [6 位干员](#crew) · [本地运行与测试](#local) · [怪物模型展厅](https://salute.howard-ai.cloud/public/models.html) · [特效陈列台](https://salute.howard-ai.cloud/public/vfx-gallery.html)

<table>
  <tr>
    <th width="33%">6 位干员选角大厅</th>
    <th width="33%">反应堆控压战斗</th>
    <th width="33%">3D 展开全息海图</th>
  </tr>
  <tr>
    <td><a href="https://salute.howard-ai.cloud"><img src="docs/previews/01.jpg" alt="6 位干员选角大厅" width="100%"></a></td>
    <td><a href="https://salute.howard-ai.cloud"><img src="docs/previews/02.jpg" alt="反应堆控压战斗" width="100%"></a></td>
    <td><a href="https://salute.howard-ai.cloud"><img src="docs/previews/03.jpg" alt="3D 展开全息海图" width="100%"></a></td>
  </tr>
</table>

<a name="gameplay"></a>

## 这游戏怎么玩（核心特点）

- **用反应堆控压。** 出牌、掷骰都能升降侵蚀度。降回 0%，或跨过 50%、80% 的刻度线，就能点亮免费节点技能。同一回合来回跨线还能再充能。第一场战斗有 3 步教学。
- **赌一把深海敕令。** 每个海域从两条敕令里选一条，在规定的战斗场数内完成目标就能领奖。失败会背上永久诅咒，之后完成敕令时可以用奖励换一次净化。
- **选路线，边打边组牌。** 有 250 张牌（222 张主卡、25 张黑市卡、3 张状态牌）、26 件遗物（6 件初始、20 件通用）和 13 种骰子。5 个常规海域各有 10 列路线，另有隐藏第 6 海域「终局裂隙 · 里深渊」。有 4 条结局路线，还能在隐藏海域打出真结局。
- **关掉网页也能接着打。** 进度会自动存进浏览器的 `localStorage`。每日挑战用当天日期（`YYYY-MM-DD`）作固定种子，打完可以一键导出 960 × 600 的 PNG 战报。
- **打开网页就能玩。** 30 套怪物用分层 SVG 做动画，战斗特效由 Canvas VFX 2.0 绘制。游戏是纯静态前端，无需后端或外部 CDN。

<a name="crew"></a>

## 6 位干员一览

| 解锁顺序 | 干员 | 怎么打 |
| --- | --- | --- |
| 1（初始） | 潜渊医 · 塞勒涅 | 用自损牌给敌人叠腐蚀，再靠吸血和回血撑住。 |
| 2 | 领航员 · 诺亚 | 用声呐和双骰微调侵蚀度，来回跨线刷免费技能。 |
| 3 | 铸盾师 · 赫菲斯 | 留一部分护盾到下回合，让浮游炮自动打，也能把攒下的盾引爆。 |
| 4 | 声呐猎手 · 维拉 | 把侵蚀度维持在 40%–75%，出攻击牌就有声呐追击。 |
| 5 | 观测者 · 奥瑞斯 | 用三颗量子骰和相位反转，把侵蚀度从低位翻到高位，一口气跨几条线。 |
| 6 | 奇点代行者 · 尼克斯 | 主动把侵蚀度推到 100% 炸炉，花一点血换护盾、群伤和三个节点重新充能。 |

<a name="local"></a>

## 本地运行、测试与部署

用 Node.js 24 和 npm。在仓库目录运行下面的命令，然后打开 <http://127.0.0.1:4173/card.html>。

```bash
npm run serve
```

运行测试。

```bash
npm test
```

打包后的静态文件在 `dist/`，线上用 Cloudflare Workers Static Assets 托管，配置见 [wrangler.jsonc](wrangler.jsonc)。

```bash
npm run build:static
```

| 目录 | 内容 |
| --- | --- |
| `src/` | 卡牌、战斗、地图和存档逻辑 |
| `public/` | 游戏页面、样式、图像和特效 |
| `test/` | 单元测试 |
| `scripts/` | 本地服务器和静态打包脚本 |

## License

[MIT](LICENSE)
