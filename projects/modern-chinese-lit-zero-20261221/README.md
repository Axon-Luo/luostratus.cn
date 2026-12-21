# 中国现代文学作品选 · 零基础读人读作品（全面版）

面向期末复习的离线学习网页：把《中国现代文学作品选 · 期末复习知识点》整理成“作家 / 作品 / 人物 / 社团流派卡 + 线索小测”。版式、路线、进度、图鉴、小测和错题重练沿用新闻史全面版。

## 直接使用

双击打开：

`dist/中国现代文学作品选-零基础读人读作品-全面版.html`

- 单个 HTML 文件（2,049,061 字节），字体、样式、内容、脚本、图标全部内嵌；不联网也能用。
- 桌面和手机宽度自适应；手机上可添加到主屏幕，应用名“文学作品选复习”。
- 进度、待复习标记、小测最佳正确率只保存在当前浏览器的 `localStorage`，不上传。
- 成品 SHA-256：`D86914AD9EF3378FA7C7D1E8A4CBA2F23BB84308F2D491E8D73840498FB438C5`。
- 数据底稿：`E:\download\中国现代文学作品选 · 期末复习知识点.docx`（未修改）；提取文本在 `work/document_text.txt`。

## 内容规模

- **9 个板块 / 72 张卡**：43 张“先认核心” + 29 张拓展。
- **130 道四选一**：每张卡至少 1 题；随机 10 题、随机 20 题、全部 130 题、按板块专项、只练错题。
- 每张卡保持：一句钩子、概览、三个看点、2—4 条记忆抓手、资料定位、相关卡片。

| 板块 | 卡片 | 题目 |
|---|---:|---:|
| 01 文学史地图与五四文学革命 | 5 | 9 |
| 02 社团流派：名词解释主战场 | 14 | 24 |
| 03 20 年代小说：鲁迅与人生写实 | 10 | 20 |
| 04 20 年代诗歌：从“尝试”到格律 | 7 | 12 |
| 05 20 年代散文与戏剧 | 5 | 8 |
| 06 30 年代小说：茅盾、老舍、巴金、沈从文 | 10 | 20 |
| 07 30 年代诗歌与戏剧 | 5 | 9 |
| 08 40 年代文学：三区格局与重点篇目 | 9 | 15 |
| 09 期末实战：卷型、名解与答题模板 | 7 | 13 |

覆盖：五四文学革命与论争；文学研究会、创造社、新月/新月诗派、语丝、京派、七月、九叶、东北作家群、左联、新感觉派、学衡、甲寅、战国策、孤岛等；问题小说、乡土小说、郁达夫、叶圣陶、鲁迅《呐喊》《彷徨》《狂人日记》《阿Q正传》《野草》；胡适、郭沫若、徐志摩、闻一多、冯至、戴望舒、卞之琳、艾青、田间、穆旦；周作人、朱自清、曹禺《雷雨》、蘩漪；茅盾《子夜》、吴荪甫、老舍《骆驼祥子》、祥子虎妞、巴金《家》《寒夜》、沈从文《边城》、钱钟书《围城》、张爱玲、张恨水、丁玲；答题模板、作品人物归属与填空高频。

## 口径提醒

- 钱钟书、张爱玲按 12-17 更新列入重点；40 年代内容以客观题口径为主，但《围城》《金锁记》仍需掌握代表作、主要人物、主题与人物形象。
- 创造社成立时间写“1921 年 7 月（通行说法）”；名字按资料用“钱钟书”“蘩漪”。
- 大题主线按资料：四大家（茅盾、老舍、巴金、沈从文）+《雷雨》+艾青。

## 重新生成

```powershell
$py='C:\Users\LuoYun\.dsh\skills-runtime\venv\Scripts\python.exe'
$node='C:\Users\LuoYun\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
& $py tools\subset_font.py
$env:ICON_TEXT='文选'; $env:ICON_BG='#3f4f8a'; $env:ICON_BAND='#d3ab6b'
& 'C:\Users\LuoYun\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe' tools\make_icon.py
$env:OUT_NAME='中国现代文学作品选-零基础读人读作品-全面版.html'
& $node tools\build.mjs
& $node qa\acceptance.mjs
& $node qa\screens.mjs
& $node qa\offline-check.mjs
```

## 文件结构

```text
src/data.js       72 张卡、9 个板块、130 道题
src/ui.js         本课程首页文案、导航与板块措辞、主题标识
src/app.js        共用学习引擎：路线/图鉴/年代线/小测/进度
src/styles.css    暖纸底 + 靛蓝主题样式
src/index.html    单文件模板（导航：年代线）
tools/            subset_font.py / make_icon.py / build.mjs
assets/           JHSong-subset.ttf / apple-touch-icon.png
qa/               acceptance.mjs + 报告 + screenshots + offline-check
work/             原始 DOCX 的提取文本与块数据
dist/             最终单文件 HTML
```

## 验收摘要

- `qa/acceptance.mjs`：12/12 通过，覆盖内容与覆盖关系、首页、学习标记、刷新保留、图鉴搜索筛选、年代线、全部 130 题全对、错题重练、随机 20、板块专项、通关页、390px 全部卡片无横向溢出。
- 浏览器运行错误 0，外部 HTTP(S) 请求 0。
- `qa/offline-check.mjs`：独立副本在断网上下文中加载，内嵌字体正常。
- 独立只读事实审校：未发现重大事实错误；采纳了《家》改“高家三人物／长房长孙”、祥子形象题出处限定、q67 解释序号等修正。
- 报告：`qa/acceptance-report.json`、`qa/offline-report.json`；截图在 `qa/shots/`。
