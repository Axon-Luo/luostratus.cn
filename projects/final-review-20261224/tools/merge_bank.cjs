const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const parsed = JSON.parse(fs.readFileSync(path.join(root, 'work', 'exam_parsed.json'), 'utf8'));
const key = JSON.parse(fs.readFileSync(path.join(root, 'src', 'answer_key.json'), 'utf8'));

const questions = parsed.questions.map(q => {
  const id = (q.type === '单选题' ? 'S' : 'F') + String(q.number).padStart(2, '0');
  const a = key[id];
  if (!a) throw new Error('Missing answer key: ' + id);
  const base = {
    id,
    type: q.type,
    number: q.number,
    points: 2,
    stem: q.stem,
  };
  if (q.type === '单选题') {
    base.options = q.options.map(o => ({ label: o.label, text: o.text }));
    base.answer = a.answer;
    base.accepted = [...new Set(a.accepted || [a.answer])];
  } else {
    base.answer = a.answer;
    base.accepted = [...new Set(a.accepted || [a.answer])];
  }
  base.explain = a.explain;
  if (a.ambiguous) base.ambiguous = true;
  if (a.note) base.note = a.note;
  return base;
});

const usedIds = new Set(questions.map(q => q.id));
const extraKeys = Object.keys(key).filter(k => !usedIds.has(k));
if (extraKeys.length) throw new Error('Unused answer keys: ' + extraKeys.join(', '));
if (questions.length !== 50) throw new Error('Expected 50 questions, got ' + questions.length);
if (questions.filter(q => q.type === '单选题' && q.options.length !== 4).length) throw new Error('Bad single choice');
if (questions.filter(q => q.type === '填空题' && !q.stem.includes('_')).length) throw new Error('Fill question with no blank');

const bank = {
  meta: {
    ...parsed.meta,
    answerNote: '参考答案已逐题对照学习通“考试详情”结果页公布的标准答案核对：50/50 题与平台标准答案一致。单选第16题平台标准答案为B，但题干表述确有歧义，解析中已注明；填空第2题平台标准答案写作“平民的文学”，练习同时接受常见写法“平民文学”。解析为独立整理。',
    captureNote: '题面、选项、题号、题型、分值与卷面显示的“70.”编号残留均按原卷保留；仅去除界面自动重复的题号和首尾多余空白。',
  },
  questions,
};
fs.writeFileSync(path.join(root, 'src', 'questions.json'), JSON.stringify(bank, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ total: questions.length, single: questions.filter(q => q.type === '单选题').length, fill: questions.filter(q => q.type === '填空题').length, ambiguous: questions.filter(q => q.ambiguous).map(q => q.id), out: path.join(root, 'src', 'questions.json') }));
