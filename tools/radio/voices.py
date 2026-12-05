#!/usr/bin/env python3
"""Memphis Radio voices: render every scripted DJ drop, station ID, talk segment and ad to a small MP3.

The words stay where they are (public/radio/<id>/manifest.json `text`, and the brand bible's radio spots). This script
reads them aloud with Kokoro-82M (open-source neural TTS, Apache-2.0 weights and voices), gives each station's host
its own voice, cleans the audio up like a broadcast (rumble cut, gentle compression, loudness), and writes:

  public/radio/<id>/voice/<kind>-NN-<hash>.mp3     and the line's `"tts"` field in that manifest
  public/radio/_shared/spots/<brand>-<hash>.mp3    and public/radio/_shared/spots.json (the brand bible's ads)

The game plays `file` first (a real recording: the override slot), then `tts` (this script's), then the browser's
live voice as a last resort. A line with a real `file` is skipped here and its old render removed. Change a line's
text or its station's voice and only that line renders again (the hash covers both). Files no line uses are deleted.

Setup (once; nothing here is needed by the game build or CI):
  python3 -m venv /tmp/kv && /tmp/kv/bin/pip install kokoro-onnx soundfile
  mkdir -p tools/radio/.models && cd tools/radio/.models && for f in kokoro-v1.0.onnx voices-v1.0.bin; do \
    curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f; done
Run:
  /tmp/kv/bin/python tools/radio/voices.py [--only blue-note,_shared] [--force] [--samples out-dir]
Needs ffmpeg on the PATH.
"""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RADIO = ROOT / 'public' / 'radio'
BIBLE = ROOT / 'src' / 'mound' / 'brandbible.json'
MODELS = Path(os.environ.get('KOKORO_DIR', ROOT / 'tools' / 'radio' / '.models'))

# ---------- the cast. A voice is a blend of Kokoro's stock voices {name: weight}; speed 1 = Kokoro's normal pace.
# Stand-in voices only: the hosts are still placeholders (stations.ts `host`), and a real DJ's recording in `file`
# replaces any line. Kokoro voice grades: github.com/hexgrad/kokoro (VOICES.md); af_heart / af_bella are its best.
CAST = {
    # Memphis rap: deep, close, a little fast
    'mane-street': {'mix': {'am_fenrir': 0.7, 'am_onyx': 0.3}, 'speed': 1.08, 'who': 'deep, punchy rap DJ'},
    # soul / funk / classic R&B: warm, smiling
    'bluff-city': {'mix': {'af_bella': 0.6, 'af_kore': 0.4}, 'speed': 0.95, 'who': 'warm soul host'},
    # blues: low and unhurried
    'blue-note': {'mix': {'am_michael': 0.6, 'am_onyx': 0.4}, 'speed': 0.88, 'who': 'low, unhurried blues host'},
    # gospel: bright and kind
    'park-avenue-praise': {'mix': {'af_heart': 0.7, 'af_aoede': 0.3}, 'speed': 0.92, 'who': 'bright, kind praise host'},
    # rockabilly / country / roots: easygoing
    'crossroads': {'mix': {'am_puck': 0.7, 'am_michael': 0.3}, 'speed': 1.0, 'who': 'easygoing roots-rock host'},
    # indie / punk / experimental: quick and dry
    'wyrd': {'mix': {'af_sarah': 0.6, 'af_nova': 0.4}, 'speed': 1.1, 'who': 'quick, dry indie host'},
    # late-night slow jams: smooth and slow
    'river-after-dark': {'mix': {'af_nicole': 0.6, 'af_bella': 0.4}, 'speed': 0.84, 'who': 'smooth late-night host'},
    # call-in talk: an even, friendly talk-radio host
    'neighborhood-line': {'mix': {'am_michael': 0.5, 'am_fenrir': 0.5}, 'speed': 1.02, 'who': 'friendly talk-radio host'},
    # interviews / news desk: clear and composed
    'chathaven': {'mix': {'af_heart': 0.5, 'af_sarah': 0.5}, 'speed': 0.97, 'who': 'composed interview host'},
}
# voices that aren't a host: callers, and the ad announcers (ads rotate through these so breaks don't sound samey)
EXTRA = {
    'caller-m': {'mix': {'am_puck': 0.6, 'am_echo': 0.4}, 'speed': 1.08},
    'caller-f': {'mix': {'af_kore': 0.7, 'af_river': 0.3}, 'speed': 1.05},
}
ANNOUNCERS = [
    {'mix': {'am_michael': 0.8, 'am_fenrir': 0.2}, 'speed': 1.05},
    {'mix': {'af_bella': 0.8, 'af_heart': 0.2}, 'speed': 1.05},
    {'mix': {'am_fenrir': 0.6, 'am_puck': 0.4}, 'speed': 1.08},
    {'mix': {'af_heart': 0.8, 'af_kore': 0.2}, 'speed': 1.04},
]

# ---------- lines spoken by more than one voice: the line's text -> [(voice, words), ...] (voice = a CAST or EXTRA key)
PARTS = {
    "Caller, you're on the Neighborhood Line. Yeah, I just want to say, the potholes on Poplar? I lost a hubcap. Twice.": [
        ('neighborhood-line', "Caller, you're on the Neighborhood Line."),
        ('caller-m', "Yeah, I just want to say, the potholes on Poplar? I lost a hubcap. Twice."),
    ],
}

# ---------- how to say it (the manifest keeps the written form; only the spoken words change)
SAY = [
    (r'\bOctane901\b', 'Octane nine oh one'), (r'\b901\b', 'nine oh one'), (r'\bMEMPHYS\b', 'Memphis'),
    (r'\bSipNGo\b', 'Sip N Go'), (r'\bChikNMane\b', 'Chick N Mane'), (r'\bBBQ\b', 'barbecue'), (r'\bUI\b', 'U.I.'), (r'\bGrizz\b', 'Grizz'),
    (r'\bW Y R D\b', 'W. Y. R. D.'),
]
def spoken(t: str) -> str:
    t = t.replace('“', '').replace('”', '').replace('"', '').replace('’', "'")
    for a, b in SAY: t = re.sub(a, b, t)
    return re.sub(r'\s+', ' ', t).strip()

RENDER = 2  # bump to render every line again after changing the clean-up below
GAP = 0.32  # seconds between two voices in one line
SR = 24000
BITRATE = '48k'  # mono MP3: about 6 KB a second


def key_of(parts, cfgs):
    h = hashlib.sha1(json.dumps([RENDER] + [[cfgs[i], spoken(w)] for i, (_, w) in enumerate(parts)], sort_keys=True).encode()).hexdigest()
    return h[:8]


class Voice:
    def __init__(self):
        try:
            from kokoro_onnx import Kokoro
        except ImportError:
            sys.exit('kokoro-onnx missing: see the setup at the top of tools/radio/voices.py')
        m, v = MODELS / 'kokoro-v1.0.onnx', MODELS / 'voices-v1.0.bin'
        if not m.exists() or not v.exists(): sys.exit(f'Kokoro model files missing in {MODELS}: see the setup at the top of this file')
        self.k = Kokoro(str(m), str(v))

    def style(self, mix):
        import numpy as np
        return sum(self.k.get_voice_style(n) * w for n, w in mix.items()) / sum(mix.values())

    def render(self, parts, cfgs, out: Path):
        import numpy as np, soundfile as sf
        chunks = []
        for (_, words), cfg in zip(parts, cfgs):
            a, sr = self.k.create(spoken(words), voice=self.style(cfg['mix']), speed=cfg['speed'], lang='en-us')
            if chunks: chunks.append(np.zeros(int(GAP * sr), dtype=a.dtype))
            chunks.append(a)
        with tempfile.TemporaryDirectory() as td:
            wav = Path(td) / 'a.wav'
            sf.write(wav, np.concatenate(chunks), SR)
            # broadcast clean-up: cut rumble, a touch of presence, gentle compression, trim the ends, then loudness to
            # the songs' -14 LUFS (docs/radio.md) with a short pad so the first word isn't clipped by the player
            # (trim each end by trimming the start, reversed: silenceremove's own end trim cuts at the first pause)
            trim = 'silenceremove=start_periods=1:start_threshold=-50dB'
            af = (f'{trim},areverse,{trim},areverse,'
                  'highpass=f=80,equalizer=f=3200:t=q:w=1.2:g=2.5,'
                  'acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=2,'
                  'loudnorm=I=-14:TP=-1.5:LRA=7,adelay=120,apad=pad_dur=0.25')
            out.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-af', af, '-ar', str(SR), '-ac', '1',
                            '-c:a', 'libmp3lame', '-b:a', BITRATE, str(out)], check=True)


def cfg_of(name): return CAST.get(name) or EXTRA[name]


def plan_line(station, text, announcer=None):
    """the voices for one line: [(voice name, words)], [cfg]"""
    if text in PARTS:
        parts = PARTS[text]
        return parts, [cfg_of(n) for n, _ in parts]
    if announcer is not None: return [('ad', text)], [announcer]
    return [(station, text)], [CAST[station]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='', help='comma list of station ids (and/or _shared)')
    ap.add_argument('--force', action='store_true', help='render everything again')
    ap.add_argument('--samples', default='', help='also write one sample per voice to this folder')
    ap.add_argument('--dry', action='store_true', help='list what would render, render nothing')
    a = ap.parse_args()
    only = set(filter(None, a.only.split(',')))
    voice = None if a.dry else Voice()
    made = kept = 0
    total = 0

    def want(st): return not only or st in only

    def do(parts, cfgs, out: Path):
        nonlocal made, kept, total
        if out.exists() and not a.force: kept += 1
        elif a.dry: print('render', out.relative_to(ROOT)); made += 1
        else: voice.render(parts, cfgs, out); made += 1; print('rendered', out.relative_to(ROOT))
        if out.exists(): total += out.stat().st_size

    ad_n = 0
    for st in sorted(CAST):
        mf = RADIO / st / 'manifest.json'
        if not mf.exists() or not want(st): continue
        m = json.loads(mf.read_text())
        used = set()
        for kind in ('ids', 'drops', 'talk', 'ads'):
            for i, x in enumerate(m.get(kind) or []):
                if x.get('file') or not x.get('text'):
                    x.pop('tts', None); continue  # a real recording (or nothing to say): the override wins
                ann = ANNOUNCERS[(ad_n := ad_n + 1) % len(ANNOUNCERS)] if kind == 'ads' else None
                parts, cfgs = plan_line(st, x['text'], ann)
                rel = f'voice/{kind[:-1] if kind != "talk" else "talk"}-{i + 1:02d}-{key_of(parts, cfgs)}.mp3'
                do(parts, cfgs, RADIO / st / rel)
                x['tts'] = rel; used.add(rel)
        clean(RADIO / st / 'voice', used, a.dry)
        if not a.dry: mf.write_text(json.dumps(m, indent=1, ensure_ascii=False) + '\n')

    if want('_shared'):
        # ads every station plays (_shared/manifest.json), then the brand bible's radio spots (spots.json)
        sh = RADIO / '_shared' / 'manifest.json'
        m = json.loads(sh.read_text()); used = set()
        for i, x in enumerate(m.get('ads') or []):
            if x.get('file') or not x.get('text'): x.pop('tts', None); continue
            parts, cfgs = plan_line('', x['text'], ANNOUNCERS[i % len(ANNOUNCERS)])
            rel = f'voice/ad-{i + 1:02d}-{key_of(parts, cfgs)}.mp3'
            do(parts, cfgs, RADIO / '_shared' / rel); x['tts'] = rel; used.add(rel)
        clean(RADIO / '_shared' / 'voice', used, a.dry)
        if not a.dry: sh.write_text(json.dumps(m, indent=1, ensure_ascii=False) + '\n')

        bible = json.loads(BIBLE.read_text())['brands']
        spots, used = [], set()
        for n, (real, b) in enumerate(sorted(bible.items())):
            if not b.get('radio'): continue
            text = re.sub(r'^\[[^\]]*\]\s*', '', b['radio']).replace('“', '').replace('”', '').replace('"', '')
            parts, cfgs = plan_line('', text, ANNOUNCERS[n % len(ANNOUNCERS)])
            slug = re.sub(r'[^a-z0-9]+', '-', b['name'].lower()).strip('-')
            rel = f'spots/{slug}-{key_of(parts, cfgs)}.mp3'
            do(parts, cfgs, RADIO / '_shared' / rel); used.add(rel)
            spots.append({'title': b['name'], 'text': text, 'tts': rel})
        clean(RADIO / '_shared' / 'spots', used, a.dry)
        if not a.dry:
            (RADIO / '_shared' / 'spots.json').write_text(json.dumps(
                {'note': "Generated by tools/radio/voices.py from the brand bible's radio spots. Don't edit by hand.", 'ads': spots},
                indent=1, ensure_ascii=False) + '\n')

    if a.samples and not a.dry:
        out = Path(a.samples); out.mkdir(parents=True, exist_ok=True)
        for st, cfg in CAST.items():
            m = json.loads((RADIO / st / 'manifest.json').read_text())
            lines = [x['text'] for k in ('ids', 'drops', 'talk') for x in m.get(k) or [] if x.get('text')][:3]
            parts = [(st, t) for t in lines]
            voice.render(parts, [cfg] * len(parts), out / f'{st}.mp3')
        for i, cfg in enumerate(ANNOUNCERS):
            voice.render([('ad', SAMPLE_ADS[i])], [cfg], out / f'ad-announcer-{i + 1}.mp3')
        print('samples in', out)

    print(f'{made} rendered, {kept} kept, {total / 1e6:.2f} MB of voice in public/radio')


SAMPLE_ADS = [
    'Thirsty, Memphis? Grab a cold MEMPHYS. Water that hits different. Stay hydrated, Mane.',
    'Fuel your drip. This is Big Drip Fuel, Memphis. Stop by for fuel and chilled MEMPHYS cans. See you in the 901!',
    'Nine-oh-one and gone. This is Octane901, Memphis. Stop by for performance fuel and energy snacks. See you in the 901!',
    'Power from the bluff. This is Bluff Petroleum, Memphis. Stop by for regular fuel and tire air. See you in the 901!',
]


def clean(folder: Path, used, dry):
    if not folder.exists(): return
    for f in folder.glob('*.mp3'):
        if f'{folder.name}/{f.name}' not in used:
            print('remove', f.relative_to(ROOT))
            if not dry: f.unlink()


if __name__ == '__main__':
    main()
