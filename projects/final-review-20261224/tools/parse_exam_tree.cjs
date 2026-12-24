const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const raw = fs.readFileSync(path.join(root, 'work', 'exam_tree_raw.txt'), 'utf8');
const DOC = '3998906/4/16/17/';
// The app overlays a repeated name + 12-digit student-number watermark; keep only real nodes.
const lines = raw.split(/\r?\n/).filter(l => l.includes(DOC) && !/20\d{10}/.test(l));

function unquote(s) {
  return JSON.parse('"' + s + '"');
}

function nodeInfo(line) {
  let m = line.match(/^\s*- \[([^\]]+)\] RadioButton selected=(true|false) valueWritable=true "((?:\\.|[^"\\])*)" = "(?:\\.|[^"\\])*"/);
  if (m) return { kind: 'radio', selected: m[2] === 'true', value: unquote(m[3]).trim() };
  m = line.match(/^\s*- \[([^\]]+)\] Text(?: selectionWritable=true)? "((?:\\.|[^"\\])*)"(?: = | patterns)/);
  if (m) return { kind: 'text', value: unquote(m[2]) };
  m = line.match(/^\s*- \[([^\]]+)\] Group "((?:\\.|[^"\\])*)" patterns=/);
  if (m) return { kind: 'group', value: unquote(m[2]) };
  return null;
}

const questions = [];
let section = null;
let current = null;
for (const line of lines) {
  const n = nodeInfo(line);
  if (!n) continue;
  if (n.kind === 'text' && /^[一二三四五六七八九十]+、\s*(单选题|填空题)/.test(n.value)) {
    section = n.value.match(/(单选题|填空题)/)[1];
    continue;
  }
  if (n.kind === 'text' && section) {
    const q = n.value.match(/^(\d+)\. \d+\. \((单选题|填空题), 2\.0分\) 标记\s?(.*)$/s);
    if (q) {
      current = { number: Number(q[1]), type: q[2], section, stem: q[3].trim(), options: [] };
      questions.push(current);
      continue;
    }
  }
  if (n.kind === 'radio' && current) {
    const m = n.value.match(/^([A-D])\s+(.+)$/s);
    if (!m) throw new Error('Unexpected option: ' + JSON.stringify(n.value));
    current.options.push({ label: m[1], text: m[2].trim(), selected: n.selected });
  }
}

for (const q of questions) {
  if (q.type === '单选题' && q.options.length !== 4) throw new Error(`Q${q.number} options=${q.options.length}`);
  if (q.type === '填空题' && q.options.length !== 0) throw new Error(`Fill Q${q.number} has options`);
}

const byType = t => questions.filter(q => q.type === t).map(q => q.number);
const summary = {
  total: questions.length,
  single: byType('单选题').length,
  fill: byType('填空题').length,
  singleNumbers: byType('单选题'),
  fillNumbers: byType('填空题'),
  anySelectedRadios: questions.some(q => q.options.some(o => o.selected)),
  blankMarkers: questions.filter(q => q.type === '填空题').map(q => ({ number: q.number, blanks: (q.stem.match(/_+/g) || []).length })),
};

fs.writeFileSync(path.join(root, 'work', 'exam_parsed.json'), JSON.stringify({ meta: {
  title: '中国现代文学作品选练习题（开卷）',
  total: 50, score: 100, examWindow: '2026-12-24 09:11 至 2026-12-31 09:11',
  sections: [{ type: '单选题', count: 30, pointsEach: 2, pointsTotal: 60 }, { type: '填空题', count: 20, pointsEach: 2, pointsTotal: 40 }],
  capturedFrom: '学习通桌面端 · 整卷预览 · 可访问性树只读提取',
  captureDate: '2026-12-24',
}, questions }, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(summary, null, 2));

for (const q of questions) {
  console.log(`\n[${q.type} ${q.number}] ${q.stem}`);
  for (const o of q.options) console.log(`  ${o.label}. ${o.text}${o.selected ? '  *** SELECTED' : ''}`);
}
