from __future__ import annotations

import json
from pathlib import Path

from docx import Document

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
BANK = json.loads((ROOT / "src" / "questions.json").read_text(encoding="utf-8"))
DOCX = DIST / "中国现代文学作品选-期末练习题-完整题库.docx"
doc = Document(DOCX)
paragraphs = [p.text for p in doc.paragraphs]

# Split at the answer section.
part2_index = paragraphs.index("第二部分　参考答案与解析")
part1 = paragraphs[:part2_index]
answers = paragraphs[part2_index:]
checks = []


def ok(name, cond, detail=""):
    if not cond:
        raise AssertionError(name + (" — " + detail if detail else ""))
    checks.append({"name": name, "status": "passed", "detail": detail})


ok("docx: two parts present", "第一部分　原卷题目" in part1 and "第二部分　参考答案与解析" in answers)
ok("docx: A4 portrait", round(doc.sections[0].page_width.cm, 1) == 21.0 and round(doc.sections[0].page_height.cm, 1) == 29.7)
ok("docx: all section labels", "一、单选题（共 30 题，每题 2 分，共 60 分）" in part1 and "二、填空题（共 20 题，每题 2 分，共 40 分）" in part1)

for q in BANK["questions"]:
    expected = f"{q['number']}. {q['stem']}"
    ok(f"docx question {q['id']}: stem exact", expected in part1)
    if q["type"] == "单选题":
        for o in q["options"]:
            ok(f"docx {q['id']}: option {o['label']} exact", f"{o['label']}　{o['text']}" in part1)
    label = f"单选 {q['number']}" if q["type"] == "单选题" else f"填空 {q['number']}"
    ok(f"docx answer {q['id']}: label", any(p.startswith(label + "　") for p in answers))

ok("docx: 30 single stems in part 1", sum(1 for q in BANK["questions"] if q["type"] == "单选题" and f"{q['number']}. {q['stem']}" in part1) == 30)
ok("docx: 20 fill stems in part 1", sum(1 for q in BANK["questions"] if q["type"] == "填空题" and f"{q['number']}. {q['stem']}" in part1) == 20)
ok("docx: table count = 4", len(doc.tables) == 4, str(len(doc.tables)))
ok("docx: answer quick tables 30 + 20", (len(doc.tables[2].rows) - 1) * 3 >= 30 and (len(doc.tables[3].rows) - 1) * 2 >= 20, f"rows={[len(t.rows) for t in doc.tables]}")
ok("docx: original '70.' artifact preserved", any("70. _______被鲁迅誉为" in p for p in part1))
ok("docx: S16 ambiguity flagged", any("［题目有歧义］" in p for p in answers))
ok("docx: no Markdown escape litter", not any("\\_" in p for p in part1))
ok("docx: no template placeholder text", not any(any(token in p for token in ("__CSS__", "__DATA__", "__JS__", "/*__")) for p in part1))

md = (DIST / "中国现代文学作品选-期末练习题-原卷记录.md").read_text(encoding="utf-8")
ok("md: 50 question headings", md.count("\n**") >= 50)
ok("md: answers section", "## 二、参考答案与解析" in md and "### （二）逐题解析" in md)
ok("md: ambiguity flagged", md.count("题目有歧义") >= 1)

print(json.dumps({"file": str(DOCX), "bytes": DOCX.stat().st_size, "passed": len(checks), "paragraphs": len(paragraphs), "tables": len(doc.tables)}, ensure_ascii=False))
(ROOT / "qa" / "docx-validation-report.json").write_text(json.dumps({"ok": True, "checks": checks}, ensure_ascii=False, indent=2), encoding="utf-8")
