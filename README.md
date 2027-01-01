<div align="center">
  <h2>用 Hugo + PaperMod 构建、部署在 Cloudflare Workers 上的中文个人网站。</h2>
  <p><sub>文章 · 画廊 · 小功能 · 放映厅 · 搜索 · 标签 · 归档 · 关于</sub></p>
</div>

> [!NOTE]
> 纯静态站点：没有后端、数据库或 API。文章、照片、67 个小工具、7 部放映作品与搜索索引全部在仓库内，交互在浏览器端完成。

<div align="center">

| 文章 | 画廊图片 | 小工具 | 放映作品 |
| :---: | :---: | :---: | :---: |
| **7** | **35** | **61** | **4** |

</div>

## 目录

| 章节 | 你会看到 |
| --- | --- |
| [项目定位](#项目定位) | 站点是什么、不是什么、整体形态 |
| [功能地图](#功能地图) | 首页 / 文章 / 画廊 / 小功能 / 放映厅 / 搜索 / 标签归档 / 关于 / 404 |
| [视觉与交互](#视觉与交互) | F 主题、设计 token、外观设置、侧栏折叠、文章目录、响应式 |
| [技术栈](#技术栈) | Hugo、PaperMod、Cloudflare、原生 CSS/JS、技术要点与数据规模 |
| [目录结构](#目录结构) | 完整仓库树与各目录职责 |
| [本地开发](#本地开发) | 环境要求、构建命令、预览与验收 |
| [部署流程](#部署流程) | push 即部署、wrangler 配置、上线核对 |
| [版本规则](#版本规则) | `data/version.yaml`、patch / major 权限、页脚版本号 |
| [内容维护](#内容维护) | 新增文章、图片、工具、虚拟生成器、放映作品、法律数据 |
| [开发约定](#开发约定与已知陷阱) | partial 路径、Hugo 版本、CSS 变量、12 条实战陷阱 |
| [性能与可访问性](#性能与可访问性) | 静态化、图片处理、键盘可达、动效降级 |
| [已知限制](#已知限制) | 无后端、搜索索引、静态法律数据、浏览器目标 |
| [许可与致谢](#许可与致谢) | PaperMod、Pacifico、Hugo、Cloudflare |
| [联系方式](#联系方式) | GitHub、Bilibili、邮箱、站点 |

---

<a id="项目定位"></a>

## 项目定位

<sub>OVERVIEW · 这个站点是什么</sub>

这是一个“个人数字花园”式的静态站点，目标不是做博客框架，而是把长期写作、摄影、交互小工具和 HTML 放映作品放在同一个视觉体系里：

- **纯静态**：Hugo 生成 HTML/CSS/JS，Cloudflare Workers 只负责静态资源托管。
- **零后端**：没有登录、数据库、评论、服务端渲染或 API 服务；所有交互在浏览器中运行。
- **内容即仓库**：文章、图片、工具、放映稿、法律数据、字体全部可版本化追踪。
- **全站统一设计**：F（Product Launch）深色视觉体系，配合浅色主题与外观自定义。
- **工具优先自包含**：小功能页面不依赖外部框架或 CDN，单个 partial 即可独立运行。

站点主栏目：**文章 / 画廊 / 小功能 / 放映厅 / 搜索 / 标签 / 归档 / 关于**。

---

## 功能地图

<sub>FEATURES · 每个栏目实际能做什么</sub>

### 首页

- 自定义 Hero：`LUOSTRATUS · PERSONAL SITE` 眉题、`你好，我是` 标题、手写体 `LuoStratus` 名字、站点简介与两个主按钮（开始浏览 / 看看小功能）。
- 右侧“应用窗口”卡片：标题栏 + 红黄绿圆点 + 最新放映稿封面（16:9 内框），悬停轻微上浮，无旋转。
- 首页只渲染**最近两篇文章**（`layouts/index.html` 的 `where` + `first 2`），不是完整文章流。
- 社交入口：GitHub、Bilibili（`hugo.yaml` 的 `params.socialIcons`）。

### 文章

- 现有 7 篇文章，位于 `content/posts/`；列表页描述在 `content/posts/_index.md`。
- 详情页 `layouts/single.html`：`READING ROOM · 文章` 页头、大标题、日期/标签等元信息、目录、正文、前后篇导航。
- 支持 PaperMod 的标签、分类、面包屑、代码复制、文章目录（TOC）、RSS。
- 阅读时长关闭（`ShowReadingTime: false`）；分享按钮关闭；每页 10 篇分页。
- 正文表格在窄屏横向滚动，单元格最小宽度 72px、允许换行，避免 4 列表格被裁切。
- 代码高亮 `catppuccin-macchiato`，保留 class（`noClasses: false`），便于主题覆盖。
- 文章页额外有滚动时出现的浮动目录（桌面端）、当前小节高亮、目录折叠按钮。

### 画廊

- Branch Bundle：`content/gallery/_index.md` + 同目录图片资源，现有 **35 张**。
- 固定首图 `00-校色卡.png` 永远第一，使用 eager 加载和 high 优先级；其余按日期排序。
- 文件名日期解析支持两种格式：
  - `YYYY-MM-DD` 前缀，例如 `2026-07-01_15.23.21.webp`；
  - 文件名中任意位置的 `20xxxxxx`，例如 `mmexport1682250305721_20230511_194506_072.jpg`。
- 有日期的图片按日期倒序；无日期图片随机打乱，并按间隔穿插进有日期图片之间。
- 缩略图：宽度超过 800px 的图片用 Hugo `Resize` 生成 `800x webp q78`；原图地址保存在 `data-full`。
- 瀑布流为 CSS `column-count: 2`；点击图片在缩略图/原图之间切换放大，不弹独立灯箱。
- 图片 `loading="lazy"`、`decoding="async"`，首图除外。

### 小功能（Playground）

入口在 `content/tools/`；除**配色工坊**和**学习站**的五套课程复习页为独立静态页（`static/tools/color-palette/`、`static/tools/news-history-review/`、`static/tools/basic-writing-review/`、`static/tools/modern-chinese-lit-review/`、`static/tools/ideology-law-review/`、`static/tools/news-interview-writing-review/`，内容页用 `build.render: never` 让位）外，页面实现统一放在 `layouts/partials/tools/`，列表页在 `layouts/tools/list.html`。

列表页统计：**25 个游戏 + 24 个实用工具 + 5 个学习站工具 + 13 个虚拟生成器 = 67 个工具**（`_index.md` 不计入）。页面顶部提供吸顶的分区导航（宽度自适应内容，不显示额外文字），可一键跳到实用工具、学习站、游戏和虚拟信息生成器；当前分区以滑动胶囊高亮，切换时平滑过渡，并随滚动更新。所有非虚拟生成器工具页都提供「返回小功能」按钮（普通工具在页头，配色工坊在页顶左侧，学习站工具在网页最左端（标题栏同一行））。实用工具板块顶部用两张 FEATURED 卡重点展示法律查阅与配色工坊，其余工具接排并延续 03 起的序号。

#### 实用工具（24）

| 工具 | 工具 | 工具 |
| --- | --- | --- |
| 法律查阅 | 配色工坊 | 单位换算 |
| 进制与数字转换 | BMI 计算器 | 摩斯电码 |
| 随机数生成 | 密码生成器 | 番茄钟 |
| 秒表与倒计时 | 日期计算器 | 文本统计 |
| 文本格式转换 | Base64 编解码 | URL 编解码 |
| JSON 格式化 | 颜色转换器 | 科学计算器 |
| 正则表达式测试器 | 转盘抽奖 | Markdown 实时预览 |
| 节拍器 | 白噪音 | 中文电码 |
重点工具：

- **法律查阅**：`layouts/tools/law-search.html` 加载 `static/laws/app.css` 与 `static/laws/app.js`；`static/laws/index.json` 为检索索引；`static/laws/` 下共 520 个文件（`data/` 与 `search/` 中的 517 个 JSON 分片 + `index.json` + 前端资源）。支持宪法与法律查阅、全文检索、多版本切换、生效时间轴。
- **配色工坊**：v2.0.0 独立静态 SPA，源码构建产物在 `static/tools/color-palette/`（Vite + Preact + signals），线上路由仍为 `/tools/color-palette/`。独立源码快照备份在 `projects/color-palette/`（来源提交 `7a1f681`），只作备份与查阅，不参与 Hugo 构建。26 个功能、16 个 hash 路由、PWA 离线；取材支持图片 / 屏幕吸管 / 摄像头 / 情绪板，生活任务覆盖穿搭、房间、贺卡、打印，专业工具覆盖色阶、渐变、主题、对比度（WCAG 2.2 + APCA）与 CMYK 近似；支持 3:4 / 9:16 / 16:9 分享卡、CSS/JSON/SVG/PNG 导出、链接分享，所有数据只留本地。
- **摩斯电码**：文字与电码双向转换，支持播放摩斯音、调节 WPM。
- **中文电码**：基于 Unicode Unihan 的 `kMainlandTelegraph`，覆盖 7,078 个汉字，与四位数字双向互译；输入后自动转换，支持标点保留、清空、复制与未收录提示；数据由 `scripts/build-telegraph-code.py` 生成，产物为 `static/tools/chinese-telegraph-code/telegraph-code.json`。
- **学习站**：把课程重点拆成学习卡与线索小测的独立静态页；五套均为全面版，支持零基础路线、全图鉴筛选搜索、时间线、再看一眼、错题重练，进度存入浏览器 `localStorage`。部署页分别为 `static/tools/news-history-review/`、`static/tools/basic-writing-review/`、`static/tools/modern-chinese-lit-review/`、`static/tools/ideology-law-review/`、`static/tools/news-interview-writing-review/`，标题栏最左端统一带「← 返回小功能」（独立定位、不挤占标题；宽屏显示完整文字，窄屏显示返回箭头）；完整源码、构建、QA 与旧版归档分别同步在 `projects/news-history-zero-20261221/`、`projects/basic-writing-zero-20261221/`、`projects/modern-chinese-lit-zero-20261221/`、`projects/ideology-law-zero-20261223/`、`projects/news-interview-writing-zero-20261228/`。其中《现代中国文学作品选评》的小测另设「期末练习题」独立题库：50 题（30 单选 + 20 填空，满分 100 分），从「记忆小测」页的独立入口进入，不与原 160 题混合；原始题库项目保存在 `projects/final-review-20261224/`。五套复习页的小测只保留课程知识题，已剔除分数构成、期末题型、复习路线等课程介绍与考试说明题（新闻采访与写作另剔除模拟卷题型分布与示例使用说明 2 题）；五套均支持**明亮 / 黑暗**双主题：采用「墨夜纸灯」暗色设计并保留各课程强调色；每套学习页使用各自独立的 `localStorage` 主题键（`study-theme:news-history` / `study-theme:basic-writing` / `study-theme:modern-chinese-lit` / `study-theme:ideology-law` / `study-theme:news-interview-writing`，首次打开默认明亮；站点整体未设置主题时仍默认深色），应用标题栏右侧的主题按钮只切换本功能并保存到本功能主题键，不读取或写入站点 `pref-theme`，与网站总控制按键及其他学习页互不影响；主题源码在 `projects/review-theme/`，构建时内联进各单文件 HTML。
- **记忆小测体验优化（2026-12-29）**：五门学习站统一采用同一套小测流程与信息层级。入口页把「随机 10 题」作为主操作，把「随机 20 题 / 全部 N 题」改为轻量胶囊按钮，章节专项面板紧随其后，记录与要点放在主操作之后；答题页改为紧凑进度条（第 x / n 题、当前范围、退出本轮），去掉重复大标题，手机答题时隐藏底部导航，支持 `1–4` / `A–D` 直接选答、答后焦点落到「下一题」、`Enter` 继续，并在答后自动把解析和下一题按钮带入视野；结果页只保留成绩摘要与主次操作（只练错题 / 本板块再练一次 / 随机再来 10 题），错题复盘独立成区，提供「回到小测首页」「去全图鉴看卡片」，点导航的小测入口或「退出本轮」可回到欢迎页。样式参考 `projects/review-theme/quiz-flow.css`，已内联进五门 `src/styles.css`（新闻史另含 `v3-comprehensive-style/styles.css`），旧版 dist 全部保留，新构建命名为 `…-小测优化版.html`。
- **记忆卡片阅读优化（2026-12-29）**：五门学习站的卡片阅读页同样统一流程与信息层级。顶部改为紧凑的卡组切换与位置条（第 x / n 张、卡组进度、退出阅读），卡片标题升为页面唯一主标题，阅读时隐藏移动端底部导航与重复大标语；「上一张 / 下一张 / 还没印象 / 有印象了」四个按键在桌面与平板（>600px）放在卡片内容右侧的竖排悬浮工具栏，滚动时固定，较窄屏幕为工具栏预留右侧走廊不压正文；手机端（≤600px）改为固定在视口底部的横向工具栏，四个按键并排、标签完整可见，卡片正文恢复全宽并预留底部滚动空间。支持 `←` / `→` 翻页、`1` 还没印象、`2` 有印象，鼠标操作保持不变。从全图鉴打开卡片时退出按钮改为「返回图鉴」，返回后保留原筛选与滚动位置；手机端全图鉴筛选行改为横向滑动，避免筛选区占满首屏。样式参考 `projects/review-theme/reading-flow.css`，已内联进五门 `src/styles.css`（新闻史另含 `v3-comprehensive-style/styles.css`），旧版 dist 全部保留，该次构建命名为 `…-手机底栏版.html`（`…-右侧悬浮版.html` 等旧版保留）。
- **全图鉴 · 自选卡片集中阅读（2026-12-29）**：五门学习站的全图鉴新增「选择卡片」模式，可跨板块、跨筛选、跨搜索多选（最多不限张数），已选卡片单独保存在本机 `localStorage`，不会因筛选或刷新丢失。选择时卡片显示勾选标记，已选栏固定在页面顶部，可随时「集中阅读」或清空；离开选择模式后已选卡片仍保留，可随时点「继续选择」或直接开始阅读。集中阅读卡组只包含所选卡片、按全图鉴顺序排列，阅读页的「上一张 / 下一张」与进度都只在这组卡片内，首尾会有提示；「有印象了 / 还没印象」仍照常记录进度，读完最后一张进入「这组卡片，读完了。」小结页，可回图鉴再选或去小测。阅读中点「返回图鉴」会回到图鉴并保留已选卡片与滚动位置；相关卡片若不在已选列表中，点开会自动加入本组。样式参考 `projects/review-theme/atlas-pick.css`，已内联进五门 `src/styles.css`（新闻史另含 `v3-comprehensive-style/styles.css`），新构建命名为 `…-集中阅读版.html`，旧版全部保留。
- **全图鉴 · 全选 / 取消全选（2026-12-29）**：五门学习站的全图鉴选择模式新增「全选」按钮，可一次选中当前筛选、搜索范围内的全部卡片（未筛选时即全部卡片），不必逐张点击；当前筛选结果已全选时按钮自动变为「取消全选」，且只取消当前筛选内的卡片，已选的其他卡片保留；搜索无结果时按钮隐藏。已选数量、集中阅读与清空逻辑保持不变。该项构建命名为 `…-全选版.html`，旧版全部保留。
- **返回小功能仅首页显示（2026-12-29）**：五门学习站的「返回小功能」按钮只在学习站主页（首页）显示；进入全图鉴、年代线、记忆小测（欢迎页与答题页）、学习卡片阅读页及读完页时自动隐藏，回到首页后恢复显示。按钮位置、样式与链接地址不变，点击仍返回 `/tools/`；该项构建命名为 `…-首页返回版.html`，旧版全部保留。
- **现代文学老师期末练习题入口恢复（2026-12-30）**：修正小测改版时遗漏的入口调用，《中国现代文学作品选》小测首页重新显示「期末练习题 · 独立 50 题」板块（30 道单选 + 20 道填空，共 100 分），位于快速开始与按板块专项练习之间；点击「进入老师习题」可进入独立 50 题练习，不混入原来的 160 题，原随机、专项与错题记录不受影响。该项构建命名为 `…-老师习题入口版.html`，旧版全部保留。
- **记忆小测计时与总用时（2026-12-30）**：五门学习站记忆小测新增计时：开始答题后按轮计时，答题页进度栏显示「用时 mm:ss」，翻题与作答不重置、退出或重新开始新的一轮会重新计时；完成一轮后在结果页成绩摘要下方以「总用时 mm:ss」展示本轮耗时，超过 1 小时显示为 `h:mm:ss`。现代文学老师独立 50 题同样计时并在结果页显示总用时，其计时与原 160 题小测互不影响。样式参考 `projects/review-theme/quiz-flow.css` 已同步五门；该项构建命名为 `…-计时版.html`，旧版全部保留。
- **番茄钟 / 秒表 / 节拍器 / 白噪音**：使用 Web Audio 或计时器 API，无外部音频文件依赖（白噪音为程序化生成）。

#### 学习站（5）

| 课程 | 内容 | 说明 |
| --- | --- | --- |
| 中国新闻传播史 | 8 个板块 · 92 张卡 · 184 题 | 中国新闻史，零基础识人识事；2026-12-27 老师手记重点版 |
| 基础写作 | 9 个专题 · 66 张卡 · 114 题 | 零基础会写会认，墨绿主题 |
| 现代中国文学作品选评 | 9 个板块 · 85 张卡 · 160 题 + 老师习题 50 题 | 零基础读人读作品，靛蓝主题；57 张★老师重点卡（含 41 张重中之重）；小测另设独立老师题库（30 单选 + 20 填空） |
| 思想道德与法治 | 10 个板块 · 92 张卡 · 170 题 | 零基础明理笃行，朱砂绛红主题；6 张★老师重点卡含高频说明 |
| 新闻采访与写作 | 10 个板块 · 80 张卡 · 139 题 | 零基础会采会写，深青绿主题；57 张★重点卡 |

> 中国新闻传播史已于 2026-12-27 上线《老师手记重点版》：在 12-26 增补版基础上加入 9 张手写课堂笔记、24 张 ★老师重点卡（含手记重点补充与全图鉴“只看老师重点·24”筛选），共 8 个板块、92 张学习卡；站内小测 184 题（原交付 190 题，其中 6 道考试分值/答题模板/复习动作题按既有“小测只保留课程知识题”规则不进入小测），学习卡与原始 190 题交付文件保留。

> 思想道德与法治已于 2026-12-28 上线《期末重点标记版》：按 12·25 最后一课更新 3 张新卡与多张旧卡，新增 24 题，6 张 ★老师重点卡增加高频说明与全图鉴“只看老师重点 · 6”筛选；共 10 个板块、92 张学习卡，站内小测 170 题（原交付 178 题，8 道考试说明/高频提示类题按既有规则不进入小测），原始交付文件保留。

> 现代中国文学作品选评已于 2026-12-28 上线《重中之重版》：在《期末重点标记版》基础上补充课堂串讲、诗歌赏析范文与 12·24 课堂投影“重中之重”清单，新增 9 张卡与 30 道题；共 9 个板块、85 张学习卡，57 张 ★老师重点卡（含 41 张 ★重中之重），图鉴支持“只看老师重点 · 57”与“只看重中之重 · 41”。站内小测 160 题（原交付 184 题，24 道考试范围/答题方法/出题预测类题按既有“小测只保留课程知识题”规则不进入小测），学习卡、原始交付文件与老师独立 50 题保留。

> 新闻采访与写作已于 2026-12-28 上线《全文覆盖增强版》：10 个板块、80 张学习卡；站内小测 139 题（原交付 141 题，模拟卷题型分布与示例使用说明 2 道非课程知识题按既有规则不进入小测），57 张★重点卡；独立亮暗主题、标题栏返回键与来源句清理已接入，原始 141 题交付文件保留。

#### 游戏（25）

| 游戏 | 游戏 | 游戏 |
| --- | --- | --- |
| 贪吃蛇 | 俄罗斯方块 | 打砖块 |
| 2048 | 扫雷 | 记忆翻牌 |
| 点击速度测试 | 颜色识别测试 | 数独 |
| 24 点 | 五子棋 | 井字棋 |
| 华容道 | 15 数字拼图 | 推箱子 |
| 连连看 | 三消消除 | 打地鼠 |
| 西蒙说 | 猜数字 | 数织 |
| 反应训练 | 打字速度测试 | 坦克大战 |
| 太空射击 |  |  |

游戏均为独立 partial（如 `snake.html`、`tetris.html`），使用原生 Canvas / DOM / CSS 实现，不依赖游戏引擎。部分游戏包含 AI（五子棋、井字棋）、关卡（华容道、推箱子、数织）、计时与连击（打砖块、24 点）等完整规则。

#### 虚拟生成器（13）

这些生成器不是 Hugo partial，而是放在 `static/virtual/<slug>/index.html` 的独立页面；`content/tools/<slug>.md` 使用 `layout: redirect` + `target` 做跳转。

| 生成器 | 用途 |
| --- | --- |
| 时间线 | 人物生平、架空历史与世界观编年史长图 |
| 歌词与播放列表 | 歌词节点、歌曲信息与角色播放列表 |
| 社交帖子生成器 | 虚构帖子、账户页面、回复链与社交档案 |
| 邮件档案 | 虚构邮箱、邮件正文与多轮回复线程 |
| 大众点评 | 餐馆、菜品、商品与服务的虚构点评详情页 |
| 购物车与结算 | 虚构购物车、账户资料与订单结算页面 |
| 小票与 Invoice | 机打小票、账单与可自由摆放贴纸的 Invoice |
| 模拟电脑桌面 | 带角色档案、窗口、便签与自由素材的桌面情绪板 |
| 背包 | 角色资料、随身装备与私人物件组成的背包界面 |
| 鉴定书生成器 | 珠宝、文物、司法、伤情与通用鉴定文书 |
| 小册 | 封面、目录、文章、藏品页与折页拼版组成的收藏小册 |
| 快递面单工坊 | 国内、国际、双语、赛博、复古与潮牌六种风格面单 |
| 设定卡工坊 | 档案、杂志、RPG 与手帐四种风格的角色设定卡 |

共享资源在 `static/virtual/shared/`：`site-theme.css` / `site-theme.js`（统一主题）、`browser-image-store.js`（本地图片存储）、`export-fonts.js`（导出字体处理）、`oc-color-picker.css` / `oc-color-picker.js`（取色器）。

### 放映厅

- 现有 **4 部 HTML 放映作品**：团员支书竞选、朱雀三号、长征十号乙、劳动权益重要法律知识整理。
- 内容结构：`content/cinema/<slug>/index.md` + `cover.png`，放映页面本体在 `static/decks/<slug>/index.html`。
- 列表页：`SCREENING ROOM · 放映厅` 页头、作品数统计、按日期倒序的卡片；第一张为横向大卡并带 `LATEST · 最新放映` 徽章。
- 详情页：封面、`开始放映` 主按钮（新窗口打开 deck）、简介、正文；`target` 指向实际 deck，`slides` 显示页数。
- 放映器能力（以劳动权益 deck 为例）：方向键/空格翻页、滚轮翻页、触屏滑动、`ESC` 打开 15 页索引、`F` 全屏、hash 页码同步、图片预加载；同时提供原版 PPTX 下载。
- 封面与 deck 均为静态资源，不依赖第三方幻灯片服务。

### 搜索

- 搜索页 `layouts/search.html`，使用 PaperMod 的客户端搜索（Fuse.js）。
- 索引由 `layouts/index.json` 生成：合并 `site.RegularPages` 与小功能页面，排除 `searchHidden`、`archives` 布局与 `search` 布局；索引包含标题、正文、描述与摘要。
- 搜索框支持实时结果、标题与正文匹配、最长 64 字符；搜索页有 F 风格 hero 与提示文案。
- 完全在浏览器内完成，不发送请求到后端。

### 标签与归档

- 分类法：`tag: tags`、`category: categories`（`hugo.yaml`）。
- 标签页为胶囊网格，点击进入对应标签文章列表。
- 归档页 `layouts/archives.html` 只展示 `posts`，按 `2006年1月` 格式的中文月份分组，附文章数统计与卡片式条目。
- 归档页使用独立布局，不进入搜索索引。

### 关于与 404

- `content/about.md`：个人介绍、分享内容、GitHub / Bilibili / 邮箱。
- `layouts/404.html`：F 风格渐变 `404` 大字、说明文案与“回到首页”按钮。

### 全站通用能力

- 顶部导航：文章 / 画廊 / 小功能 / 放映厅 / 搜索 / 标签 / 归档 / 关于。
- 明暗主题切换：头部太阳/月亮按钮；默认深色，支持浅色与自动跟随系统。
- 外观设置面板：文字颜色、背景颜色、卡片颜色三个页签，各 6 个预设 + 自定义取色；可一键恢复默认。
- 侧边快捷导航：顶部导航滚出视口后出现在右侧，包含全部 8 个栏目；可折叠成单个箭头按钮，折叠状态持久化。
- 回到顶部：滚动超过一屏后出现，支持 `Alt + G`。
- 代码块复制、图片加载淡入、滚动渐入、卡片悬浮、链接下划线动画、平滑滚动。
- 页脚显示 `Last Updated`（UTC+8）与 `Version V{year}.{major}.{patch}`。

---

## 视觉与交互

<sub>DESIGN · F 主题与全站交互</sub>

### F 主题（Product Launch 风格）

视觉是深色现代风，样式集中在 `layouts/partials/extend_head.html` 的 `<style id="f-theme">`。

| Token | 深色 | 浅色 |
| --- | --- | --- |
| `--theme` | `#0A0A0B` | `#FFFFFF` |
| `--entry` | `#141419` | `#F6F6F9` |
| `--border` | `#26262D` | `#E4E4EA` |
| `--primary` | `#F5F5F7` | `#0A0A0B` |
| `--secondary` | `#A1A1A6` | `#5D5D66` |
| `--f-accent` | `#5B7BFF` | 同左 |

- 色板、卡片、按钮、边框、代码块全部由 CSS 变量驱动；外观设置通过内联变量覆盖 token，因此改色不会破坏主题结构。
- 首页 hero、各栏目 page hero、卡片、统计数字、窗口卡片、404 都有统一的 F 设计层（kicker、标题、统计行、圆角卡片、渐变/毛玻璃）。
- 字体：正文使用 `Segoe UI Variable / Segoe UI / Microsoft YaHei UI / PingFang SC` 系统字体栈；`LuoStratus` 名字使用自托管 Pacifico 手写体（`static/fonts/Pacifico-Regular.ttf`，约 329KB，OFL）。
- 动效：导航毛玻璃、卡片悬停上浮、窗口卡片悬停、入场淡入、主题切换过渡；放映详情主按钮的脉冲动画在 `prefers-reduced-motion: reduce` 下关闭。

### 外观设置

入口：页头调色盘按钮，面板由 `extend_footer.html` 动态插入。

| 能力 | 细节 |
| --- | --- |
| 文字颜色 | 6 个预设 + 自定义；推导 `--primary`、`--secondary`、`--content` |
| 背景颜色 | 6 个预设 + 自定义；推导 `--theme`、`--entry`、`--code-bg`、`--border`、`--tertiary` 与 `color-scheme` |
| 卡片颜色 | 6 个预设 + 自定义；与背景色一起计算表面调色板 |
| 模式 | 自动 / 浅色 / 深色；自动写入 `pref-theme=auto` 并跟随系统 |
| 持久化 | `pref-appearance-v2`（颜色）、`pref-theme`（主题）；兼容旧键 `pref-text-color`、`pref-menu-text` |
| 重置 | 清除上述键并恢复默认外观 |
| 交互 | 点击外部关闭、`ESC` 关闭、`aria-expanded` 同步 |

### 侧边快捷导航

- 顶部导航滚出视口后显示在右侧（`#side-nav`），由 `buildSideNav()` 从顶部菜单复制链接。
- 顶部折叠按钮（`#side-nav-toggle`）在展开/收起之间切换。
- 收起时链接高度 36px → 0、透明度 1 → 0、向右移动 12px，约 280ms；`gap` 同步过渡；箭头旋转 180°。
- 状态写入 `localStorage` 的 `side-nav-collapsed`，刷新或换页保持；收起时链接加 `tabindex="-1"`，不可键盘聚焦。

### 文章目录

- 文章页存在 `.post-content` 且标题 ≥2 个时构建浮动目录（h2/h3）。
- 使用 `IntersectionObserver` 高亮当前小节；支持折叠/展开；`/about` 页不显示。
- 桌面端固定展示，移动端自适应。

### 响应式

| 视口 | 行为 |
| --- | --- |
| 桌面 | 内容最大宽度约 1000px（首页/列表），工具页 680–820px，放映详情 920px，放映列表 1120px |
| 平板 | 导航进入折叠菜单，侧栏收窄 |
| 手机 | Hero 单列、窗口卡片全宽、放映横卡改单列、画廊 ≤480px 单列、侧栏按钮 32px |
| 工具页 | 表单与画布按容器宽度自适应，500px 视口可用 |

---

## 技术栈

<sub>STACK · 依赖越少越好</sub>

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 静态生成 | Hugo Extended v0.164（本地） | 本地构建与预览 |
| 构建环境 | Hugo v0.147.7（Cloudflare） | Cloudflare 构建环境更旧，模板需兼容 |
| 主题 | PaperMod（Git submodule） | `themes/PaperMod`，通过 `extend_head.html` / `extend_footer.html` 注入定制 |
| 样式 | 原生 CSS + CSS 变量 | 无 Sass/Less/PostCSS 构建链 |
| 脚本 | 原生 JavaScript（ES6+） | 无 React/Vue/jQuery；搜索使用 PaperMod 内置 Fuse.js |
| 托管 | Cloudflare Workers 静态资源 | `wrangler.jsonc` 的 `assets.directory = public` |
| 版本控制 | Git / GitHub | push `master` 自动部署 |
| 字体 | Pacifico（自托管，OFL） | 仅用于首页名字 |
| 配色工坊 | Vite + Preact + signals（预构建静态 SPA） | 26 个功能 / 16 个 hash 路由 / PWA 离线 |

没有 `package.json` 构建依赖；站点构建只依赖 Hugo。Node.js 仅在需要手动执行 `wrangler` 时使用。

> [!IMPORTANT]
> Cloudflare 构建环境的 Hugo 是 **v0.147.7**，本地是 v0.164。模板中避免使用 `cond`，改用 `if/else` 或 `first`；否则线上可能构建失败。

### 技术要点

- **无运行时**：没有服务端、数据库或 API；Cloudflare Worker 只做静态资源托管，没有 Worker 业务脚本。
- **不 fork 主题**：PaperMod 保持 submodule 原样，所有定制通过 `extend_head.html`（CSS）与 `extend_footer.html`（JS）注入，升级主题成本低。
- **设计 token 化**：颜色、圆角、尺寸都收敛到 CSS 变量；外观设置通过内联变量覆盖 token，而不是替换整套样式。
- **工具隔离**：每个小工具是独立的 `layouts/partials/tools/<slug>.html`，自带样式与脚本，互不继承、互不污染；列表页只负责入口与分组。配色工坊是唯一例外：它用独立构建的静态 SPA 接管 `/tools/color-palette/`。
- **虚拟生成器独立**：13 个生成器是 `static/virtual/` 下的独立 HTML 页面，通过 redirect 入口接入站点，共享 `static/virtual/shared/` 的主题、导出与图片存储逻辑。
- **搜索静态化**：Hugo 构建时生成 `/index.json`，浏览器端用 Fuse.js 检索，不依赖外部搜索服务。
- **放映器自包含**：每部 deck 是一个独立的 `static/decks/<slug>/index.html`，键盘/滚轮/触屏/索引/全屏/hash 同步全部在单文件内实现。
- **图片由 Hugo 处理**：画廊缩略图在构建期通过 `Resize` 生成 webp，无需外部图片 CDN。
- **版本单一来源**：`data/version.yaml` 驱动页脚版本号，避免多处硬编码。

### 数据规模

| 内容 | 数量 |
| --- | --- |
| 文章 | 7 篇 |
| 画廊图片 | 35 张 |
| 小功能 | 67 个（25 游戏 + 24 实用工具 + 5 学习站工具 + 13 虚拟生成器） |
| 配色工坊 | 26 个功能 · 16 个 hash 路由 · PWA 离线 |
| 放映作品 | 7 部 |
| 法律数据 | 520 个文件（517 个 JSON 分片 + 前端） |
| 自托管字体 | 2 个文件（Pacifico + OFL） |
| 页面构建 | 137 pages（0 ERROR 基准；配色工坊与学习站五套静态页不计入 Hugo 页面数） |

---

## 目录结构

<sub>STRUCTURE · 仓库里有什么</sub>

```text
luostratus.cn/
├── hugo.yaml                  # 站点配置：baseURL、菜单、分页、语法高亮、输出、社交图标
├── wrangler.jsonc             # Cloudflare Workers 静态资源配置（assets: public）
├── README.md                  # 仓库首页文档
├── data/
│   └── version.yaml           # 站点版本号唯一来源（year / major / patch）
├── content/
│   ├── posts/                 # 文章（7 篇 + _index.md）
│   ├── gallery/               # 画廊 Branch Bundle（_index.md + 35 张图片）
│   ├── tools/                 # 小功能入口（67 个工具 + _index.md）
│   ├── cinema/                # 放映厅（7 个 Bundle：index.md + cover）
│   ├── about.md               # 关于页
│   ├── archives.md            # 归档页（layout: archives）
│   └── search.md              # 搜索页（layout: search）
├── layouts/
│   ├── index.html             # 首页：hero + 最近 2 篇文章
│   ├── index.json             # 搜索索引（文章 + 小功能）
│   ├── single.html            # F 风格文章/关于页
│   ├── search.html            # F 风格搜索页
│   ├── archives.html          # 归档页（只含 posts，中文月份分组）
│   ├── 404.html               # 自定义 404
│   ├── _partials/
│   │   ├── home_info.html     # 首页 hero + 窗口卡片
│   │   └── post_meta.html     # 文章元信息
│   ├── partials/
│   │   ├── extend_head.html   # 全站 CSS（含 F 主题、外观面板、响应式、动效）
│   │   ├── extend_footer.html # 全站 JS（目录、侧栏、外观、主题等）
│   │   ├── footer.html        # 页脚（Last Updated + Version + 返回顶部）
│   │   └── tools/             # 48 个工具实现（配色工坊为独立 SPA，见 static/tools/color-palette/）
│   ├── gallery/
│   │   ├── list.html          # 瀑布流、日期解析、缩略图、点击放大
│   │   └── single.html
│   ├── cinema/
│   │   ├── list.html          # 放映厅列表（最新横卡）
│   │   └── single.html        # 放映详情（开始放映按钮）
│   └── tools/
│       ├── list.html          # 小功能主页（games / utils / review / virtual 数组）
│       ├── single.html        # 按文件名加载 partial
│       ├── law-search.html    # 法律查阅专用页面
│       └── redirect.html      # 虚拟生成器跳转页
├── projects/
│   ├── color-palette/          # 配色工坊独立源码快照（仅备份，不参与 Hugo 构建）
│   ├── news-history-zero-20261221/ # 新闻史复习完整项目快照
│   ├── basic-writing-zero-20261221/ # 基础写作复习完整项目快照
│   ├── modern-chinese-lit-zero-20261221/ # 中国现代文学作品选复习完整项目快照
│   ├── ideology-law-zero-20261223/ # 思想道德与法治复习完整项目快照
│   ├── news-interview-writing-zero-20261228/ # 新闻采访与写作复习完整项目快照
│   └── final-review-20261224/   # 《中国现代文学作品选》老师期末练习题原始题库与 QA
├── static/
│   ├── decks/                 # 7 部放映作品（自包含 HTML + 封面/PPTX）
│   ├── tools/color-palette/   # 配色工坊 v2 独立 SPA（index/assets/icons/sw/manifest）
│   ├── tools/news-history-review/ # 新闻史复习部署页
│   ├── tools/basic-writing-review/ # 基础写作复习部署页
│   ├── tools/modern-chinese-lit-review/ # 中国现代文学作品选复习部署页
│   ├── tools/ideology-law-review/ # 思想道德与法治复习部署页
│   ├── tools/news-interview-writing-review/ # 新闻采访与写作复习部署页
│   ├── virtual/               # 13 个虚拟生成器 + shared 共享资源
│   ├── laws/                  # 法律查阅前端 + 517 个 JSON 数据分片
│   ├── fonts/                 # Pacifico-Regular.ttf + OFL 许可证
│   └── favicon* / apple-touch-icon.png
├── scripts/laws/              # 法律数据提取与校验脚本（离线处理）
├── themes/PaperMod/           # Git submodule
└── .gitignore                 # 忽略 public/、resources/、backup/ 等
```

---

## 本地开发

<sub>DEVELOPMENT · 从 clone 到 0 ERROR</sub>

### 环境要求

- **Hugo Extended**：本地建议 v0.164（构建环境 v0.147.7，模板必须兼容）。
- Git（用于拉取 PaperMod submodule）。
- 可选：Node.js + Wrangler（仅手动部署时需要）。

### 克隆与构建

```bash
git clone --recurse-submodules https://github.com/Axon-Luo/luostratus.cn.git
cd luostratus.cn

# 构建（推送到线上前的必做步骤）
hugo --gc --minify

# 本地预览（含草稿）
hugo server -D
```

Windows 本地 Hugo 可执行文件示例：

```powershell
& "C:\Users\LuoYun\AppData\Local\Microsoft\WinGet\Packages\Hugo.Hugo.Extended_Microsoft.Winget.Source_8wekyb3d8bbwe\hugo.exe" --gc --minify
```

> [!TIP]
> 构建成功标准：`Pages` 数量正常、**0 ERROR**。`public/` 是生成目录，不入库。

### 本地验证建议

- 桌面 1280px 与移动 500px 两档截图检查。
- 明暗主题、外观设置改色、侧栏折叠、搜索、文章目录逐项点测。
- 工具页必须实际交互（Canvas、计时器、localStorage、音频），不能只看静态截图。
- 修改背景/浮层后用浏览器计算样式确认层叠与可见性。

---

## 部署流程

<sub>DEPLOY · push 即发布</sub>

1. 本地构建确认 0 ERROR。
2. 提交并推送 `master`：

   ```bash
   git add -A
   git commit -m "描述改动"
   git push origin master
   ```

3. Cloudflare Workers Builds 监听到 `master` 更新后自动构建并发布 `public/`。
4. 等待构建完成（可能排队），核对线上页脚 `Version V{year}.{major}.{patch}` 与目标功能。
5. 如需手动部署，可使用 Wrangler：

   ```bash
   npx wrangler deploy
   ```

`wrangler.jsonc` 关键项：`name: luostratus-cn`、`assets.directory: public`、`compatibility_date: 2026-07-26`、`nodejs_compat`、`observability.enabled: true`。站点没有 Worker 脚本，只有静态资源。

> [!NOTE]
> Cloudflare 构建可能排队 10–30 分钟。不要因为页脚暂时没更新就更换发布通道，先确认构建队列。

---

## 版本规则

<sub>VERSIONING · 每一次提交都算一次更新</sub>

版本号唯一来源是 `data/version.yaml`：

```yaml
year: 27
major: 16
 patch: 29
```

页脚显示 `Version v27.16.29`。

| 位 | 规则 |
| --- | --- |
| `patch`（CC） | 日常默认 +1：内容发布、样式调整、修复、清理、文档 |
| `major`（BB） | **只能由用户明确决定**，Agent 不得自行 +1，即使自评 S/A 级 |
| `year`（AA） | 跨年时改为新年后两位，major 与 patch 继续累积，不重置 |

- 版号变更与改动放在**同一个提交**里。
- merge 提交若自身无文件变更，不单独计数，随被合并的提交计算。
- 历史节点：`V26.14.0` 为 2026-10-24 F 整站改版（用户指定的重大更新）；`V26.14.11` 为回滚渐变网点背景后的版本；`V26.16.0` 为 2026-12-21「学习站」与三套课程复习功能上线（用户指定的重要更新）。

> [!WARNING]
> 不要自行提升 major。这是用户明确下达的规则，优先级高于任何“本次改动看起来很大”的判断。

---

## 内容维护

<sub>MAINTENANCE · 怎么往里加东西</sub>

### 新增文章

在 `content/posts/` 新建 Markdown：

```yaml
---
date: '2026-11-08T10:00:00+08:00'
draft: false
title: 文章标题
tags:
  - 标签
description: 一句话摘要
---
```

`draft: true` 的文章不会进入生产构建。文章列表页描述在 `content/posts/_index.md`。

### 新增画廊图片

- 直接把图片放入 `content/gallery/`（Branch Bundle）。
- 文件名带 `YYYY-MM-DD` 或 `20xxxxxx` 才会参与日期排序；不带日期的图片会随机穿插。
- 首图固定为 `00-校色卡.png`。
- 超过 800px 宽的图片自动生成 webp 缩略图；原图保留用于点击放大。

### 新增小工具

1. 新建 `content/tools/<slug>.md`（`title` + `description`，可选 `layout`）。
2. 新建 `layouts/partials/tools/<slug>.html`（完整 HTML/CSS/JS；**必须**放在 `layouts/partials/tools/`）。
3. 在 `layouts/tools/list.html` 的 `$utils`、`$games` 或 `$virtual` 数组中添加一条 `dict`（slug / icon / name / desc，虚拟生成器用 href）。
4. 本地构建并实际交互测试，再提交。

工具页约定：内容单列居中、最宽 680px；标题头居中（h1 + 简介）；区块使用 `var(--entry)` 卡片 + `var(--border)` + 12px 圆角 + 20px 内边距；主按钮通栏；表单“标签在左、控件在右”；同时适配明暗主题。

### 新增虚拟生成器

- 页面本体放 `static/virtual/<slug>/index.html`。
- `content/tools/<slug>.md` 使用：

  ```yaml
  layout: redirect
  target: "/virtual/<slug>/"
  ```

- 共享样式/脚本放 `static/virtual/shared/`，不要重复复制。

### 新增放映作品

1. `content/cinema/<slug>/index.md`（`title`、`description`、`date`、`slides`、`target`）。
2. `content/cinema/<slug>/cover.png`。
3. `static/decks/<slug>/index.html`（自包含放映页；可选 PPTX 等附件）。
4. 列表按 `date` 倒序，第一张自动成为 LATEST 横卡。

### 法律数据

- 前端：`static/laws/app.css`、`app.js`、`index.json`。
- 数据：`static/laws/data/*.json` 与 `static/laws/search/*.json`（`static/laws/` 共 520 个文件，其中 517 个 JSON 数据/检索分片）。
- 提取/校验脚本在 `scripts/laws/`，属于离线处理，不参与线上构建。

---

## 开发约定与已知陷阱

<sub>CONVENTIONS · 踩过的坑，别再踩</sub>

| 陷阱 | 正确处理 |
| --- | --- |
| partial 路径 | `partial "tools/x.html"` 只查找 `layouts/partials/tools/x.html`，不会查找 `layouts/tools/x.html` |
| Hugo 版本 | Cloudflare 是 v0.147.7；避免 `cond`，改用 `if/else` 或 `first` |
| 推送前构建 | 必须本地构建确认 0 ERROR；不提交 `public/`、`resources/`、`backup/`、`debug.log`、`.laws-work/` |
| 交接文档 | `HANDOFF.md`、`CLAUDE.md` 是本地 Agent 文档，不提交、不推送、不影响网站 |
| `class="main"` | 局部按钮不要用，会与 PaperMod 的 `.main { margin: auto }` 冲突 |
| 选择器特异性 | `.main [class$="-wrap"] button/input/textarea` 会覆盖组件字号，组件按钮要用更高特异性或 ID |
| 改色 | 走 `--theme/--entry/--primary/--secondary/--content/--border` 变量，不要硬编码颜色 |
| 背景/浮层 | 负 z-index 伪元素可能被 body 背景遮挡；优先用 body 多层背景或显式层级方案 |
| `:root` 选择器 | 不要写 `:root ... html`，`html` 不可能作为 `:root` 的后代 |
| 推送历史 | 不执行 `git reset --hard`、强制推送或删除历史；正常回滚用 `git revert` |
| 构建排队 | Cloudflare 可能排队 10–30 分钟，不要急着换发布通道 |
| 中文校验 | 读取线上 HTML 必须按 UTF-8 解码，否则中文会被误判为未部署 |

---

## 性能与可访问性

<sub>QUALITY · 快、稳、能用键盘</sub>

- 纯静态 HTML/CSS/JS，无前端框架运行时。
- 图片按需生成缩略图（800px webp q78），列表图片 `loading="lazy"`，首图 eager。
- 字体仅首页手写名字使用，自托管 329KB；正文使用系统字体栈。
- 无第三方 CDN、无追踪脚本、无外部请求（除社交链接与 shields 徽章）。
- 交互控件带 `aria-label` / `aria-expanded` / `title`；外观面板可用 `ESC` 关闭，侧栏折叠按钮同步 `aria-label`。
- 放映详情主按钮动画尊重 `prefers-reduced-motion`。
- 键盘可达：搜索框、主题切换、外观面板、侧栏折叠、返回顶部（`Alt + G`）。
- 移动端优先：导航、侧栏、卡片、表格、画布均有断点适配。

---

## 已知限制

<sub>LIMITS · 当前不做什么</sub>

| 限制 | 说明 |
| --- | --- |
| 无后端 | 没有评论、登录、点赞、访问统计或服务端搜索 |
| 搜索索引 | 随文章/工具增长而变大；超大数据量时需要拆分索引 |
| 法律数据 | 静态快照，更新依赖 `scripts/laws/` 离线重新提取 |
| Hugo 版本 | Cloudflare 构建环境低于本地，模板必须保持向前兼容 |
| 画廊 | 2 列瀑布流，移动端不提供独立灯箱/手势缩放 |
| 浏览器 | 目标为现代 Chromium/Firefox/Safari；不支持 IE |
| 构建流程 | 没有独立构建脚本/CI 配置，构建与版本检查依赖人工流程 |

---

## 许可与致谢

<sub>CREDITS · 站在这些项目肩上</sub>

- 主题：[PaperMod](https://github.com/adityatelange/hugo-PaperMod)（MIT License，以 Git submodule 引入）。
- 字体：[Pacifico](https://fonts.google.com/specimen/Pacifico)（SIL Open Font License 1.1），许可证见 `static/fonts/Pacifico-OFL.txt`。
- 静态生成：[Hugo](https://gohugo.io/)。
- 托管：[Cloudflare Workers](https://workers.cloudflare.com/)。
- 站点文章、照片、放映作品、工具代码与品牌素材版权归 LuoStratus 所有；仓库未附带额外开源许可证，默认保留所有权利。第三方依赖遵循其各自许可证。

---

## 联系方式

<sub>CONTACT · 找到我</sub>

<div align="center">

[GitHub](https://github.com/Axon-Luo) · [Bilibili](https://space.bilibili.com/438193192) · [Email](mailto:LuoStratus@foxmail.com) · [luostratus.cn](https://luostratus.cn/)

<br>

<sub>Built with Hugo + PaperMod · Deployed on Cloudflare Workers</sub>

</div>
