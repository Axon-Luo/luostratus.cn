# 中国现代文学作品选 · 期末练习题记录与自由选题练习本

## 任务与结果

- 从本机学习通桌面端的《中国现代文学作品选练习题（开卷）》“整卷预览”中，只读提取并记录了全部 **50 道题**：单选题 30 道（每题 2 分、四个选项）、填空题 20 道（每题 2 分），与卷面显示的题量、分值、题型一致。
- 原卷考试时间为 **2026-12-24 09:11 至 2026-12-31 09:11**，满分 100 分。
- 记录环节未选择考试选项、未填写考试答案、未点击“交卷”；提取时卷面 120 个单选项均为未选中状态。随后窗口出现外部交互提示，学习通被其他用户或程序操作切到“查看详情”；该页面显示试卷已提交、总分 **0.0**，属外部操作，不是本记录流程的点击。之后只读查看结果页以核对参考答案，未再执行交卷、重考或修改操作。
- 题面按原卷保留。仅合并界面自动重复显示的题号（界面为“1. 1.”，记录为“1.”），并清理题干/选项首尾多余空白。
- 填空题第 5 题开头的“70.”是原卷残留编号，已逐字保留；单选题第 12 题选项“露莎”按原卷保留，解析中注明通行写法通常为“露沙”；填空题第 14 题“繁漪”同样按原卷保留，解析中注明通行写作“蘩漪”。
- 交付物中不含姓名、学号等个人标识；提取时的原始可访问性转储含界面水印，已删除，仅保留去掉界面水印后的结构化题面。

## 交付物

| 文件 | 用途 |
|---|---|
| `dist/中国现代文学作品选-期末练习题-自由选题练习.html` | **主交付 · 交互练习本**。单文件、完全离线。可按题型/关键词筛选、自由勾选任意题目、随机抽 10/20 题、分组练习、即时判定单选与填空、查看解析、错题重练、答案速查；进度与已选题保存在本机浏览器。 |
| `dist/中国现代文学作品选-期末练习题-完整题库.docx` | **主交付 · 可打印/编辑的 Word 题库**，14 页。前半原卷 50 题（不含答案，适合自测），后半答案速查表 + 逐题解析。 |
| `dist/中国现代文学作品选-期末练习题-原卷记录.md` | 纯文本原卷记录（Markdown），便于复制、检索或二次编辑。 |
| `dist/中国现代文学作品选-期末练习题-题库数据.json` | 机器可读题库：ID、题型、原题号、分值、题干、选项、参考答案、可接受答案、解析、歧义标记。 |

## 参考答案的口径

- 参考答案与解析最初按现代文学史通行表述与既有课程资料独立整理；在外部交互进入“考试详情”后，已逐题对照结果页“正确答案”字段复核：**50/50 与平台标准答案完全一致**（提取记录见 `work/official_answers.json`）。
- **单选第 16 题平台标准答案为 B**：题干问“废名以田园牧歌情调著称的小说集是”，B《竹林的故事》为平台答案。C《桃园》、D《枣》在文学史事实上也属废名的田园牧歌风格小说集（A《桥》为长篇小说），题干表述并不严谨；练习网页按平台答案 B 计分，解析和提示中说明题干争议，建议向老师反馈。
- **填空第 2 题平台标准答案为“平民的文学”**（该文亦常题作《平民文学》）。练习的规范答案改为与平台一致的“平民的文学”，仍兼容常见写法“平民文学”；该文写于1918年12月20日，1919年1月发表于《每周评论》第5号。
- 填空判定忽略首尾/中间空白、书名号及常见标点，因此“《青年杂志》”“青年杂志。”均视为“青年杂志”；大小写与标点不应造成误判。

## 验收记录

- `qa/acceptance.cjs` → `qa/acceptance-report.json`：**82 项全部通过**（Playwright Chromium，桌面 1440×1000 + 移动 390×844）。
  - 数据：50 题、30 单选/20 填空、唯一 ID、四选项齐全、均有关键答案与解析。
  - 交互：混合勾选、分值汇总、题型筛选、题干/选项搜索、全选当前、清空、随机抽 10/20 题、浮动操作条激活状态。
  - 作答：单选按平台答案判定、第16题按官方B计分并提示题干争议、错选提示、填空判定、书名号/空格/标题异写兼容、回车提交、仅看答案不计分。
  - 流程：即时反馈、进度条/题号状态、总结统计、只重做错题、重新开始本组、答案速查展开/收起、刷新后本地进度保留。
  - 质量：桌面与 390px 移动端所有主要视图均无横向溢出；**0 运行错误；0 外网请求**。
  - 曾检出并修复：移动端答案速查摘要网格列定义错误导致布局视口被撑宽（实测 390→470px）；已改为 `auto minmax(0,1fr) auto auto`，修复后所有视图 `screen=inner=doc=390`。
- `qa/validate_docx.py` → `qa/docx-validation-report.json`：**234 项结构核对全部通过**。逐题核对 Word 中 50 道题干、120 个选项文字与数据源一致，答案标记、题号残留、歧义提示均存在。
- `work/docx-preview.pdf`：WPS 将最终 DOCX 转成 **14 页** PDF 的目检副本；用 PyMuPDF 逐页渲染核对。曾修复答案速查表题号换行及一个空白页；最终版无空白页、无表格截断。该 PDF 仅作内部目检，不属于交付主件。

## 工程结构

```text
src/
  questions.json        最终题库（合并后的规范数据）
  answer_key.json       对照平台核定后的参考答案、解析与可接受写法
  app.js  styles.css  index.template.html   单文件 HTML 源文件
tools/
  parse_exam_tree.cjs   从只读可访问性树解析题目（需原始捕获，原始捕获已因隐私删除）
  merge_bank.cjs        合并题面 + 答案，校验数量与引用
  build_html.cjs        内联 CSS/JS/数据，生成离线 HTML
  build_document.py     生成 Word 与 Markdown
  parse_official_results.cjs  从结果页只读文本抽取官方答案并与本地题库比对
qa/
  acceptance.cjs        桌面/移动端交互验收，输出 acceptance-report.json
  validate_docx.py      Word/Markdown 结构核对
  debug_layout.cjs      移动端溢出诊断脚本
work/
  exam_parsed.json      去水印后的结构化提取结果（中间产物）
  official_answers.json 结果页公布的标准答案与本地题库的比对记录（50/50）
  docx-preview.pdf      仅为 DOCX 目检副本
```

## 重建

在 PowerShell 中执行：

```powershell
$proj = 'D:\dsh save\projects\final-review-20261224'
node "$proj\tools\merge_bank.cjs"
node "$proj\tools\build_html.cjs"
$env:PYTHONIOENCODING = 'utf-8'
& 'C:\Users\LuoYun\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe' "$proj\tools\build_document.py"
& 'C:\Users\LuoYun\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe' "$proj\qa\validate_docx.py"
$env:NODE_PATH = "$env:APPDATA\npm\node_modules"
node "$proj\qa\acceptance.cjs"
```

修改题面只能改 `src/answer_key.json` 的解析/答案或合并后的数据源；改 `src/app.js`、`src/styles.css`、`src/index.template.html` 后须重新运行 `build_html.cjs`，单文件 HTML 才会更新。不要直接编辑已生成的 HTML 中的数据后再期待源文件同步。
