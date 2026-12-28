# -*- coding: utf-8 -*-
"""Compare ordered DOCX blocks and report inserted/deleted/changed blocks."""
import json, re, sys, difflib
from pathlib import Path
root = Path(__file__).resolve().parent
sys.stdout.reconfigure(errors='replace')
def load(name):
    blocks = json.loads((root / name / 'blocks.json').read_text(encoding='utf-8'))
    return blocks
def plain(b):
    if b['type'] == 'paragraph':
        return re.sub(r'\s+', '', b.get('text', ''))
    rows = b.get('rows', [])
    return 'TABLE:' + '|'.join('||'.join(re.sub(r'\s+', '', c) for c in r) for r in rows)
def colored(b):
    if b['type'] == 'paragraph':
        return b.get('text', '') or ('[图片]' if b.get('drawings') or b.get('pics') else '[空白]')
    rows = b.get('rows', [])
    return 'TABLE ' + str(len(rows)) + 'x' + str(max((len(r) for r in rows), default=0)) + ' | ' + ' / '.join(' | '.join(r) for r in rows[:3])
old, new = load('old'), load('new')
a, b = [plain(x) for x in old], [plain(x) for x in new]
sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
out = []
out.append('OLD blocks=%d, NEW blocks=%d' % (len(old), len(new)))
counts = {'equal': 0, 'insert': 0, 'delete': 0, 'replace': 0}
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    counts[tag] += 1
    if tag == 'equal':
        continue
    out.append('\n===== %s OLD[%d:%d] NEW[%d:%d] =====' % (tag.upper(), i1, i2, j1, j2))
    if tag in ('delete', 'replace'):
        out.append('--- OLD ---')
        for i in range(i1, i2):
            out.append('[%04d] %s' % (i, colored(old[i])))
    if tag in ('insert', 'replace'):
        out.append('+++ NEW +++')
        for j in range(j1, j2):
            out.append('[%04d] %s' % (j, colored(new[j])))
(root / 'diff_blocks.txt').write_text('\n'.join(out), encoding='utf-8')
print('counts', counts)
print('wrote', root / 'diff_blocks.txt', 'lines', len(out))
# heading-like new lines and changed-section summary
heads = []
for j, b in enumerate(new):
    if b['type'] == 'paragraph':
        t = b.get('text', '').strip()
        if t and (re.match(r'^(\d+\.\d+|2\.\d+|第[一二三四五六七八九十]+章|\d+\.\s|【|附录|课后习题)', t) or re.search(r'(名词解释|简答题|论述题|材料分析|选择题)｜', t)):
            heads.append((j, t))
(root / 'new_headings.txt').write_text('\n'.join('%04d %s' % x for x in heads), encoding='utf-8')
print('headings', len(heads))
