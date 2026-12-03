// Pause-menu pages for the exploration systems: the AQUIFER CARD ALBUM and the card shop (GamesOver). Plain DOM
// in #exBox (mound.html), drawn only when open.
import { CARDS, CARD_ECON, KNOW_TIERS, RARITIES, cardNo, drawCard, knowledge, rankOf, type Card, type CardBook, type Merchant } from './cards';
import { RARITY, SOURCES } from './cardfacts';

export interface CardHost {
  found(): Set<string>;
  book(): CardBook;
  cash(): number;
  buy(id: string, price: number): boolean;
  sell(id: string, price: number): boolean;
  trade(rarity: string, up: boolean): string | null;
  stock(m: Merchant): string[];
  nextRestock(): number; // ms
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const art = new Map<string, string>();
const artOf = (c: Card) => art.get(c.id) ?? (art.set(c.id, drawCard(c).toDataURL()), art.get(c.id)!);

type Filter = 'ALL' | 'DISCOVERED' | 'UNDISCOVERED' | 'OWNED' | 'DUPLICATES' | string;
export class CardUI {
  private filter: Filter = 'ALL';
  constructor(private box: HTMLElement, private h: CardHost) {}

  album() {
    const found = this.h.found(), own = this.h.book().own, n = found.size, k = knowledge(n);
    const next = KNOW_TIERS.find((t) => k < t.at);
    const show = CARDS.filter((c) => {
      const f = this.filter, has = found.has(c.id), cnt = own[c.id] ?? 0;
      return f === 'ALL' || (f === 'DISCOVERED' && has) || (f === 'UNDISCOVERED' && !has) || (f === 'OWNED' && cnt > 0) || (f === 'DUPLICATES' && cnt > 1) || f === c.rarity || f === c.cat;
    });
    const chip = (f: string, label = f) => `<button class="exChip${this.filter === f ? ' on' : ''}" data-f="${esc(f)}">${esc(label)}</button>`;
    const cats = [...new Set(CARDS.map((c) => c.cat))];
    this.box.innerHTML = `<div class="exHead"><b>AQUIFER CARD ALBUM</b><span>${n}/50 FOUND · KNOWLEDGE <b>${k}%</b> · ${rankOf(n)}${next ? ` · NEXT AT ${next.at}%: ${esc(next.text)}` : ' · EVERY CARD FOUND'}</span></div>
      <div class="exChips">${['ALL', 'DISCOVERED', 'UNDISCOVERED', 'OWNED', 'DUPLICATES'].map((f) => chip(f)).join('')}${RARITIES.map((r) => chip(r)).join('')}${cats.map((c) => chip(c, c.replace('AMERICAN TREASURE SPECIAL EDITION', 'SPECIAL EDITION'))).join('')}</div>
      <div class="exGrid">${show.map((c) => {
        const has = found.has(c.id), cnt = own[c.id] ?? 0;
        return has ? `<button class="exSlot" data-c="${c.i}" style="border-color:${RARITY[c.rarity].color}"><img src="${artOf(c)}" alt=""><i>x${cnt}</i></button>`
          : `<button class="exSlot locked" data-c="${c.i}"><span>#${cardNo(c.i)}</span><small>?</small></button>`;
      }).join('')}</div><p class="exFoot">FACTS FROM USGS, MLGW, U OF M CAESER AND EPA. SPLASHGATES ARE GAME MAGIC, NOT GEOLOGY.</p>`;
    this.box.querySelectorAll<HTMLElement>('.exChip').forEach((b) => b.addEventListener('click', () => { this.filter = b.dataset.f!; this.album(); }));
    this.box.querySelectorAll<HTMLElement>('.exSlot').forEach((b) => b.addEventListener('click', () => this.detail(CARDS[+b.dataset.c!])));
  }

  private detail(c: Card) {
    const has = this.h.found().has(c.id), cnt = this.h.book().own[c.id] ?? 0;
    this.box.innerHTML = has
      ? `<div class="exCard"><img src="${artOf(c)}" alt=""><div><h3>#${cardNo(c.i)} ${esc(c.title)}</h3><p class="exMeta" style="color:${RARITY[c.rarity].color}">${c.rarity} · ${esc(c.cat)} · VALUE $${c.value}</p><p>${esc(c.fact)}</p>
        <p class="exSrc">${c.src.map((k) => `${esc(SOURCES[k].org)}: <a href="${SOURCES[k].url}" target="_blank" rel="noopener">${esc(SOURCES[k].title)}</a> (${esc(SOURCES[k].date)})`).join('<br>')}</p>
        <p class="exMeta">COPIES OWNED: ${cnt} · FOUND FOR GOOD${cnt ? '' : ' (SOLD, BUT THE FACT IS STILL YOURS)'}</p><button class="exBtn" data-back>BACK TO THE ALBUM</button></div></div>`
      : `<div class="exCard"><div class="exSlot locked big"><span>#${cardNo(c.i)}</span></div><div><h3>#${cardNo(c.i)} ???</h3><p class="exMeta">${esc(c.cat)}</p><p>NOT FOUND YET. LOOK AROUND ${esc(c.place)}, OR CHECK THE SHELF AT GAMESOVER.</p><button class="exBtn" data-back>BACK TO THE ALBUM</button></div></div>`;
    this.box.querySelector('[data-back]')!.addEventListener('click', () => this.album());
  }

  shop(m: Merchant, msg = '') {
    const found = this.h.found(), book = this.h.book(), stock = this.h.stock(m);
    const mins = Math.max(1, Math.ceil(this.h.nextRestock() / 60000));
    const buyP = (c: Card) => Math.round(c.value * CARD_ECON.buyMult), sellP = (c: Card) => Math.round(c.value * CARD_ECON.sellMult);
    const owned = CARDS.filter((c) => (book.own[c.id] ?? 0) > 0);
    const dup = (r: string) => CARDS.filter((c) => c.rarity === r).reduce((a, c) => a + Math.max(0, (book.own[c.id] ?? 0) - 1), 0);
    this.box.innerHTML = `<div class="exHead"><b>${esc(m.name)}</b><span>${esc(m.tag)} · CASH $${this.h.cash().toLocaleString()} · RESTOCK IN ${mins} MIN</span></div>${msg ? `<p class="exMsg">${esc(msg)}</p>` : ''}
      ${m.sells ? `<h4>ON THE SHELF</h4><div class="exRows">${stock.map((id) => { const c = CARDS.find((q) => q.id === id)!; const has = found.has(id);
        return `<div class="exRow"><span style="color:${RARITY[c.rarity].color}">#${cardNo(c.i)} ${has ? esc(c.title) : '??? (NEW TO YOU)'}</span><small>${c.rarity}</small><button class="exBtn" data-buy="${id}">BUY $${buyP(c)}</button></div>`; }).join('') || '<p>SOLD OUT. COME BACK AFTER THE RESTOCK.</p>'}</div>` : ''}
      ${m.buys ? `<h4>SELL (YOU KEEP THE FACT)</h4><div class="exRows">${owned.map((c) => `<div class="exRow"><span style="color:${RARITY[c.rarity].color}">#${cardNo(c.i)} ${esc(c.title)}</span><small>x${book.own[c.id]}</small><button class="exBtn" data-sell="${c.id}">SELL $${sellP(c)}</button></div>`).join('') || '<p>NO CARDS TO SELL YET.</p>'}</div>` : ''}
      ${m.trades ? `<h4>TRADE DUPLICATES</h4><div class="exRows">${RARITIES.map((r) => { const d = dup(r), up = RARITIES[RARITIES.indexOf(r) + 1];
        return `<div class="exRow"><span style="color:${RARITY[r].color}">${r} DUPLICATES: ${d}</span><button class="exBtn" data-trade="${r}" ${d < CARD_ECON.tradeSame ? 'disabled' : ''}>${CARD_ECON.tradeSame} FOR A ${r}</button>${up ? `<button class="exBtn" data-up="${r}" ${d < CARD_ECON.tradeUp ? 'disabled' : ''}>${CARD_ECON.tradeUp} FOR A ${up}</button>` : ''}</div>`; }).join('')}</div>` : ''}
      <p class="exFoot">SHOPS SELL AT ${CARD_ECON.buyMult}X A CARD'S VALUE AND BUY AT ${CARD_ECON.sellMult}X. SELLING NEVER TAKES AWAY KNOWLEDGE.</p>`;
    this.box.querySelectorAll<HTMLElement>('[data-buy]').forEach((b) => b.addEventListener('click', () => { const c = CARDS.find((q) => q.id === b.dataset.buy)!; this.shop(m, this.h.buy(c.id, buyP(c)) ? `BOUGHT #${cardNo(c.i)} ${c.title}` : 'NOT ENOUGH CASH'); }));
    this.box.querySelectorAll<HTMLElement>('[data-sell]').forEach((b) => b.addEventListener('click', () => { const c = CARDS.find((q) => q.id === b.dataset.sell)!; if (this.h.sell(c.id, sellP(c))) this.shop(m, `SOLD #${cardNo(c.i)} FOR $${sellP(c)}`); }));
    this.box.querySelectorAll<HTMLElement>('[data-trade],[data-up]').forEach((b) => b.addEventListener('click', () => { const got = this.h.trade(b.dataset.trade ?? b.dataset.up!, !!b.dataset.up); this.shop(m, got ? `TRADED FOR #${got}` : 'NOT ENOUGH DUPLICATES'); }));
  }
}
