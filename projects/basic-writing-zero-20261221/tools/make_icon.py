# -*- coding: utf-8 -*-
"""Create an inline-ready home-screen icon for the mobile single-file app."""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "apple-touch-icon.png"
OUT.parent.mkdir(parents=True, exist_ok=True)
FONT = Path(r"C:\Users\LuoYun\.dsh\skills\lead-knowledge-animation\assets\fonts\SourceHanSerifSC-Bold.otf")

SIZE = 180
ICON_BG = os.environ.get("ICON_BG", "#ae3d2b")
ICON_BAND = os.environ.get("ICON_BAND", "#d3ab6b")
ICON_TEXT = os.environ.get("ICON_TEXT", "闻史")
img = Image.new("RGB", (SIZE, SIZE), ICON_BG)
draw = ImageDraw.Draw(img)
# subtle paper inner frame and corner accents
draw.rounded_rectangle((13, 13, SIZE - 13, SIZE - 13), radius=10, outline="#f6e8d6", width=2)
draw.rectangle((0, 0, SIZE, 9), fill="#211f1a")
draw.rectangle((0, SIZE - 9, SIZE, SIZE), fill=ICON_BAND)
font = ImageFont.truetype(str(FONT), 73)
text = ICON_TEXT
bbox = draw.textbbox((0, 0), text, font=font)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
draw.text(((SIZE - tw) / 2 - bbox[0], (SIZE - th) / 2 - bbox[1] - 2), text, font=font, fill="#fff8ed")
img.save(OUT, "PNG", optimize=True)
print({"output": str(OUT), "bytes": OUT.stat().st_size, "size": [SIZE, SIZE]})
