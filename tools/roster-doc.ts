// npx tsx tools/roster-doc.ts > docs/vehicle-roster.md: the roster table for Jack, from src/mound/roster.ts
import { ROSTER, CAT_NAMES } from '../src/mound/roster';
let out = '# The MEMPHYS vehicle roster\n\n62 slots in 12 categories, from Jack\'s list (2026-11-29). Every slot is an original MEMPHYS design. The data lives in `src/mound/roster.ts`; this table is generated from it.\n\nStatus: **in game** = built and on the streets, **planned** = in the roster data, not built yet.\n\n';
let cat = '';
for (const s of ROSTER) {
  if (s.cat !== cat) { cat = s.cat; out += `\n## ${CAT_NAMES[s.cat as keyof typeof CAT_NAMES]}\n\n| Name | Status | What it does |\n|---|---|---|\n`; }
  out += `| ${s.name} | ${s.built ? 'in game' : 'planned'} | ${s.tip.toLowerCase().replace(/(^\w)|(\. \w)/g, (m) => m.toUpperCase()).replace(/\bmemphys\b/gi, 'MEMPHYS').replace(/\brc\b/g, 'RC')} |\n`;
}
out += `\n${ROSTER.filter((s) => s.built).length} of ${ROSTER.length} built.\n`;
console.log(out);
