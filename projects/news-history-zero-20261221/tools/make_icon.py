# -*- coding: utf-8 -*-
"""Create an inline-ready home-screen icon for the mobile single-file app."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "apple-touch-icon.png"
OUT.parent.mkdir(parents=True, exist_ok=True)
FONT = Path(r"C:\Users\LuoYun\.dsh\skills\lead-knowledge-animation\assets\fonts\SourceHanSerifSC-Bold.otf")

SIZE = 180
img = Image.new("RGB", (SIZE, SIZE), "#ae3d2b")
draw = ImageDraw.Draw(img)
# subtle paper inner frame and corner accents
draw.rounded_rectangle((13, 13, SIZE - 13, SIZE - 13), radius=10, outline="#f6e8d6", width=2)
draw.rectangle((0, 0, SIZE, 9), fill="#211f1a")
draw.rectangle((0, SIZE - 9, SIZE, SIZE), fill="#d3ab6b")
font = ImageFont.truetype(str(FONT), 73)
text = "闻史"
bbox = draw.textbbox((0, 0), text, font=font)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
draw.text(((SIZE - tw) / 2 - bbox[0], (SIZE - th) / 2 - bbox[1] - 2), text, font=font, fill="#fff8ed")
img.save(OUT, "PNG", optimize=True)
print({"output": str(OUT), "bytes": OUT.stat().st_size, "size": [SIZE, SIZE]})
