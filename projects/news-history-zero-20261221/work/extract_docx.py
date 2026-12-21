# -*- coding: utf-8 -*-
"""Read the source DOCX in document order without changing it."""
import json
import sys
from pathlib import Path
from docx import Document
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

sys.stdout.reconfigure(errors="replace")
SRC = Path(r"E:\download\中国新闻史 · 期末复习知识点.docx")
OUT = Path(__file__).resolve().parent
OUT.mkdir(parents=True, exist_ok=True)

doc = Document(SRC)
blocks = []
for child in doc.element.body.iterchildren():
    if child.tag == qn("w:p"):
        p = Paragraph(child, doc)
        text = p.text.strip()
        # detect inline drawings and breaks
        drawings = len(child.findall(".//" + qn("w:drawing")))
        pics = len(child.findall(".//" + qn("w:pict")))
        if text or drawings or pics:
            blocks.append({
                "type": "paragraph",
                "style": p.style.name if p.style is not None else "",
                "text": text,
                "drawings": drawings,
                "pics": pics,
            })
    elif child.tag == qn("w:tbl"):
        table = Table(child, doc)
        rows = []
        for r in table.rows:
            rows.append([c.text.strip().replace("\n", " / ") for c in r.cells])
        blocks.append({"type": "table", "rows": rows})

# document statistics
styles = {}
for b in blocks:
    if b["type"] == "paragraph":
        styles[b["style"]] = styles.get(b["style"], 0) + 1

(OUT / "blocks.json").write_text(json.dumps(blocks, ensure_ascii=False, indent=2), encoding="utf-8")
lines = []
for i, b in enumerate(blocks):
    if b["type"] == "paragraph":
        flags = ""
        if b["drawings"] or b["pics"]:
            flags += f" [drawings={b['drawings']} pics={b['pics']}]"
        lines.append(f"{i:04d} <{b['style']}>{flags} {b['text']}")
    else:
        lines.append(f"{i:04d} <TABLE {len(b['rows'])}x{max(len(r) for r in b['rows'])}>")
        for r in b["rows"]:
            lines.append("     | " + " | ".join(r))
(OUT / "document_text.txt").write_text("\n".join(lines), encoding="utf-8")
summary = {
    "paragraphs": sum(1 for b in blocks if b["type"] == "paragraph"),
    "tables": sum(1 for b in blocks if b["type"] == "table"),
    "drawings": sum(b.get("drawings", 0) + b.get("pics", 0) for b in blocks),
    "styles": styles,
    "images": len(doc.inline_shapes),
    "sections": len(doc.sections),
    "characters": sum(len(b.get("text", "")) for b in blocks),
    "blocks": len(blocks),
}
(OUT / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=2))
