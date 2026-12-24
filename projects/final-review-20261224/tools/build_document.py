from __future__ import annotations

import json
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)
BANK = json.loads((ROOT / "src" / "questions.json").read_text(encoding="utf-8"))
META = BANK["meta"]
QUESTIONS = BANK["questions"]

ACCENT = "3F4F8A"
ACCENT_DARK = "2B3768"
INK = "26231F"
MUTED = "6F6A61"
PAPER = "F7F4EE"
LINE = "D9D3C8"
RED = "9A3D32"
GREEN = "2E6A54"
FONT_BODY = "微软雅黑"
FONT_TITLE = "Noto Serif SC"
FONT_SERIF = "宋体"


def rgb(hex_color: str) -> RGBColor:
    return RGBColor.from_string(hex_color)


def set_run_font(run, *, name=FONT_BODY, east_asia=None, size=None, bold=None, color=None, italic=None):
    run.font.name = name
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.rFonts
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    rfonts.set(qn("w:ascii"), name)
    rfonts.set(qn("w:hAnsi"), name)
    rfonts.set(qn("w:eastAsia"), east_asia or name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if italic is not None:
        run.font.italic = italic
    if color:
        run.font.color.rgb = rgb(color)
    return run


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)
    shd.set(qn("w:val"), "clear")


def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for m, v in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        node = tc_mar.find(qn(f"w:{m}"))
        if node is None:
            node = OxmlElement(f"w:{m}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(v))
        node.set(qn("w:type"), "dxa")


def set_cell_border(cell, **kwargs):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_borders = tc_pr.first_child_found_in("w:tcBorders")
    if tc_borders is None:
        tc_borders = OxmlElement("w:tcBorders")
        tc_pr.append(tc_borders)
    for edge in ("top", "left", "bottom", "right"):
        if edge in kwargs:
            edge_data = kwargs.get(edge)
            tag = f"w:{edge}"
            element = tc_borders.find(qn(tag))
            if element is None:
                element = OxmlElement(tag)
                tc_borders.append(element)
            for key in ("sz", "val", "color", "space"):
                if key in edge_data:
                    element.set(qn(f"w:{key}"), str(edge_data[key]))


def set_table_borders(table, color=LINE, sz=4):
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), str(sz))
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)
        borders.append(element)
    tbl_pr.append(borders)


def clear_table_borders(table):
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "nil")
        borders.append(element)
    tbl_pr.append(borders)


def set_col_width(cell, width_cm):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(Cm(width_cm).twips)))
    tc_w.set(qn("w:type"), "dxa")
    cell.width = Cm(width_cm)


def set_table_fixed_layout(table, widths_cm):
    tbl_pr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tbl_pr.append(layout)
    grid = table._tbl.tblGrid
    for i, col in enumerate(grid.gridCol_lst):
        col.w = Cm(widths_cm[i])


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_cant_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    node = OxmlElement("w:cantSplit")
    node.set(qn("w:val"), "true")
    tr_pr.append(node)


def add_bottom_border(paragraph, color=ACCENT, size=8, space=4):
    p = paragraph._p
    p_pr = p.get_or_add_pPr()
    p_bdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), str(space))
    bottom.set(qn("w:color"), color)
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


def add_page_number(paragraph):
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = " PAGE "
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)
    set_run_font(run, size=8.5, color=MUTED)


def add_cell_text(cell, text, *, bold=False, size=9.5, color=INK, align=WD_ALIGN_PARAGRAPH.LEFT, font=FONT_BODY):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.15
    set_run_font(p.add_run(text), name=font, east_asia=font, size=size, bold=bold, color=color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    return p


def add_para(doc_or_cell, text="", *, style=None, before=0, after=0, line=1.3, align=None, keep_next=False, keep_together=False):
    p = doc_or_cell.add_paragraph(style=style) if hasattr(doc_or_cell, "add_paragraph") else doc_or_cell.add_paragraph()
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = line
    p.paragraph_format.keep_with_next = keep_next
    p.paragraph_format.keep_together = keep_together
    if align is not None:
        p.alignment = align
    if text:
        p.add_run(text)
    return p


def make_meta_table(doc):
    rows = [
        ("试卷名称", META["title"]),
        ("考试时间", META["examWindow"]),
        ("题量与满分", "50 题；满分 100 分（单选题 30 题×2 分；填空题 20 题×2 分）"),
        ("记录来源", "学习通桌面端“整卷预览”只读提取；记录日期 " + META["captureDate"]),
    ]
    table = doc.add_table(rows=len(rows), cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    clear_table_borders(table)
    widths = [3.2, 13.4]
    set_table_fixed_layout(table, widths)
    for i, (label, value) in enumerate(rows):
        row = table.rows[i]
        set_cant_split(row)
        c0, c1 = row.cells
        set_col_width(c0, widths[0])
        set_col_width(c1, widths[1])
        set_cell_margins(c0, top=80, bottom=80, left=140, right=100)
        set_cell_margins(c1, top=80, bottom=80, left=120, right=140)
        set_cell_shading(c0, ACCENT)
        set_cell_shading(c1, "F4F1EA")
        add_cell_text(c0, label, bold=True, size=9.5, color="FFFFFF")
        add_cell_text(c1, value, size=9.5, color=INK)
        set_cell_border(c0, bottom={"val": "single", "sz": 6, "color": "F7F4EE"})
        set_cell_border(c1, bottom={"val": "single", "sz": 6, "color": "F7F4EE"})
    return table


def make_callout(doc, title, items, fill=PAPER, border=ACCENT):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    widths = [16.4]
    set_table_fixed_layout(table, widths)
    clear_table_borders(table)
    cell = table.cell(0, 0)
    set_col_width(cell, widths[0])
    set_cell_shading(cell, fill)
    set_cell_margins(cell, top=140, bottom=130, left=220, right=200)
    set_cell_border(cell, left={"val": "single", "sz": 24, "color": border})
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.keep_with_next = True
    set_run_font(p.add_run(title), size=10.5, bold=True, color=border)
    for item in items:
        p = cell.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.3
        p.paragraph_format.left_indent = Cm(0.35)
        p.paragraph_format.first_line_indent = Cm(-0.3)
        set_run_font(p.add_run("· "), size=9.3, bold=True, color=border)
        set_run_font(p.add_run(item), size=9.3, color=INK)
    return table


def add_part_heading(doc, kicker, title, subtitle, new_page=False):
    p = add_para(doc, before=4, after=2, keep_next=True)
    if new_page:
        p.paragraph_format.page_break_before = True
    set_run_font(p.add_run(kicker), size=9.5, bold=True, color=ACCENT)
    p = add_para(doc, before=0, after=4, keep_next=True)
    set_run_font(p.add_run(title), name=FONT_TITLE, east_asia=FONT_TITLE, size=20, bold=True, color=INK)
    p = add_para(doc, before=0, after=10, keep_next=True)
    set_run_font(p.add_run(subtitle), size=9.5, color=MUTED)
    add_bottom_border(p, color=ACCENT, size=10, space=6)


def add_section_label(doc, text):
    p = add_para(doc, before=10, after=4, keep_next=True)
    set_run_font(p.add_run(text), size=12, bold=True, color=ACCENT_DARK)
    return p


def add_question(doc, q):
    p = add_para(doc, before=4.5, after=1, line=1.3, keep_next=True, keep_together=True)
    p.paragraph_format.left_indent = Cm(0.0)
    p.paragraph_format.first_line_indent = Cm(0.0)
    set_run_font(p.add_run(f"{q['number']}. "), size=11, bold=True, color=ACCENT)
    set_run_font(p.add_run(q["stem"]), name=FONT_SERIF, east_asia=FONT_SERIF, size=11, color=INK)
    if q["type"] == "单选题":
        for i, o in enumerate(q["options"]):
            op = add_para(doc, before=0, after=0.6, line=1.2, keep_next=(i < len(q["options"]) - 1), keep_together=True)
            op.paragraph_format.left_indent = Cm(0.82)
            op.paragraph_format.first_line_indent = Cm(-0.48)
            set_run_font(op.add_run(o["label"]), size=10.5, bold=True, color=ACCENT)
            set_run_font(op.add_run("　" + o["text"]), size=10.5, color=INK)
    else:
        p.paragraph_format.keep_with_next = False
        p.paragraph_format.space_after = Pt(3)


def make_answer_grid(doc, rows, columns_per_row=2):
    # rows: list of (label, answer)
    import math

    row_count = math.ceil(len(rows) / columns_per_row)
    cols = columns_per_row * 2
    table = doc.add_table(rows=row_count + 1, cols=cols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table, color=LINE, sz=4)
    widths = []
    for _ in range(columns_per_row):
        widths.extend([1.45, 6.75])
    total = sum(widths)
    scale = min(1.0, 16.4 / total)
    widths = [w * scale for w in widths]
    set_table_fixed_layout(table, widths)
    header = table.rows[0]
    set_repeat_table_header(header)
    set_cant_split(header)
    for c in range(columns_per_row):
        add_cell_text(header.cells[c * 2], "题号", bold=True, size=9.2, color="FFFFFF", align=WD_ALIGN_PARAGRAPH.CENTER)
        add_cell_text(header.cells[c * 2 + 1], "参考答案", bold=True, size=9.2, color="FFFFFF", align=WD_ALIGN_PARAGRAPH.CENTER)
    for cell in header.cells:
        set_cell_shading(cell, ACCENT)
        set_cell_margins(cell, top=75, bottom=75, left=80, right=80)
    for i in range(row_count):
        row = table.rows[i + 1]
        set_cant_split(row)
        for c in range(columns_per_row):
            idx = i + c * row_count
            id_cell = row.cells[c * 2]
            ans_cell = row.cells[c * 2 + 1]
            set_col_width(id_cell, widths[c * 2])
            set_col_width(ans_cell, widths[c * 2 + 1])
            set_cell_margins(id_cell, top=68, bottom=68, left=80, right=80)
            set_cell_margins(ans_cell, top=68, bottom=68, left=110, right=90)
            fill = "F7F4EE" if i % 2 == 0 else "FFFFFF"
            set_cell_shading(id_cell, fill)
            set_cell_shading(ans_cell, fill)
            if idx < len(rows):
                label, answer = rows[idx]
                add_cell_text(id_cell, label, bold=True, size=9.2, color=ACCENT_DARK, align=WD_ALIGN_PARAGRAPH.CENTER)
                add_cell_text(ans_cell, answer, size=9.5, color=INK)
            else:
                add_cell_text(id_cell, "", size=9.2)
                add_cell_text(ans_cell, "", size=9.2)
    return table


def build():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.9)
    sec.bottom_margin = Cm(1.75)
    sec.left_margin = Cm(2.15)
    sec.right_margin = Cm(2.15)
    sec.header_distance = Cm(0.85)
    sec.footer_distance = Cm(0.8)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = FONT_BODY
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = rgb(INK)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), FONT_BODY)
    normal.paragraph_format.line_spacing = 1.35
    normal.paragraph_format.space_after = Pt(0)

    header = sec.header.paragraphs[0]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    set_run_font(header.add_run("学习通 · 整卷预览只读记录 · 2026-12-24"), size=8, color=MUTED)
    add_bottom_border(header, color=LINE, size=4, space=4)

    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_run_font(footer.add_run("中国现代文学作品选 · 期末练习题完整记录　|　第 "), size=8.5, color=MUTED)
    add_page_number(footer)
    set_run_font(footer.add_run(" 页"), size=8.5, color=MUTED)

    # Title block
    p = add_para(doc, before=10, after=4)
    set_run_font(p.add_run("学 习 通 · 期 末 复 习 题 库 · 完 整 记 录"), size=9, bold=True, color=ACCENT)
    p = add_para(doc, before=0, after=0, line=1.15)
    set_run_font(p.add_run("中国现代文学作品选"), name=FONT_TITLE, east_asia=FONT_TITLE, size=27, bold=True, color=INK)
    p = add_para(doc, before=2, after=4, line=1.15)
    set_run_font(p.add_run("练习题（开卷）"), name=FONT_TITLE, east_asia=FONT_TITLE, size=22, bold=True, color=ACCENT)
    p = add_para(doc, before=0, after=12)
    set_run_font(p.add_run("50 道原题逐题存档　·　单选 30 题　·　填空 20 题　·　附参考答案与解析"), size=10, color=MUTED)
    add_bottom_border(p, color=ACCENT, size=18, space=10)

    make_meta_table(doc)
    add_para(doc, "", after=4)
    make_callout(doc, "记录说明", [
        "题面、选项、题号、题型与分值依据学习通桌面端“整卷预览”只读提取；未在考试页面选择答案、填写内容或交卷。",
        "原卷界面自动重复显示的题号“1. 1.”已合并为一个题号；题干及选项首尾多余空白已清理，其余文字与标点原样保留。",
        "填空题第 5 题开头的“70.”为原卷残留编号，为便于与原卷逐题对照，按原样保留。",
        "参考答案已逐题对照学习通“考试详情”结果页公布的标准答案核对，50 题全部一致；第 16 题平台标准答案为 B，但题干表述确有歧义，详见该题解析。",
    ])

    # Part I
    p = add_para(doc, before=18, after=0)
    add_part_heading(doc, "PART 01　原卷题目", "第一部分　原卷题目", "按学习通原卷顺序完整收录：一、单选题 30 题；二、填空题 20 题。")
    add_section_label(doc, "一、单选题（共 30 题，每题 2 分，共 60 分）")
    for q in [x for x in QUESTIONS if x["type"] == "单选题"]:
        add_question(doc, q)
    add_section_label(doc, "二、填空题（共 20 题，每题 2 分，共 40 分）")
    for q in [x for x in QUESTIONS if x["type"] == "填空题"]:
        add_question(doc, q)

    # Part II
    add_part_heading(doc, "PART 02　参考答案与解析", "第二部分　参考答案与解析", "参考答案已对照学习通结果页公布的标准答案核对（50/50 一致）；解析为独立整理，供自测与复盘。", new_page=True)

    add_section_label(doc, "答案速查 · 单选题")
    singles = [x for x in QUESTIONS if x["type"] == "单选题"]
    make_answer_grid(doc, [(str(q["number"]), q["answer"]) for q in singles], columns_per_row=3)
    add_para(doc, "注：第 16 题平台标准答案为 B；C、D 在文学史事实上亦属废名的田园风格小说集，题干表述有歧义，详见逐题解析。", before=3, after=2)
    add_section_label(doc, "答案速查 · 填空题")
    fills = [x for x in QUESTIONS if x["type"] == "填空题"]
    make_answer_grid(doc, [(str(q["number"]), q["answer"]) for q in fills], columns_per_row=2)
    add_para(doc, "注：第 2 题平台标准答案写作“平民的文学”，练习网页同时接受常见写法“平民文学”；对书名号、空格及常见标点自动忽略。", before=3, after=2)

    add_section_label(doc, "逐题解析")
    for q in QUESTIONS:
        p = add_para(doc, before=7, after=1.5, line=1.3, keep_next=True, keep_together=True)
        label = f"单选 {q['number']}" if q["type"] == "单选题" else f"填空 {q['number']}"
        set_run_font(p.add_run(label + "　"), size=10.5, bold=True, color=ACCENT)
        if q["type"] == "单选题":
            right = next(o for o in q["options"] if o["label"] == q["answer"])
            ans_text = f"{q['answer']}．{right['text']}"
        else:
            ans_text = q["answer"]
        set_run_font(p.add_run("参考答案：" + ans_text), size=10.5, bold=True, color=INK)
        if q.get("ambiguous"):
            set_run_font(p.add_run("　［题目有歧义］"), size=9, bold=True, color=RED)
        p = add_para(doc, before=0, after=2, line=1.35, keep_together=True)
        p.paragraph_format.left_indent = Cm(0.0)
        set_run_font(p.add_run("解析："), size=10, bold=True, color=ACCENT_DARK)
        set_run_font(p.add_run(q["explain"]), size=10, color=INK)
        if q.get("note"):
            p = add_para(doc, before=0, after=2, line=1.35, keep_together=True)
            set_run_font(p.add_run("提示："), size=10, bold=True, color=RED)
            set_run_font(p.add_run(q["note"]), size=10, color=INK)

    p = add_para(doc, before=18, after=0, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_bottom_border(p, color=LINE, size=4, space=8)
    p = add_para(doc, before=8, after=0, align=WD_ALIGN_PARAGRAPH.CENTER)
    set_run_font(p.add_run("— 全部 50 题记录完毕 —"), size=9, color=MUTED)

    out = DIST / "中国现代文学作品选-期末练习题-完整题库.docx"
    doc.save(out)
    print(out)

    # Plain-text Markdown mirror for copy / editing.
    md = []
    md.append("# 中国现代文学作品选练习题（开卷）· 完整记录\n")
    md.append(f"> 来源：学习通桌面端“整卷预览”只读提取；记录日期：{META['captureDate']}。  ")
    md.append(f"> 考试时间：{META['examWindow']}；50 题，满分 100 分。\n")
    md.append("## 记录说明\n")
    md.append("- 题面、选项、题号、题型与分值按原卷保留；界面自动重复的题号已合并，首尾多余空白已清理。")
    md.append("- 填空题第 5 题开头的“70.”为原卷残留编号，照原样保留。")
    md.append("- 参考答案已逐题对照学习通“考试详情”结果页公布的标准答案核对，50 题全部一致；解析为独立整理。第 16 题平台标准答案为 B，但题干表述确有歧义，详见解析。\n")
    md.append("## 一、原卷题目\n")
    md.append("### （一）单选题（共 30 题，每题 2 分，共 60 分）\n")
    for q in singles:
        md.append(f"**{q['number']}.** {q['stem']}\n")
        for o in q["options"]:
            md.append(f"- {o['label']}. {o['text']}")
        md.append("")
    md.append("### （二）填空题（共 20 题，每题 2 分，共 40 分）\n")
    for q in fills:
        stem = q["stem"].replace("_", r"\_")
        md.append(f"**{q['number']}.** {stem}\n")
    md.append("## 二、参考答案与解析\n")
    md.append("### （一）答案速查\n")
    md.append("| 单选 | 答案 | 单选 | 答案 | 单选 | 答案 |")
    md.append("|:---:|:---:|:---:|:---:|:---:|:---:|")
    for i in range(10):
        cells = []
        for j in range(3):
            q = singles[i + j * 10]
            cells += [str(q["number"]), q["answer"]]
        md.append("| " + " | ".join(cells) + " |")
    md.append("")
    md.append("| 填空 | 答案 | 填空 | 答案 |")
    md.append("|:---:|:---|:---:|:---|")
    for i in range(10):
        a, b = fills[i], fills[i + 10]
        md.append(f"| {a['number']} | {a['answer']} | {b['number']} | {b['answer']} |")
    md.append("\n> 单选第 16 题：平台标准答案 B；C、D 在文学史事实上亦符合，题干表述有歧义。填空第 2 题：平台标准答案为“平民的文学”，练习同时接受常见写法“平民文学”。\n")
    md.append("### （二）逐题解析\n")
    for q in QUESTIONS:
        label = f"单选 {q['number']}" if q["type"] == "单选题" else f"填空 {q['number']}"
        md.append(f"#### {label}\n")
        if q["type"] == "单选题":
            right = next(o for o in q["options"] if o["label"] == q["answer"])
            ans_text = f"{q['answer']}．{right['text']}"
        else:
            ans_text = q["answer"]
        suffix = "（题目有歧义）" if q.get("ambiguous") else ""
        md.append(f"**参考答案：** {ans_text}{suffix}\n")
        md.append(f"**解析：** {q['explain']}\n")
        if q.get("note"):
            md.append(f"**提示：** {q['note']}\n")
    mdp = DIST / "中国现代文学作品选-期末练习题-原卷记录.md"
    mdp.write_text("\n".join(md) + "\n", encoding="utf-8")
    print(mdp)


if __name__ == "__main__":
    build()
