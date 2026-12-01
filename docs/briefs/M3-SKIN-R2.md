# M3-SKIN · 第二轮（修阻断性缺陷）

## 先说结论：现在这一版会让游戏无法进行

我在 390×780 下用 headless 驱动跑完一局，`localStorage` 里只有 2 个事件：

```json
{ "seenPhases": ["hook","deploy"], "eventCount": 2,
  "byName": { "session_start": 1, "hook_shown": 1 },
  "hookVisible": true, "hookClasses": "overlay phase-view leaving",
  "controlsOverflow": true,
  "boxes": { "controls": {"w":362,"h":124}, "tray": {"x":9,"w":373}, "banner": {"y":606,"h":36} } }
```

| 缺陷 | 证据 | 后果 |
|---|---|---|
| **F1 开场卡永不消失** | `#hook` 停在 `class="overlay phase-view leaving"`，`display` 仍非 none；阶段已到 `deploy` | 遮罩盖住平台，玩家无法布防；整局只有 2 个事件 |
| **F2 控件区溢出** | `#controls` 宽 362、`#tray` 却 373 且从 x=9 开始；`controlsOverflow: true` | 底部文字与「开始」按钮互相压 |
| **F3 阶段条被塞进金色横幅** | `.mission` 被 `.banner` 皮肤替换，地点/波次/阶段挤成一条 | 信息层级丢失 |
| **F4 桌面全屏铺开** | 1440 宽时舞台占满、基地被开场卡遮住、四周大片空白 | 桌面端像未完成 |

### F1 的根因（我读过 CSS，请按这个方向修）

你用了「先 `hidden` 再靠动画播放完移除 `.leaving`」的方案：

```css
.phase-view:not([hidden]) { animation: phase-in 220ms ease-out; }
.phase-view.leaving[hidden] { animation: phase-out 120ms ease-in both; }
```

但同一文件里：

```css
@media (prefers-reduced-motion: reduce) {
  …, .phase-view:not([hidden]), … { animation: none; }
}
```

**`prefers-reduced-motion: reduce` 下动画被置为 none → `animationend` 永不触发 → `.leaving` 永远留着 → 覆盖层永不隐藏。** headless Chrome 默认就是 reduce，所以一跑就死。

这也是真实用户场景：系统开了「减少动态效果」的人会直接无法游玩。

## 必须修的（按顺序）

### F1 · 遮罩隐藏不能依赖动画（阻断）

- 把「可见性」与「动画」彻底解耦：**先确定 hidden，再让动画只做装饰**。
- 任何依赖 `animationend`/`transitionend` 的清理都必须有定时器兜底（例如 `setTimeout(cleanup, 260)`），并且清理函数要幂等（重复调用无副作用）。
- `prefers-reduced-motion: reduce` 时：动画全部跳过，但 `hidden` 必须立刻生效。
- 自查标准：在 `reduce` 与普通两种环境下，阶段推进后 300ms 内 `#hook` 的 `display` 必须是 `none`。

### F2 · 底部控件不再溢出

- `.game` 改成三行网格：`auto / 1fr / auto`（顶部 HUD、舞台、控制区），舞台可伸缩，控制区按内容撑高。
- `#tray` 宽度不得超出其容器；三个模块卡在 362 宽内均分（含 gap），文字允许换行或省略号，不许撑破。
- `#controls` 不得与 `.banner` 重叠：横幅属于 HUD 行，不属于控制区。

### F3 · 阶段条回到 HUD 行

- `.phases`（开场/布防/离线回放/夜袭）放回顶部 HUD 第二行，纯文字 + 当前态高亮，**不要金色贴图底**。
- 金色 `btn-gold` 皮肤只用于「波次 + 剩余时间」这一条，且只在 battle 阶段出现。

### F4 · 桌面收窄

- ≥1000px：舞台固定 `max-width:460px` 居中，右侧 220px 栏放「威胁日志 / 声呐」两块面板（用 `panel-deep.png`）。
- 场景图 ≥1000px 用 `bg-landscape.png`，`object-position:center 40%`；压暗层在桌面端加深到 `#050916 b0`。

## 不许做的事

- 不要改 `src/**`、`test/**`、埋点事件名/负载、阶段时长、数值。
- 不要为了「让动画跑完」而删除 `prefers-reduced-motion` 分支。
- 不要给控件区写死高度来掩盖溢出。

## 我会怎么验

1. 390×780 与 1440×900 headless 实拍；
2. `prefers-reduced-motion: reduce` 下再跑一遍，判断 `#hook` 是否隐藏；
3. 驱动完整一局，事件数必须 ≥ 15，且包含 `deploy_done / wave_start / core_hit / result`；
4. 量 `#controls` 与 `#tray` 的宽度、检查 `controlsOverflow === false`。

以上四项任何一项不过，这一单就算没完成。
