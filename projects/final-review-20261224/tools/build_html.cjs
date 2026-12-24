const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

const template = fs.readFileSync(path.join(src, 'index.template.html'), 'utf8');
const css = fs.readFileSync(path.join(src, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(src, 'app.js'), 'utf8');
const bank = JSON.parse(fs.readFileSync(path.join(src, 'questions.json'), 'utf8'));
const data = JSON.stringify(bank).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

if (!template.includes('/*__CSS__*/') || !template.includes('/*__DATA__*/') || !template.includes('/*__JS__*/')) {
  throw new Error('Template placeholders missing');
}

// Function replacers avoid treating $ sequences in the inserted code as replacement patterns.
let html = template.replace('/*__CSS__*/', () => css);
html = html.replace('/*__DATA__*/', () => data);
html = html.replace('/*__JS__*/', () => js);

const out = path.join(dist, '中国现代文学作品选-期末练习题-自由选题练习.html');
fs.writeFileSync(out, html, 'utf8');
fs.copyFileSync(path.join(src, 'questions.json'), path.join(dist, '中国现代文学作品选-期末练习题-题库数据.json'));

const remaining = html.match(/\/\*__(?:CSS|DATA|JS)__\*\//g);
if (remaining) throw new Error('Unreplaced placeholder: ' + remaining.join(', '));
console.log(JSON.stringify({
  out,
  bytes: Buffer.byteLength(html, 'utf8'),
  questions: bank.questions.length,
  externalHttpRefs: (html.match(/https?:\/\//g) || []).length,
  placeholdersLeft: 0
}, null, 2));
