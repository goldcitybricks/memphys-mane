// Writes docs/aquifer-cards.md: the Aquifer Card source registry (card, verified statement, source, date, status).
//   npx tsx tools/explore/card-sources.ts
import { writeFileSync } from 'node:fs';
import { CARD_FACTS, SOURCES } from '../../src/mound/explore/cardfacts';

const rows = CARD_FACTS.map((c, i) => `| ${String(i + 1).padStart(3, '0')} | ${c.title} | ${c.cat} | ${c.rarity} | ${c.fact.replace(/\|/g, '/')} | ${c.src.map((k) => `[${SOURCES[k].org}](${SOURCES[k].url}) (${SOURCES[k].date})`).join('; ')} | verified 2026-12-03 |`);
writeFileSync('docs/aquifer-cards.md', `# Aquifer Fact Cards: source registry

Generated from \`src/mound/explore/cardfacts.ts\` by \`tools/explore/card-sources.ts\`. Each statement is our own wording of what the source says; it was checked against the source on 3 Dec 2026.
Rules: the aquifer is water in sand between clay layers (not an underground lake); it is not unlimited; no "purest in the world" claims; no claims about the MEMPHYS Water product; Splashgates are game mythology and never appear on cards.

| # | Title | Category | Rarity | Verified statement | Source | Status |
|---|---|---|---|---|---|---|
${rows.join('\n')}
`);
console.log(`${rows.length} cards`);
