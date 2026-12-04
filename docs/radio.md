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
| 11 | AUX / Your Music | none | the player's own files |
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
- `text` is what the clip says. While a clip has `text` but its `file` is missing (not recorded yet), the game reads
  the text with the browser's voice as a stand-in. Once you add the recording, keep the `text`: it's the fallback if
  the file ever fails to load.
- `"placeholder": true` marks a stand-in song (shown with "(PLACEHOLDER)"). The music stations play the game's own
  tracks as placeholders. Once a station has 3 real songs the game skips its placeholders by itself; you can delete
  those lines then.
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

## "Feels right" suggestions

Each station has `moods` (zones, hours, rain, Sunday, a chase) from the table's "Where it feels right" column. When
another station fits where you are much better than the one you're on, a line on the radio card suggests it; tap it to
tune in. Each suggestion shows at most once every 4 minutes. Turn it off with `RADIO.nudge = false`.

## WEVL 89.9 (live)

Off and hidden from the dial until WEVL gives written permission to rebroadcast their stream inside the game. Then, in
`src/mound/radio/stations.ts`, set `RADIO.wevl = { enabled: true, streamUrl: '<the https stream URL WEVL gives you>' }`.

## AUX / Your Music

Tune to AUX and tap **PICK SONGS FROM THIS DEVICE** on the radio card (or **RADIO AUX: YOUR MUSIC** in the pause
menu). The player picks audio files on their phone or computer; they play straight from the device, shuffled, and are
never uploaded anywhere. The pick lasts until the page is closed.

## Controls

- Keyboard: **R** next station, **T** previous (also **]** and **[**).
- Phone: **RADIO ▶** next, the small **◀** previous (they show while driving).
- Controller (and phone-as-controller): tap **L1** for the next station; hold **L1** and press the D-pad
  **left/right** for previous/next.

## Test

`npm run build && npx vite preview --port 4173`, then `node tools/mound/check-radio.mjs [shot.png]` (steps the whole
dial, checks no unconfirmed host name shows, WEVL stays off the dial, the Beale-at-midnight suggestion, pause and
getting out).
