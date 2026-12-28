import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

let template = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(src, 'styles.css'), 'utf8');
const data = fs.readFileSync(path.join(src, 'data.js'), 'utf8');
const quiz = fs.readFileSync(path.join(src, 'quiz.js'), 'utf8');
const expandFullPath = path.join(src, 'expand-full.js');
const expandFull = fs.existsSync(expandFullPath) ? fs.readFileSync(expandFullPath, 'utf8') : '';
const expandPath = path.join(src, 'expand.js');
const expand = fs.existsSync(expandPath) ? fs.readFileSync(expandPath, 'utf8') : '';
const uiPath = path.join(src, 'ui.js');
const ui = fs.existsSync(uiPath) ? fs.readFileSync(uiPath, 'utf8') : '';
const updatePath = path.join(src, 'update-20261228.js');
const update = fs.existsSync(updatePath) ? fs.readFileSync(updatePath, 'utf8') : '';
const extraUpdatePath = path.join(src, 'update-20261228-extra.js');
const extraUpdate = fs.existsSync(extraUpdatePath) ? fs.readFileSync(extraUpdatePath, 'utf8') : '';
const app = fs.readFileSync(path.join(src, 'app.js'), 'utf8');
const fontPath = path.join(root, 'assets', 'JHSong-subset.ttf');

let fontFace = '/* 使用系统宋体回退。 */';
if (fs.existsSync(fontPath)) {
  const fontBase64 = fs.readFileSync(fontPath).toString('base64');
  fontFace = [
    '@font-face {',
    "  font-family: 'JH Serif';",
    '  src: url(data:font/ttf;base64,' + fontBase64 + ") format('truetype');",
    '  font-weight: 200 900;',
    '  font-style: normal;',
    '  font-display: swap;',
    '}'
  ].join('\n');
}

const themeCss = fs.readFileSync(path.join(src, 'theme.css'), 'utf8');
const safeCss = (css + '\n' + themeCss).replace('/*__FONT_FACE__*/', () => fontFace);
const safeData = (data + '\n' + quiz + '\n' + expandFull + '\n' + expand + '\n' + update + '\n' + extraUpdate + '\n' + ui).replace(/<\/script/gi, '<\\/script');
const themeJs = fs.readFileSync(path.join(src, 'theme.js'), 'utf8');
const safeApp = (app + '\n' + themeJs).replace(/<\/script/gi, '<\\/script');
const iconPath = path.join(root, 'assets', 'apple-touch-icon.png');
const appleIconTag = fs.existsSync(iconPath)
  ? '<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,' + fs.readFileSync(iconPath).toString('base64') + '">'
  : '';

const themeHead = fs.readFileSync(path.join(src, 'theme-head.js'), 'utf8');
template = template.replace('</head>', '<script>\n' + themeHead.replace(/<\/script/gi, '<\\/script') + '\n</script>\n</head>');

let html = template
  .replace('<!--__APPLE_ICON__-->', () => appleIconTag)
  .replace('/*__CSS__*/', () => safeCss)
  .replace('/*__DATA__*/', () => safeData)
  .replace('/*__APP__*/', () => safeApp);

const outName = process.env.OUT_NAME || '新闻采访与写作-零基础会采会写-全面版-全文覆盖增强版.html';
const outPath = path.join(dist, outName);
fs.writeFileSync(outPath, html, 'utf8');
const stat = fs.statSync(outPath);
console.log(JSON.stringify({ out: outPath, bytes: stat.size, fontEmbedded: fs.existsSync(fontPath), homeScreenIcon: fs.existsSync(iconPath) }, null, 2));
