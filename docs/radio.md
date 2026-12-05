# Memphis Radio: adding songs, DJ drops, ads and talk

The car radio in the open world (`mound.html`). Every station is a folder under `public/radio/`, with one
`manifest.json` that lists what it plays. Drop the audio files in the folder, add a line to the manifest, and push.
Nothing else in the code needs to change.

| # | Station | Folder | Plays |
|---|---------|--------|-------|
| 1 | Mane Street Radio 96.7 | `public/radio/mane-street/` | songs |
| 2 | Bluff City 95.5 | `public/radio/bluff-city/` | songs |
| 3 | The Blue Note 91.1 | `public/radio/blue-note/` | songs |
| 4 | Park Avenue Praise 94.4 | `public/radio/park-avenue-praise/` | songs |
| 5 | The Crossroads 101.5 | `public/radio/crossroads/` | songs |
| 6 | WYRD 104.3 | `public/radio/wyrd/` | songs |
| 7 | River After Dark 107.1 | `public/radio/river-after-dark/` | songs |
| 8 | The Neighborhood Line 88.9 | `public/radio/neighborhood-line/` | talk |
| 9 | Chathaven 98.9 | `public/radio/chathaven/` | talk (the 7 interviews) |
| 10 | WEVL 89.9 | none (a live stream) | see "WEVL" below |
| | Ads on every station | `public/radio/_shared/` | ads |

## The files

- **Format:** MP3, 44.1 kHz, stereo, 128 to 192 kbps. Songs at about -14 LUFS so stations sound equally loud;
  drops and ads can sit 1 to 2 dB hotter.
- **Names:** lowercase, no spaces: `songs/artist-name-song-title.mp3`, `drops/host-01.mp3`, `ids/id-01.mp3`,
  `ads/brand-name.mp3`, `talk/interview-03.mp3`.
- **Lengths:** station IDs 3 to 8 seconds, DJ drops 4 to 15 seconds, ads 15 to 30 seconds, songs full length,
  talk segments 1 to 5 minutes.
- Files stream one at a time while you drive, so a long song doesn't cost a phone any memory up front.

## manifest.json

```json
{
  "station": "blue-note",
  "songs": [
    { "file": "songs/artist-name-song-title.mp3", "artist": "ARTIST NAME", "title": "SONG TITLE" }
  ],
  "ids":   [ { "file": "ids/id-01.mp3", "text": "The Blue Note, ninety one point one." } ],
  "drops": [
    { "file": "drops/host-01.mp3", "text": "Juke joint hours on the Blue Note." },
    { "file": "drops/rain-01.mp3", "text": "Rain on the windshield, blues on the radio.", "tags": ["rain"] }
  ],
  "ads":   [ { "file": "ads/brand.mp3", "title": "BRAND NAME", "text": "the ad's words" } ],
  "talk":  [ { "file": "talk/interview-01.mp3", "title": "INTERVIEW: NAME", "text": "a one-line summary" } ]
}
```

- `file` is relative to the station's folder. `artist` and `title` show on screen while the song plays.
- `file` can also be a full link to a song hosted elsewhere (Jack's CDN), like
  `"https://files.leadconnectorhq.com/file/.../song.mp3"`. Best if the host sends `Access-Control-Allow-Origin: *`:
  then the song goes through the game's master volume like any other. If it doesn't, the game still plays the song on
  a plain player (it notices the refusal and remembers that host), but on an iPhone that player ignores the radio's
  volume level (SOUND OFF still mutes it).
- `text` is what the clip says. Every line with `text` and no recording gets a rendered stand-in voice in `tts`
  (see "Stand-in voices" below). A real recording goes in `file` and always wins over `tts`: that's the per-line
  override. Keep the `text` either way: if no audio loads, the browser's own voice reads it as a last resort.
- `tts` is written by `tools/radio/voices.py`. Don't edit it by hand.
- `"placeholder": true` marks a stand-in song (shown with "(PLACEHOLDER)"). The stations no longer carry any (Jack
  dropped the game-score stand-ins once real songs came in); if one is ever added, it bows out once its station has 3
  real songs.
- `tags` make a drop, ad or talk segment play only when it fits, and when it fits the station prefers it:
  `night`, `day`, `morning`, `rain`, `sunday`, `wanted` (the cops are after you), `chase` (3 stars or more),
  `afterheat` (the minute after you lose the cops), `zone:BEALE STREET` (any place name the game shows on screen:
  `ORANGE MOUND`, `DOWNTOWN`, `COOPER-YOUNG`, `RIVERFRONT`, ...). Songs can have tags too.

## How a station runs

On tune-in: a station ID (the first time this session), then songs. Between songs, a DJ drop about half the time.
After every 3 songs, an ad break of 2 ads from the station's `ads`, `_shared/manifest.json` and (while the stand-in
voice is on) the brand bible's radio spots. Talk stations play talk segments instead of songs, with an ad break every
2. The first song after tuning in starts partway through, like a real station. Settings (how often drops and ads come,
the volume, the stand-in voice) are at the top of `src/mound/radio/stations.ts` in `RADIO`.

## Hosts

Hosts are in `src/mound/radio/stations.ts`. Each has a `placeholder` (what the game shows now) and the `name` from
Jack's notes. The game shows the real name only once `confirmed: true`, so set that only after the host has said yes.
Matt Isbell (The Blue Note) and Gill Yum (River After Dark) are in as names but still unconfirmed.

## Stand-in voices (until the real DJs record)

Every DJ drop, station ID, talk segment and ad that has `text` is pre-rendered with Kokoro-82M, an open-source neural
voice (Apache-2.0 model and voices, fine for commercial use), into small mono MP3s (48 kbps, about 6 KB a second,
loudness matched to the songs). Each station's host has a distinct voice and pace, set in `CAST` at the top of
`tools/radio/voices.py`; ads rotate through 4 announcer voices; a line can be split across voices in `PARTS` (the
Neighborhood Line caller). The brand bible's radio spots render to `_shared/spots/` with their list in
`_shared/spots.json`. Hosts keep their stand-in names on screen.

- **Changed or added a line?** Run `tools/radio/voices.py` (setup at the top of the file: a Python venv with
  `kokoro-onnx`, the two model files, ffmpeg). Only changed lines render again; files no line uses are removed.
- **Got a real recording?** Put it in the station folder and set the line's `file`. Run the script again to drop the
  old render (or leave it: `file` plays first either way).
- How it plays: `file`, else `tts`, else the browser's voice (`RADIO.placeholderVoice`).

## WEVL 89.9 (live)

Off and hidden from the dial until WEVL gives written permission to rebroadcast their stream inside the game. Then, in
`src/mound/radio/stations.ts`, set `RADIO.wevl = { enabled: true, streamUrl: '<the https stream URL WEVL gives you>' }`.

## Controls

- Keyboard: **R** next station, **T** previous (also **]** and **[**).
- Phone: **RADIO ▶** next, the small **◀** previous (they show while driving).
- Controller (and phone-as-controller): tap **L1** for the next station; hold **L1** and press the D-pad
  **left/right** for previous/next.

## Test

`npm run build && npx vite preview --port 4173`, then `node tools/mound/check-radio.mjs [shot.png]` (steps the whole
dial, checks no unconfirmed host name shows, WEVL stays off the dial, no FEELS LIKE line, pause and
getting out).
