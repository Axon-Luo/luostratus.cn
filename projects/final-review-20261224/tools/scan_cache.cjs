const fs = require('fs');
const path = require('path');
const root = 'C:/Users/LuoYun/AppData/Roaming/cxstudy';
const terms = process.argv.slice(2);

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else {
      let b;
      try { b = fs.readFileSync(p); } catch { continue; }
      for (const term of terms) {
        const txt = b.toString('utf8');
        const i = txt.indexOf(term);
        if (i >= 0) {
          console.log('\n=== ' + p + ' [' + term + '] offset ' + i);
          console.log(txt.slice(Math.max(0, i - 300), i + 500).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '.'));
        }
      }
    }
  }
}
walk(path.join(root, 'Cache'));
