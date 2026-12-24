const fs = require('fs');
const path = require('path');

const archive = process.argv[2] || 'E:/software/XXT/cxstudy/latest/resources/app.asar';
const prefix = process.argv[3] || '';
const fd = fs.openSync(archive, 'r');
const head = Buffer.alloc(16);
fs.readSync(fd, head, 0, 16, 0);
const headerSize = head.readUInt32LE(4);
const jsonSize = head.readUInt32LE(12);
const json = Buffer.alloc(jsonSize);
fs.readSync(fd, json, 0, jsonSize, 16);
const tree = JSON.parse(json.toString('utf8'));

function walk(node, base) {
  for (const [name, item] of Object.entries(node.files || {})) {
    const key = base + name;
    if (item.files) {
      if (!prefix || key.startsWith(prefix) || prefix.startsWith(key + '/')) {
        if (!prefix || key.split('/').length <= prefix.split('/').length + 1) console.log('[dir] ' + key + '/');
      }
      walk(item, key + '/');
    } else if (!prefix || key.startsWith(prefix)) {
      console.log(String(item.size).padStart(10) + '  ' + key);
    }
  }
}
walk(tree, '');
