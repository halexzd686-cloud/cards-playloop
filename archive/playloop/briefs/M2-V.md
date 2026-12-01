# M2-V · 用 Three.js 重做舞台渲染

## 背景

现在的 `public/` 是 DOM + Canvas 2D 界面，功能全对但不好看。这一单**只换渲染层**：把舞台（arena）换成 Three.js 场景，HUD 与控制区继续用 DOM。

## 先看

1. `docs/visual/target-v2.html`（双击打开）与 `docs/visual/target-v2-390.png` —— **这是目标画面**。
2. `docs/05-艺术指导-v2.md` —— 明暗预算、构图坐标、材质参数、动效时长、禁令、验收。
3. `docs/04-视觉规格.md` —— 结构层（阶段、HUD 信息、桌面侧栏）仍适用。

## 允许修改

```
public/play.html         （引入 vendor 与 importmap，加 Three.js 容器）
public/js/game.js        （渲染部分重写；状态机与 record() 调用保留）
public/css/game.css      （HUD/控制区样式）
public/vendor/three.module.js   （已由我放好，不要改）
public/vendor/three.core.js     （已由我放好，three.module.js 依赖它，不要改）
public/vendor/postprocessing/** （已由我放好，可直接 import）
public/vendor/shaders/**        （已由我放好）
scripts/serve.mjs               （可改：现在是写死的路由表，请改成"仓库内静态服务"）
```

## 禁止修改

`src/engine.js`、`src/session.js`、`test/**`、`docs/**`、`data/**`、`package.json`（不要加依赖）、`public/vendor/**`（已放好的第三方文件）。

## 必须保持不变

- 19 个事件名与负载字段全部不变；`record()` 的语义位置不变（阶段切换、投放、声呐、受击、结算等）。
- 阶段时长 `3000/20000/10000/30000`、声呐一次性充能、三项数值全部来自 `PlayloopEngine`。
- 交互路径：拖模块入舱（悬停高亮、无效抖动）、开始、跳过回放、声呐、结算、评分、重来、导出 JSON。
- 结算页/开场卡/回放覆盖层继续用 DOM，不要搬进 WebGL。

## 技术约束（重要，别浪费时间）

- **不需要支持 `file://`**。这一轮用 `node scripts/serve.mjs` 起本地服务看效果；单文件离线版我在后面用打包解决，你不要碰。
- 用 `importmap` 指向 `public/vendor/` 下的本地文件，不要从 CDN 加载（我会断网验收）。示例：
  ```html
  <script type="importmap">{"imports":{
    "three":"../vendor/three.module.js",
    "three/addons/":"../vendor/"
  }}</script>
  ```
- `scripts/serve.mjs` 改成通用静态服务：以仓库根为根目录，`/public/...`、`/src/...` 直接映射到对应文件，`.js` 用 `text/javascript`，禁止 `..` 越界，仍然监听 `127.0.0.1:4173` 且保持 `?v=` 查询串可用。
- 没有构建步骤；`public/vendor/three.module.js` 是复制进来的原始 ESM 文件。
- 移动端优先：390×780 先做对，再考虑 ≥900px 的桌面布局（舞台 420 宽居中 + 右侧面板）。

## 实现顺序

1. 起 Three.js 骨架：场景、雾、相机、渲染器（ACES + exposure 0.82）、ResizeObserver。
2. 静态构图先对齐靶子（平台、核心、舱位、海床）：**此时截图就要能和 `target-v2-390.png` 叠上**。
3. 敌人与弹道、命中环。
4. 体积光与颗粒。
5. Bloom（阈值 0.9，只让核心/弹道发光）。
6. 桌面布局与侧栏。

## 自己先验

```bash
npm test                        # 必须仍然 10/10
node --check public/js/game.js
node scripts/serve.mjs &        # 起服务后自己 curl 一下 200
```

你没有浏览器，所以**不要**声称"效果和靶子一致"；只汇报你实现到的参数与你认为偏离的地方，我会用 headless Chrome 实拍逐条对照 `docs/05-艺术指导-v2.md` 的验收项，并把截图打回。

## 交付

- 分支上本地提交（不 push）。
- 汇报 ≤15 行：改了哪些文件、`npm test` 结果、**逐条说明哪些验收项你没把握**。
- 规格冲突才报 `blocked`；"觉得不好看"不构成 blocked。
