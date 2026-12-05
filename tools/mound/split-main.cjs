// One-off mechanical splitter for src/mound/main.ts (kept for the record and to re-run on a fresh main.ts).
// It moves runs of `// ---------- ` sections out of boot() into src/mound/game/<file>.ts as install(W) functions.
// Anything shared between main.ts and a moved file goes through one context object wld (src/mound/game/ctx.ts):
//   - a `let` shared across files becomes wld.name everywhere (reads and writes stay live);
//   - a const/function used from another file is published as wld.name = name and read as wld.name there.
// Usage: node tools/mound/split-main.cjs   (rewrites main.ts, writes game/*.ts)
const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const MAIN = path.join(ROOT, 'src/mound/main.ts');
const GAME = path.join(ROOT, 'src/mound/game');

// [file, first header line text (prefix), description]: each group runs to the next group's first header (or KEEP)
const GROUPS = [
  ['pit', "Mane, the cars, the people at the Pit"],
  null, // keep in main from 'feel on foot'
  ['step', 'Unique Stunt Jumps'], // step(): every *Step each frame, stunt slow motion
  ['gates', 'the Splashgates'],
  ['weather', 'day, night and weather'],
  ['pickups', 'pickups: MEMPHYS Water cans'],
  ['busted', 'HEAT: soak too much'],
  ['shops', 'the clothier on Beale'],
  ['bigmap', 'the full-city map'],
  ['rides', 'stunt ramps: hit one fast'],
  ['aircraft', 'the sky: the Parcel Heavy'],
  ['skymane', 'the Skymane'],
  ['trains', 'freight trains on the real map'],
  ['knockout', 'knocked out cold'],
  ['gear', 'the blaster wheel'],
  ['melee', 'hands: punches'],
  ['aim', 'aim mode (GTA style)'],
  ['trafficfx', 'tires and windshields in traffic'],
  ['carjack', "cars: Big Blue, parked cars"],
  ['street', 'knocked-over signs'],
  ['driving', 'fn:wreckStep'], // driveCar and the shots from a car
  ['damage', 'crash feel: a beat of hit-stop'],
  null, // keep in main from 'camera: behind Mane'
];
const KEEP_AT = { 1: 'feel on foot', 22: 'camera: behind Mane' };

const cfg = ts.getParsedCommandLineOfConfigFile(path.join(ROOT, 'tsconfig.json'), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: (d) => { throw new Error(String(d.messageText)); } });
const prog = ts.createProgram(cfg.fileNames, cfg.options);
const ch = prog.getTypeChecker();
const sf = prog.getSourceFile(MAIN);
const src = sf.text;
const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line;
let boot; sf.forEachChild((n) => { if (ts.isFunctionDeclaration(n) && n.name?.text === 'boot') boot = n; });
const stmts = [...boot.body.statements];

// section header positions (line index, 0-based) -> group index
const lines = src.split('\n');
const lineStart = []; { let p = 0; for (const l of lines) { lineStart.push(p); p += l.length + 1; } }
const heads = []; lines.forEach((l, i) => { const m = l.match(/^  \/\/ ---------- (.*)/); if (m) heads.push({ line: i, text: m[1] }); });

const groupStarts = GROUPS.map((g, gi) => { const want = g ? g[1] : KEEP_AT[gi];
  if (want.startsWith('fn:')) { let i = lines.findIndex((l) => l.startsWith('  function ' + want.slice(3) + '(')); if (i < 0) throw new Error('no ' + want); while (lines[i - 1].startsWith('  //')) i--; return i; }
  const h = heads.find((q) => q.text.startsWith(want)); if (!h) throw new Error('no header ' + want); return h.line; });
for (let i = 1; i < groupStarts.length; i++) if (groupStarts[i] <= groupStarts[i - 1]) throw new Error('groups out of order at ' + i);
const unitOfLine = (line) => { let u = 'main'; for (let gi = 0; gi < GROUPS.length; gi++) if (line >= groupStarts[gi]) u = GROUPS[gi] ? GROUPS[gi][0] : 'main'; return u; };
// a statement belongs to the unit of its first line (its leading comments go with it)
const unitOfStmt = (s) => unitOfLine(lineOf(s.getStart()));

// top-level declarations in boot
const decls = new Map(); // symbol -> { name, kind, unit, stmt, declNode }
const typeDecls = [];
for (const s of stmts) {
  const unit = unitOfStmt(s);
  const add = (nameNode, kind) => { const sym = ch.getSymbolAtLocation(nameNode); if (sym) decls.set(sym, { name: nameNode.text, kind, unit, stmt: s, node: nameNode }); };
  if (ts.isFunctionDeclaration(s) && s.name) add(s.name, 'func');
  else if (ts.isClassDeclaration(s) && s.name) add(s.name, 'const');
  else if (ts.isVariableStatement(s)) {
    const isConst = !!(s.declarationList.flags & ts.NodeFlags.Const);
    for (const d of s.declarationList.declarations) { const walk = (b) => { if (ts.isIdentifier(b)) add(b, isConst ? 'const' : 'let'); else if (b.elements) b.elements.forEach((e) => { if (!ts.isOmittedExpression(e)) walk(e.name); }); }; walk(d.name); }
  } else if (ts.isTypeAliasDeclaration(s) || ts.isInterfaceDeclaration(s)) typeDecls.push(s);
}
// a boot-local type can be lifted only if it names no boot-local value (typeof services) and no unliftable type
{ let changed = true; const bad = new Set();
  const usesOf = (t) => { const out = []; const v = (n) => { if (ts.isIdentifier(n) && n !== t.name) { const sym = ch.getSymbolAtLocation(n); if (sym) out.push(sym); } ts.forEachChild(n, v); }; v(t); return out; };
  const uses = new Map(typeDecls.map((t) => [t, usesOf(t)]));
  while (changed) { changed = false; for (const t of typeDecls) { if (bad.has(t)) continue;
    if (uses.get(t).some((sym) => decls.has(sym) || (sym.declarations || []).some((d) => bad.has(d)))) { bad.add(t); changed = true; } } }
  for (const t of bad) typeDecls.splice(typeDecls.indexOf(t), 1);
  console.log('types kept in place:', [...bad].map((t) => t.name.text).join(' ')); }

// every reference to a boot-level declaration, with the unit it sits in
const refs = []; // { id, sym, unit, shorthand }
const visit = (n) => {
  if (ts.isIdentifier(n)) {
    const p = n.parent;
    let sym;
    if (ts.isShorthandPropertyAssignment(p) && p.name === n) sym = ch.getShorthandAssignmentValueSymbol(p);
    else sym = ch.getSymbolAtLocation(n);
    if (sym && sym.flags & ts.SymbolFlags.Alias) { /* imports */ }
    const d = sym && decls.get(sym);
    if (d && d.node !== n) refs.push({ id: n, sym, d, unit: unitOfLine(lineOf(n.getStart())), shorthand: ts.isShorthandPropertyAssignment(p) && p.name === n, inType: isInType(n) });
  }
  ts.forEachChild(n, visit);
};
function isInType(n) { for (let p = n.parent; p; p = p.parent) { if (ts.isTypeQueryNode(p)) return 'query'; if (ts.isTypeNode(p) && !ts.isExpressionWithTypeArguments(p)) return 'type'; if (ts.isStatement(p)) break; } return false; }
boot.body.statements.forEach(visit);

// what goes on W
const onW = new Map(); // sym -> d
for (const r of refs) if (r.unit !== r.d.unit) onW.set(r.sym, r.d);
// lets shared across units: all references (both sides) go through W
const liveLet = (d) => d.kind === 'let' && onW.has([...decls.entries()].find(([, v]) => v === d)[0]);

// boot-local types: lifted to ctx.ts (they may only use module-level names)
const typeNames = new Set(typeDecls.map((t) => t.name.text));

// ---- edits
const edits = []; // { pos, end, text }
const edit = (pos, end, text) => edits.push({ pos, end, text });
for (const r of refs) {
  const shared = onW.has(r.sym); if (!shared) continue;
  const live = r.d.kind === 'let';
  if (!live && r.unit === r.d.unit) continue; // own const/function: bare name
  const txt = 'wld.' + r.d.name;
  if (r.shorthand) edit(r.id.getStart(), r.id.end, r.d.name + ': ' + txt);
  else edit(r.id.getStart(), r.id.end, txt);
}
// declarations
const publishFns = {}; // unit -> [names] (published at the top of the unit)
for (const s of stmts) {
  const unit = unitOfStmt(s);
  if (ts.isFunctionDeclaration(s) && s.name) { const sym = ch.getSymbolAtLocation(s.name); if (onW.has(sym)) (publishFns[unit] ??= []).push(s.name.text); continue; }
  if (ts.isClassDeclaration(s) && s.name) { const sym = ch.getSymbolAtLocation(s.name); if (onW.has(sym)) edit(s.end, s.end, ` wld.${s.name.text} = ${s.name.text};`); continue; }
  if (!ts.isVariableStatement(s)) continue;
  const isConst = !!(s.declarationList.flags & ts.NodeFlags.Const);
  const ds = s.declarationList.declarations;
  const sharedIn = (d) => { const names = []; const walk = (b) => { if (ts.isIdentifier(b)) { const sym = ch.getSymbolAtLocation(b); if (onW.has(sym)) names.push(b.text); } else if (b.elements) b.elements.forEach((e) => { if (!ts.isOmittedExpression(e)) walk(e.name); }); }; walk(d.name); return names; };
  const any = ds.some((d) => sharedIn(d).length);
  if (!any) continue;
  if (isConst) { const names = ds.flatMap(sharedIn); edit(s.end, s.end, ' ' + names.map((n) => `wld.${n} = ${n};`).join(' ')); continue; }
  // let: shared declarators become W assignments, the rest stay lets
  const parts = [];
  const keep = [];
  for (const d of ds) {
    const names = sharedIn(d);
    if (!names.length) { keep.push(d.getText()); continue; }
    if (!ts.isIdentifier(d.name)) throw new Error('shared let in a pattern at line ' + (lineOf(d.getStart()) + 1));
    if (keep.length) { parts.push('let ' + keep.join(', ') + ';'); keep.length = 0; }
    if (d.initializer) parts.push(`wld.${d.name.text} = ${applyInner(d.initializer)};`);
  }
  if (keep.length) parts.push('let ' + keep.join(', ') + ';');
  edit(s.getStart(), s.end, parts.join(' '));
}
// an initializer's own text with the reference edits inside it applied (the declaration edit replaces the whole statement)
function applyInner(node) {
  const inner = edits.filter((e) => e.pos >= node.getStart() && e.end <= node.end).sort((a, b) => b.pos - a.pos);
  for (const e of inner) e.dead = true;
  let t = src.slice(node.getStart(), node.end), base = node.getStart();
  for (const e of inner) t = t.slice(0, e.pos - base) + e.text + t.slice(e.end - base);
  return t;
}
// lifted types: removed from boot
for (const t of typeDecls) edit(t.getFullStart(), t.end, '');

function applyEdits(from, to) {
  const es = edits.filter((e) => !e.dead && e.pos >= from && e.end <= to).sort((a, b) => b.pos - a.pos || b.end - a.end);
  for (let i = 1; i < es.length; i++) if (es[i].end > es[i - 1].pos && !(es[i].pos === es[i].end && es[i - 1].pos === es[i - 1].end)) throw new Error('overlapping edits at ' + (lineOf(es[i].pos) + 1));
  let t = src.slice(from, to);
  for (const e of es) t = t.slice(0, e.pos - from) + e.text + t.slice(e.end - from);
  return t;
}

// ---- W's interface: every member typed by the checker
const printer = ts.createPrinter({ removeComments: true });
const typeText = (d) => {
  const t = ch.getTypeAtLocation(d.node);
  const node = ch.typeToTypeNode(t, boot.body, ts.NodeBuilderFlags.NoTruncation | ts.NodeBuilderFlags.UseFullyQualifiedType | ts.NodeBuilderFlags.InTypeAlias);
  if (!node) throw new Error('no type for ' + d.name);
  return printer.printNode(ts.EmitHint.Unspecified, node, sf).replace(/\n\s*/g, ' ').replace(/import\("([^"]+)"\)/g, (m, f) => { const r = path.relative(GAME, f).replace(/\\/g, '/'); return `import("${r.startsWith('.') ? r : './' + r}")`; });
};
const members = [...onW.values()].sort((a, b) => a.name.localeCompare(b.name));
const dupe = members.find((m, i) => i && members[i - 1].name === m.name); if (dupe) throw new Error('two shared names ' + dupe.name);

// ---- imports of main.ts
const imports = sf.statements.filter((s) => ts.isImportDeclaration(s));
const importNames = (imp) => { const c = imp.importClause; const out = []; if (!c) return out; if (c.name) out.push(c.name.text); const nb = c.namedBindings; if (nb) { if (ts.isNamespaceImport(nb)) out.push(nb.name.text); else nb.elements.forEach((e) => out.push(e.name.text)); } return out; };
const relFix = (spec) => spec.startsWith('./') ? '../' + spec.slice(2) : spec.startsWith('../') ? '../' + spec : spec;
function importsFor(body, typeOnly) {
  const words = new Set(body.match(/[A-Za-z_$][\w$]*/g));
  const out = [];
  for (const imp of imports) {
    const c = imp.importClause; const spec = relFix(imp.moduleSpecifier.text);
    if (!c) continue; // side-effect imports stay in main.ts
    const nb = c.namedBindings;
    if (nb && ts.isNamespaceImport(nb)) { if (words.has(nb.name.text)) out.push(`import ${typeOnly || c.isTypeOnly ? 'type ' : ''}* as ${nb.name.text} from '${spec}';`); continue; }
    const def = c.name && words.has(c.name.text) ? c.name.text : null;
    const named = nb ? nb.elements.filter((e) => words.has(e.name.text)).map((e) => e.getText()) : [];
    if (!def && !named.length) continue;
    const tOnly = typeOnly || c.isTypeOnly;
    out.push(`import ${tOnly ? 'type ' : ''}${def ?? ''}${def && named.length ? ', ' : ''}${named.length ? `{ ${named.join(', ')} }` : ''} from '${spec}';`);
  }
  return out.join('\n');
}

// module-level declarations of main.ts (types, consts, helpers above boot) go to ctx.ts so every file can use them
const isAmbient = (s) => (ts.getCombinedModifierFlags(s) & ts.ModifierFlags.Ambient) !== 0 || (s.modifiers || []).some((m) => m.kind === ts.SyntaxKind.DeclareKeyword);
const topDecls = sf.statements.filter((s) => s !== boot && s.pos < boot.pos && !isAmbient(s) && (ts.isFunctionDeclaration(s) || ts.isVariableStatement(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) || ts.isClassDeclaration(s)));
const topNames = new Set(); for (const s of topDecls) { if (s.name) topNames.add(s.name.text); if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach((d) => ts.isIdentifier(d.name) && topNames.add(d.name.text)); }
const exportIt = (s) => { const t = s.getText(); return /^(export )/.test(t) ? t : 'export ' + t; };
const topText = topDecls.map((s) => { const lead = src.slice(s.getFullStart(), s.getStart()).replace(/^\n+/, ''); return lead + exportIt(s); }).join('\n');
const liftedTypes = typeDecls.map((t) => 'export ' + t.getText().replace(/^export /, '')).join('\n');
const ctxBody = `${topText}\n\n// types that lived inside boot()\n${liftedTypes}\n\n// wld: everything main.ts and the game/ files share (live lets and published consts/functions)\nexport interface World {\n${members.map((m) => `  ${m.name}: ${typeText(m)};`).join('\n')}\n}\n`;
const ctxImports = importsFor(ctxBody, false);
const ctxFile = `// Shared context for the open world: the module-level declarations main.ts had, the types from inside boot(),\n// and wld (World), the one object main.ts and src/mound/game/*.ts share. Generated by tools/mound/split-main.cjs.\n${ctxImports}\n\n${ctxBody}`;

// ---- units: text ranges
const unitRanges = []; // [unit, fromPos, toPos]
const bodyStart = boot.body.statements[0].getFullStart(), bodyEnd = boot.body.statements[boot.body.statements.length - 1].end;
for (let gi = 0; gi < GROUPS.length; gi++) {
  const from = lineStart[groupStarts[gi]], to = gi + 1 < GROUPS.length ? lineStart[groupStarts[gi + 1]] : bodyEnd;
  unitRanges.push([GROUPS[gi] ? GROUPS[gi][0] : 'main', from, to]);
}
// sanity: no statement straddles a cut
for (const s of stmts) for (const [, from] of unitRanges) if (s.getStart() < from && s.end > from) throw new Error('statement straddles a cut at line ' + (lineOf(from) + 1));

const typeOnly = new Set([...typeNames, ...topDecls.filter((s) => ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s)).map((s) => s.name.text)]);
const ctxNames = [...topNames, ...typeNames];
const ctxSpec = (n) => (typeOnly.has(n) ? 'type ' : '') + n;
fs.mkdirSync(GAME, { recursive: true });
const installs = {};
for (const [unit, from, to] of unitRanges) {
  if (unit === 'main') continue;
  let body = applyEdits(from, to);
  const pub = (publishFns[unit] ?? []).map((n) => `wld.${n} = ${n};`).join(' ');
  const words = new Set(body.match(/[A-Za-z_$][\w$]*/g));
  const fromCtx = ctxNames.filter((n) => words.has(n));
  const head = `// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).\n`;
  const imps = importsFor(body, false);
  const fname = 'install' + unit[0].toUpperCase() + unit.slice(1);
  installs[unit] = fname;
  const ambient = sf.statements.filter((s) => s.pos < boot.pos && isAmbient(s) && ts.isVariableStatement(s) && s.declarationList.declarations.some((d) => words.has(d.name.getText()))).map((s) => s.getText() + '\n').join('');
  const file = `${head}${imps}\n${ambient}import { ${['type World', ...fromCtx.map(ctxSpec)].join(', ')} } from './ctx';\n\nexport function ${fname}(wld: World) {\n${pub ? '  ' + pub + '\n' : ''}${body.replace(/\s+$/, '')}\n}\n`;
  fs.writeFileSync(path.join(GAME, unit + '.ts'), file);
}
fs.writeFileSync(path.join(GAME, 'ctx.ts'), ctxFile);

// ---- new main.ts
let out = '';
const pre = src.slice(0, boot.body.statements[0].getFullStart());
// main.ts: imports, then module-level declarations come from ctx
const importEnd = imports[imports.length - 1].end;
const mainHead = src.slice(0, importEnd);
const between = sf.statements.filter((s) => s.pos >= importEnd && s.pos < boot.pos && !topDecls.includes(s)).map((s) => s.getFullText()).join('');
const bootHead = src.slice(boot.getFullStart(), boot.body.statements[0].getFullStart());
let bodyText = '';
for (const [unit, from, to] of unitRanges) {
  if (unit === 'main') bodyText += applyEdits(from, to);
  else bodyText += `  ${installs[unit]}(wld);\n`;
}
const firstFrom = unitRanges[0][1];
const preGroups = applyEdits(bodyStart, firstFrom);
const mainPub = (publishFns.main ?? []).map((n) => `wld.${n} = ${n};`).join(' ');
const tail = src.slice(bodyEnd);
const gameImports = Object.entries(installs).map(([u, f]) => `import { ${f} } from './game/${u}';`).join('\n');
const ctxImport = `import { type World, ${ctxNames.map(ctxSpec).join(', ')} } from './game/ctx';`;
out = `${mainHead}\n${ctxImport}\n${gameImports}\n${between}${bootHead}  // every key up front: V8 keeps a literal's properties fast (added one by one, this many would go to dictionary mode)
  const wld = {
${members.map((m) => m.name + ': undefined').reduce((a, k, i) => (i % 8 ? a[a.length - 1].push(k) : a.push([k]), a), []).map((r) => '    ' + r.join(', ') + ',').join('\n')}
  } as unknown as World;\n  ${mainPub}\n${preGroups}${bodyText}${tail}`;
fs.writeFileSync(MAIN, out);
console.log('shared on W:', members.length, 'lifted types:', typeDecls.length, 'files:', Object.keys(installs).length);

// narrowing a const gave inside closures doesn't carry over to wld.name: assert what the original code had narrowed
{
  const p2 = ts.createProgram(cfg.fileNames, cfg.options);
  const fix = {};
  for (const d of ts.getPreEmitDiagnostics(p2)) {
    if (!d.file || ![18047, 18048, 2532].includes(d.code)) continue;
    const t = d.file.text.slice(d.start, d.start + d.length);
    if (!/^wld\.\w+$/.test(t)) throw new Error('unexpected ' + d.code + ' at ' + d.file.fileName + ': ' + t);
    (fix[d.file.fileName] ??= []).push(d.start + d.length);
  }
  for (const [f, ends] of Object.entries(fix)) { let t = fs.readFileSync(f, 'utf8'); for (const e of ends.sort((a, b) => b - a)) t = t.slice(0, e) + '!' + t.slice(e); fs.writeFileSync(f, t); }
  console.log('asserted', Object.values(fix).flat().length);
}
