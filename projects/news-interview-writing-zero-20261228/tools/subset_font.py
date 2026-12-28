# -*- coding: utf-8 -*-
"""Subset the local Noto Serif SC variable font to glyphs used by the study app."""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC_FONT = Path(r"C:\Users\LuoYun\.dsh\skills\lead-media-edit\assets\fonts\NotoSerifSC-VF.ttf")
OUT = ROOT / "assets" / "JHSong-subset.ttf"
OUT.parent.mkdir(parents=True, exist_ok=True)

chars = set()
for name in ["index.html", "styles.css", "data.js", "quiz.js", "expand-full.js", "expand.js", "ui.js", "update-20261228.js", "update-20261228-extra.js", "app.js"]:
    path = ROOT / "src" / name
    if path.exists():
        chars.update(path.read_text(encoding="utf-8"))
chars.update(" 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:;!?()[]{}<>+-=/%&'\"")
# Common punctuation/characters assembled dynamically at runtime.
chars.update("第张题道个条轮次已认想再看有印象未读打开卡片回到首页继续下一上一全部随机错题结果良好")
text = "".join(sorted(c for c in chars if ord(c) >= 32))

font = TTFont(str(SRC_FONT))
options = subset.Options()
options.layout_features = ["*"]
options.name_IDs = ["*"]
options.name_legacy = True
options.notdef_outline = True
options.recommended_glyphs = True
options.drop_tables += ["DSIG"]
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=text)
subsetter.subset(font)
font.save(str(OUT))
print({"output": str(OUT), "bytes": OUT.stat().st_size, "unique_chars": len(set(text)), "tables": len(font.keys())})
