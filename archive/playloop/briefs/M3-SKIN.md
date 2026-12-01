# M3-SKIN · 把界面换成贴图皮 + 加手感层

## 一句话

现在界面是"代码画的边框"，要换成"贴图九宫格 + 场景背景 + CSS 手感层"。**不动任何游戏逻辑与埋点。**

## 先看

1. `docs/07-资产契约.md` —— 每张贴图的 slice 值，照抄即可。
2. `docs/visual/plate-demo.html` + `plate-demo-390.png` —— 目标效果（面板/按钮/chip 的实际观感）。
3. `docs/06-参考拆解与开发路线.md` 第五节 —— 手感参数表。

## 允许修改

```
public/play.html
public/css/game.css
public/js/game.js      （只加表现层：抖动包裹、伤害数字、粒子、连击徽章）
public/art/**          （只读，不要改图）
```

**不要动**：`src/engine.js`、`src/session.js`、`test/**`、`docs/**`、`data/**`、`package.json`、`scripts/serve.mjs`。

## 必须保持不变

- 19 个事件名与负载字段、阶段时长、数值来源（`PlayloopEngine`）、声呐一次性充能、拖拽路径、结算与导出。
- `npm test` 必须仍然 10/10。

## 任务 A · 换皮（优先）

1. 顶部 HUD 改成三块：`.topbar`（左 logo 组合、右两个 `.pill`）、`.banner`（金色波次条）、`.actions`（图标按钮 + 主按钮）。
2. 所有面板/按钮/chip/条状元素改用 `border-image` 九宫格，slice 值严格按 `07-资产契约.md`。
3. 完整度 < 50% 时 `.pill` 换 `panel-purple.png` 底 + 数字转橙。
4. 按钮统一 `:active{transform:scale(.96);filter:brightness(1.18)}`。
5. 加场景两层：`.scene-bg`（`art/scene/bg-portrait.png`，≥900px 用 `bg-landscape.png`）+ `.scene-shade`（渐变压暗，参数见契约）。
6. 字号改双档：手机用固定 px（按 `plate-demo.html` 的比例），≥900px 用 `vh`/`cqw` 缩放。

## 任务 B · 手感层

新建独立层，不要污染布局：

```html
<div id="shake-wrap"> …舞台… </div>
<div class="fx-layer"></div>   <!-- 绝对定位，pointer-events:none -->
```

| 事件 | 实现 |
|---|---|
| 命中 | 目标闪白 90ms；扣血数字（22px/金色）上浮 420ms 后移除；目标 `scale(1)→0.86→1` 120ms |
| 核心受击 | 全屏 `inset 0 0 0 4px` 红色脉冲 400ms；`#shake-wrap` 位移 4px / 160ms |
| 声呐释放 | 环形扩散 3s、青色 `.35→0` |
| 波次开始 | `.banner` 文案更新 + `comboPop`（scale 1.6→1，300ms） |
| 阶段切换 | 旧层淡出 120ms，新层 `scale(1.03)` 淡入 220ms |
| 按钮 | 见任务 A 第 4 条 |

所有特效必须在 `prefers-reduced-motion: reduce` 下退化为"只有状态变化"。

## 验收（我自己截图，不看你的描述）

```bash
npm test                      # 10/10
node --check public/js/game.js
```

我会用 headless Chrome 在 390×780 与 1440×900 实拍，对照：
- [ ] 面板/按钮/chip 都能看到贴图的斜面与投影（不是纯色块）
- [ ] 场景背景铺满、压暗层不挡 HUD
- [ ] 完整度低时 HUD 变色
- [ ] 命中时有伤害数字与闪白，受击时整屏红边
- [ ] 390 无横向滚动；1440 不出现空框
- [ ] 事件数不变（对比改动前的 session 导出）

## 交付

- 分支本地提交（不 push）。
- 汇报 ≤12 行：改了哪些文件、`npm test` 结果、哪些贴图你没能用上及原因。
