// The connection layer: a room the TV screen hosts, and phones (or, later, other players) that join it.
// Peer to peer over WebRTC. The free PeerJS cloud server only introduces the two ends; game traffic goes direct.
// Messages are small JSON objects with a `t` type. Phone controllers send { t: 'pad', ... };
// online multiplayer can reuse the same room code, the same join flow and the same slots with its own types.
import Peer, { type DataConnection } from 'peerjs';

export type Msg = { t: string; [k: string]: unknown };
export type Role = 'pad' | 'player';
export type Hello = { t: 'hello'; role: Role; name?: string };

const PREFIX = 'memphys-mane-';
// no 0/O, 1/I/L: the code gets read off a TV across the room
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

// ?peer=host:port points both ends at a self-hosted PeerJS server (the `peer` npm package) instead of the free cloud one
export const peerParam = () => new URLSearchParams(location.search).get('peer') ?? '';
function server() {
  const p = peerParam(); if (!p) return { debug: 0 };
  const [host, port] = p.split(':');
  return { debug: 0, host, port: Number(port) || 443, secure: location.protocol === 'https:' && host !== 'localhost', path: '/' };
}

export interface Guest { slot: number; role: Role; name: string; send(m: Msg): void; }

export interface HostEvents {
  join(g: Guest): void;
  leave(g: Guest): void;
  msg(g: Guest, m: Msg): void;
  status?(s: 'open' | 'lost' | 'error', detail?: string): void;
}

// the TV side: open a room, hand out slots 1..max as people join
export class Host {
  code = '';
  private peer: Peer | null = null;
  private guests = new Map<DataConnection, Guest>();
  constructor(private ev: HostEvents, private max = 8) {}

  open(): Promise<string> {
    return new Promise((resolve, reject) => {
      let tries = 0;
      const attempt = () => {
        this.code = newCode();
        const peer = new Peer(PREFIX + this.code, server());
        peer.on('open', () => { this.peer = peer; this.ev.status?.('open'); resolve(this.code); });
        peer.on('error', (e: { type?: string; message?: string }) => {
          // someone else already has this code: roll a new one
          if (e.type === 'unavailable-id' && tries++ < 5) { peer.destroy(); attempt(); return; }
          if (!this.peer) reject(e); else this.ev.status?.('error', e.type);
        });
        // the signalling server dropped us (wifi blip): existing phones keep working, new ones need this back
        peer.on('disconnected', () => { this.ev.status?.('lost'); setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500); });
        peer.on('connection', (c) => this.accept(c));
      };
      attempt();
    });
  }

  private accept(c: DataConnection) {
    c.on('data', (raw) => {
      const m = raw as Msg;
      if (!m || typeof m.t !== 'string') return;
      let g = this.guests.get(c);
      if (g && m.t === 'hello') { g.send({ t: 'welcome', slot: g.slot }); return; } // a repeat: our welcome got lost
      if (!g) {
        if (m.t !== 'hello') return;
        const used = new Set([...this.guests.values()].map((x) => x.slot));
        let slot = 1; while (used.has(slot)) slot++;
        if (slot > this.max) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; }
        const h = m as Hello;
        g = { slot, role: h.role === 'player' ? 'player' : 'pad', name: String(h.name ?? `P${slot}`).slice(0, 12), send: (x) => { if (c.open) c.send(x); } };
        this.guests.set(c, g);
        g.send({ t: 'welcome', slot });
        this.ev.join(g);
        return;
      }
      this.ev.msg(g, m);
    });
    const gone = () => { const g = this.guests.get(c); if (g) { this.guests.delete(c); this.ev.leave(g); } };
    c.on('close', gone); c.on('error', gone);
  }

  get count() { return this.guests.size; }
  broadcast(m: Msg) { for (const g of this.guests.values()) g.send(m); }
  close() { this.peer?.destroy(); this.peer = null; this.guests.clear(); }
}

// the phone side: join a room by its code
export interface Joined { send(m: Msg): void; close(): void; }
export function join(code: string, hello: Omit<Hello, 't'>, ev: { msg(m: Msg): void; closed(why: string): void }): Promise<Joined> {
  return new Promise((resolve, reject) => {
    const peer = new Peer(server());
    let done = false;
    const fail = (why: string) => { if (!done) { done = true; peer.destroy(); reject(new Error(why)); } else ev.closed(why); };
    peer.on('error', (e: { type?: string }) => fail(e.type === 'peer-unavailable' ? 'NO GAME WITH THAT CODE' : 'CONNECTION PROBLEM'));
    peer.on('open', () => {
      const c = peer.connect(PREFIX + cleanCode(code), { reliable: true });
      const timer = setTimeout(() => fail('NO ANSWER FROM THE TV'), 12000);
      // the first message can beat the TV's side of the channel opening, so say hello until it answers
      let welcomed = false, greet = 0;
      c.on('open', () => {
        clearTimeout(timer);
        const hi = () => { if (!welcomed && c.open && greet++ < 20) { c.send({ t: 'hello', ...hello }); setTimeout(hi, 400); } };
        hi();
        done = true;
        resolve({ send: (m) => { if (c.open && welcomed) c.send(m); }, close: () => peer.destroy() });
      });
      c.on('data', (m) => { if ((m as Msg).t === 'welcome') welcomed = true; ev.msg(m as Msg); });
      c.on('close', () => fail('THE TV CLOSED THE ROOM'));
    });
  });
}
