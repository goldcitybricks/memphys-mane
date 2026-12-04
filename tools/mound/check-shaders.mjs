// Guards the GLSL in src/ against NaN. One NaN pixel in the desktop's HDR picture is spread by the bloom blur into a
// black block across the screen (the black sky looking east after PR 120). Two rules, checked on every build:
//  - smoothstep(a, b, x) needs a < b (a reversed one is undefined in GLSL; write 1.0 - smoothstep(b, a, x))
//  - pow(x, y) needs x >= 0 that the code can see: wrap it in max(...), clamp(...) or abs(...), or use a literal
// Run: node tools/mound/check-shaders.mjs (part of npm run build)
import fs from 'node:fs';
import path from 'node:path';

const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.ts$/.test(f.name)) files.push(p); } })('src');
const bad = [];
const SAFE = /^\s*(max|clamp|abs)\s*\(|^\s*-?\d+(\.\d*)?\s*$/;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const line = (i) => src.slice(0, i).split('\n').length;
  for (const m of src.matchAll(/smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g)) {
    if (Number(m[1]) >= Number(m[2])) bad.push(`${f}:${line(m.index)} reversed ${m[0]}`);
  }
  for (const m of src.matchAll(/(^|[^.\w])pow\(/g)) {
    // the first argument, up to its top-level comma
    let i = m.index + m[0].length, depth = 0, a = '';
    for (; i < src.length; i++) { const c = src[i]; if (c === '(') depth++; else if (c === ')') { if (depth === 0) break; depth--; } else if (c === ',' && depth === 0) break; a += c; }
    if (!SAFE.test(a)) bad.push(`${f}:${line(m.index)} pow(${a.trim()}, ...) may get a negative base`);
  }
}
if (bad.length) { console.error('GLSL NaN risks:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log(`shaders ok (${files.length} files)`);
