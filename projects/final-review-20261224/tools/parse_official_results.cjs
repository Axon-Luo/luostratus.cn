const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const lines = fs.readFileSync(path.join(root, 'work', 'result_document_text.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
const singles = [];
const fills = [];
let section = null;
let current = null;
let capture = null;

function finish() {
  if (!current) return;
  if (current.type === 'single') {
    if (!current.answer) throw new Error('Missing single answer for ' + current.number);
    singles.push(current);
  } else {
    if (!current.answer && current.answerParts && current.answerParts.length) current.answer = current.answerParts.join('');
    if (!current.answer) throw new Error('Missing fill answer for ' + current.number);
    current.answer = current.answerParts.join('');
    delete current.answerParts;
    fills.push(current);
  }
  current = null;
}

for (const raw of lines) {
  let m = raw.match(/^一\. 单选题/);
  if (m) { finish(); section = 'single'; continue; }
  m = raw.match(/^二\. 填空题（共 20 题/);
  if (m) { finish(); section = 'fill'; continue; }
  m = raw.match(/^(\d+)\. \((单选题|填空题), 2\.0 分\)$/);
  if (m) {
    finish();
    current = { number: Number(m[1]), type: m[2] === '填空题' ? 'fill' : 'single', stem: '', options: [], answer: '' };
    capture = 'stem';
    continue;
  }
  if (!current || section === null) continue;
  if (/^[A-D]\.$/.test(raw)) { capture = raw[0]; continue; }
  if (raw === '我的答案:' || raw === '我的答案：') { capture = 'myanswer'; continue; }
  if (raw.startsWith('正确答案:') || raw.startsWith('正确答案：')) {
    const inline = raw.replace(/^正确答案[:：]\s*/, '');
    if (inline) current.answer = inline;
    capture = current.type === 'single' ? 'done' : 'fillanswer';
    if (current.type === 'fill') current.answerParts = [];
    continue;
  }
  if (raw === '0.0分' || raw === 'AI讲解' || raw === '￼' || raw === '(1)') {
    if (current.type === 'fill' && capture === 'fillanswer' && raw === '￼' && current.answerParts.length) {
      // End of the first (and only) blank.
      capture = 'done';
    }
    continue;
  }
  if (capture === 'stem') { current.stem = raw; capture = 'afterstem'; continue; }
  if (['A', 'B', 'C', 'D'].includes(capture)) {
    current.options.push({ label: capture, text: raw });
    capture = 'afteroption';
    continue;
  }
  if (capture === 'fillanswer') {
    if (!current.answerParts.includes(raw)) current.answerParts.push(raw);
    continue;
  }
  if (/^三\.|^四\.|^智能分析|^0\.0 分$|^一\. 单选题（60\.0 分）/.test(raw)) {
    finish();
    section = null;
  }
}
finish();

if (singles.length !== 30 || fills.length !== 20) throw new Error(`Unexpected counts: single=${singles.length}, fill=${fills.length}`);

const bank = JSON.parse(fs.readFileSync(path.join(root, 'src', 'questions.json'), 'utf8'));
const mismatches = [];
for (const q of bank.questions) {
  const official = q.type === '单选题' ? singles.find(x => x.number === q.number) : fills.find(x => x.number === q.number);
  const ours = q.accepted;
  if (!ours.includes(official.answer)) mismatches.push({ id: q.id, ourPrimary: q.answer, ourAccepted: ours, official: official.answer, stem: official.stem });
}
const out = {
  source: '学习通桌面端“考试详情”结果页只读提取；该页面由外部交互进入，原记录环节未提交。',
  observedAt: new Date().toISOString(),
  observedTotalScore: '0.0',
  answers: { single: singles.map(x => ({ number: x.number, answer: x.answer })), fill: fills.map(x => ({ number: x.number, answer: x.answer })) },
  compare: { mismatches, exactMatchCount: bank.questions.filter(q => { const o = q.type === '单选题' ? singles.find(x => x.number === q.number) : fills.find(x => x.number === q.number); return q.answer === o.answer; }).length }
};
fs.writeFileSync(path.join(root, 'work', 'official_answers.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(out, null, 2));
