# 心动一下

一个给两个人的单手机小游戏。随机抽到真心话或小挑战，完成后把手机交给对方；不想玩当前题目时，可以随时换一张。

在线游玩：[打开心动一下](https://libaoxun688.github.io/heartbeat-for-two/)

## 开始玩

直接用浏览器打开 `index.html`，或将整个项目作为静态站点发布。无需安装依赖、注册账号或输入个人信息。适合手机竖屏，也可以用电脑浏览器打开。

如果已安装 Node.js，也可以在项目目录运行 `npm start`，再打开终端显示的预览地址。预览路径模拟了 GitHub Pages 的仓库子路径。

游戏提供 511 张原创卡片，包括 211 张真心话和 300 张挑战。真心话涵盖心动、相处、沟通和彼此的期待；题目默认混合出现，部分挑战包含牵手、拥抱或亲吻等互动。亲密行为以双方当下愿意为前提，任何时候都可以换题。

右上角的信息按钮中，可以自愿开启「记住看过的卡」，让同一台设备下次继续避开重复；也可以随时关闭并清除记录。

## GitHub Pages

将文件上传至公开 GitHub 仓库，在仓库 **Settings → Pages** 中选择从默认分支的根目录发布。项目使用相对路径，不需要构建。项目站点的默认地址格式为：

```text
https://用户名.github.io/仓库名/
```

GitHub Pages 在不同网络环境下的可访问性应在发布后实际验证。

## 隐私

游戏不收集或上传回答，不使用账号、广告、统计、第三方字体或第三方脚本。当前标签页使用 `sessionStorage` 暂存对局进度；如果浏览器不允许存储，本局仍可游玩，但刷新后不会恢复。只有主动开启「记住看过的卡」，才会使用 `localStorage` 保存看过的卡片编号，不保存回答。

静态网站托管服务可能记录访问日志。GitHub 对 Pages 的说明见 [What is GitHub Pages?](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)。

## 项目结构与检查

- `index.html`、`styles.css`：页面与样式。
- `src/cards.js`：原创题库和内部标签；标签不会要求玩家选择。
- `src/deck.js`：抽卡、防重复与轮流逻辑。
- `src/app.js`：界面与本机状态。
- `tests/`：题库及游戏规则检查。
- `scripts/`：本机预览和题库相似内容辅助检查。
- `AGENTS.md`：项目工作规范。

安装 Node.js 18 或更新版本后运行：

```sh
npm test
```

可用 `npm run audit:cards` 列出字面相似的题目，便于人工复查；相似度提示不等同于语义重复的自动判定。

可选的真实浏览器检查 `npm run test:browser` 需要 Node.js 22+ 和本机 Chrome；默认使用 Windows Chrome 安装路径，也可通过 `HEARTBEAT_CHROME` 指定可执行文件。检查会在本地启动临时预览，并将截图保存到系统临时目录；设置 `HEARTBEAT_TEST_URL` 也可以检查已发布的网址。

项目没有运行时依赖。修改题目时，请保持每张卡独立、有意义，避免用简单替词制造近似重复；卡片编号根据题目内容生成，未改动的卡在调整顺序后仍会保持编号。

## 许可

本项目代码、原创题目与自制矢量图标采用 [MIT License](./LICENSE)。项目不包含第三方题库、字体或图片。
