# dsh-sidebar-keep

给 DeepSeek Harness（DSH）用的一个小插件：**每次页面加载时，自动把左侧栏里不在「保留名单」里的面板取消固定**，让它们收进「更多」菜单里——不是不加载，只是不占左栏。

## 为什么需要

DSH 0.3 的侧边栏「固定 / 取消固定」状态只存在内存里（`panel-pins` 不落盘），每次启动或重载就全部恢复固定。插件一多，左栏就被一堆不常用的入口挤满，每次都得手动一个个取消固定。

这个插件在每次页面加载后读一份名单，名单外的面板自动帮你点「取消固定」。

## 行为

- 页面加载后扫描左栏的「从侧边栏取消固定」按钮（也认英文 `Unpin … from sidebar`）。
- 不在保留名单里的面板 → 触发取消固定，收进「更多」。
- 「插件」是 DSH 的固定项，没有取消固定按钮，不会被碰。
- 同一个会话里你手动重新固定了某个面板，不会反复跟你抢（每个面板名只点一次，刷新页面后按名单重来）。
- 只用官方 DOM 的 aria-label 和按钮点击，不改 DSH 安装包，不碰其它插件的数据。

## 默认保留名单

`插件市场`、`B站鱼塘`、`Aurabot`、`记忆星图`

想改：浏览器 localStorage 里 `dsh-sidebar-keep:keep` 存一个 JSON 数组（元素就是侧边栏里显示的面板名），例如：

```json
["插件市场", "记忆星图"]
```

留空数组 `[]` 就是全部收起。

## 安装

- **插件市场**：收录后在插件市场直接装。
- **从 GitHub 装**：`dsh plugin add github:DDVIP/dsh-sidebar-keep`。
- **本地目录**：把本目录放进你的 DSH profile，或让插件管理器安装（`dsh.bundle.patch` 指向 `cordis.patch.yml`）。

适用 DSH 0.3.x（Client 模块，Web 端）。装好后刷新页面或重启 DSH 生效。

## 文件

- `index.js` — host 半边（空的 `apply`，只为让 Client 模块挂上）
- `client.js` — 真正干活的 Client 模块
- `cordis.patch.yml` — 把插件挂进 Cordis
- `locale/`、`icon.svg` — 插件列表里的标题、描述和图标

## License

MIT
