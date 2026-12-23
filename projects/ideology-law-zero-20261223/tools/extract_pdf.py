# -*- coding: utf-8 -*-
"""Extract a PDF into page-marked text. Usage: script PDF OUT_DIR"""
import json, sys
from pathlib import Path
import fitz

sys.stdout.reconfigure(errors="replace")
src = Path(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
doc = fitz.open(src)
pages = []
lines = []
for i, page in enumerate(doc):
    text = page.get_text("text")
    pages.append({"page": i + 1, "chars": len(text), "text": text})
    lines.append("\n" + "=" * 24 + " PAGE %d " % (i + 1) + "=" * 24)
    lines.extend(text.splitlines())
(out / "pages.json").write_text(json.dumps(pages, ensure_ascii=False, indent=2), encoding="utf-8")
(out / "pdf_text.txt").write_text("\n".join(lines), encoding="utf-8")
summary = {"pages": len(pages), "chars": sum(p["chars"] for p in pages), "min_page_chars": min(p["chars"] for p in pages), "max_page_chars": max(p["chars"] for p in pages), "empty_pages": [p["page"] for p in pages if not p["text"].strip()], "toc": doc.get_toc(), "metadata": doc.metadata}
(out / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=2))
