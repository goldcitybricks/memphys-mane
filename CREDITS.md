# Credits

**The Legend of MEMPHYS Mane** is a promotional game for MEMPHYS Water.

| Role | Credit |
| --- | --- |
| Creative director | Jack |
| First-pass pixel art | Drawn in code for this game (`tools/art`). Every PNG in `public/assets/art` is meant to be replaced by final hand-drawn art. |
| Music | Original chiptune made for this game (`tools/audio`): "Pit Stop" (Mission 1, Hip Hop station), "Back Door Soul" (title, Soul station), "River Keeper" (Mission 2, Soul station), "Jackal March" (Mission 2 boss), "Fight Night" (Mission 3, Hip Hop station), "Bridge Run" (Mission 4, Blues and Rock station), "The Plant" (Mission 5, Hip Hop station), "Capping Line" (Mission 5 boss), "Beale Below" (Mission 6, Blues and Rock station), "Echo Hall" (Mission 6, Soul station), "Driller" (Mission 6 boss, Blues and Rock station), "Do I Know You" (Mission 6 ending, reused for the Mission 7 reveal), "Crowe Live" (Mission 7, Hip Hop station), "Signal Lost" (Mission 7 encore), "The Loop" (Mission 8, Soul station), "Convoy" (Mission 8 final lap), "The Gigantum" (Mission 9, Hip Hop station), "Cold Storage" (Mission 9 boss), "The Source" (Mission 10, Victor), "Pharaoh of DeNile" (Mission 10 boss), "Memphis Remember" (Mission 10 finale, a steady beat for the super), "Royal by Nature" (end credits), victory jingle. Big Blue's engine is a live synth in the game. |
| Sound effects | Original, synthesized for this game (`tools/audio`). No third-party samples. |
| Engine | [Phaser 3](https://phaser.io), MIT License |
| Build tools | Vite (MIT), TypeScript (Apache 2.0), pngjs (MIT) |

All audio and art here is original to the project, except the Open World's photo textures and sky, listed below.

Open World photo textures and sky (all CC0, from [Poly Haven](https://polyhaven.com), no attribution required, credited anyway): asphalt_02, concrete_pavement, leafy_grass, brick_wall_02, white_planks_clean, grey_roof_01, beige_wall_001, park_dirt, worn_asphalt, gravel_ground_01 (plus the 2k color photos of several of them, for the High setting), and the kloofendal_48d_partly_cloudy_puresky HDRI. They live in `public/assets/mound/` and `tools/mound/assets.py` rebuilds them from the downloads. Open World people (CC0, from Quaternius's [Ultimate Animated Character Pack](https://opengameart.org/content/ultimate-animated-character-pack), no attribution required, credited anyway): 17 of the bodies and their Idle, Walk, Victory, SitDown, StandUp, PickUp, RecieveHit and Defeat animations, recolored per person in the game. They live in `public/assets/mound/people/` and `tools/mound/people/convert.html` rebuilds them from the pack's FBX files. The MEMPHYS can label and billboard (`memphys_label.jpg`, `memphys_board.jpg`) are MEMPHYS Water's own brand art. When Memphis artists' tracks replace the placeholder music, each gets written permission and a credit line here and in the in-game credits (`src/scenes/credits.ts`).

Open World 2027 look (all CC0, from [Poly Haven](https://polyhaven.com), no attribution required, credited anyway): the kloofendal_overcast_puresky HDRI (the gray sky in cloudy and rainy weather), the bark_brown_02 texture (tree bark), and single leaves cut from the leaf textures of the shrub_02 (willow oak), island_tree_01 (southern magnolia) and searsia_lucida (crepe myrtle) models. `tools/mound/look.py` rebuilds them; every asset, its license and its source page are listed in `docs/asset-licenses.md`.

## Map data

The real Memphis map (`?real`, `public/assets/mound/memphis.json`) is built from OpenStreetMap data,
© OpenStreetMap contributors, available under the Open Database License (ODbL 1.0):
https://www.openstreetmap.org/copyright. The file is a derived database made by `tools/mound/osm_build.py`
and is shared under the same license. So are the building registry files (`registry.json`, `registry-tags.json`,
made by `tools/mound/osm_registry.py`), which record what OpenStreetMap says each building is. The game shows "© OpenStreetMap contributors" on screen and on the big map.

The ground's real hills and dips (`public/assets/mound/terrain.png`) come from the USGS 3D Elevation Program
(3DEP) bare-earth elevation model, a U.S. Government work in the public domain, read through the AWS Terrain
Tiles open dataset (https://registry.opendata.aws/terrain-tiles/). `tools/mound/terrain_build.py` bakes them.

## Places and names

Uncle T's Pit is fictional. Its look is based on the building at Park & Airways in Orange Mound, with fictional names on every sign. No real people, teams, mascots or brand logos appear in the game other than MEMPHYS. The drive-out cars are generic sedans with no badges. Old Memphis in Mission 2 is an imagined version of ancient Memphis, Egypt; its temple paintings are decorative patterns, not real hieroglyphic writing. Mid-South Coliseum in Mission 3 is a real Memphis landmark used as a backdrop; DeNile Water, Pip, AetherCorp and the fight night are fictional, and the fan signs and banners use made-up names only. The Hernando-DeSoto Bridge, the Pyramid and downtown Memphis in Mission 4 are real landmarks drawn as backdrops (the Pyramid carries no signs); Big Blue, the drive-out sedans and the AetherCars are generic shapes with no badges or logos, and the billboards advertise only MEMPHYS and the game's fictional DeNile and AetherCorp. Presidents Island in Mission 5 is a real Memphis industrial port used as a backdrop; the DeNile plant, its workers and the Foreman are fictional. Beale Street in Mission 6 is a real Memphis street used as a backdrop; every club and sign on it uses a made-up name, the tunnels under it are imagined, and the ghost musicians in the murals are generic figures, not real people. Tom Lee Park and the riverfront in Mission 7 are real Memphis places used as backdrops; the concert, Victor Crowe, Crowe Prime, AetherCorp and The Gigantum are fictional, Victor is not modeled on any real person, and the livestream chat uses made-up handles. I-240 and its exit street names in Mission 8 are real Memphis roads used as backdrops; the rib spot billboard names no business, the interstate shield is drawn generically, and O.G.'s convoy, the gantries and The Gigantum (placed off a made-up "last exit", not at any real site) are fictional. The Gigantum in Mission 9 is fictional and not placed at any real data center site; its techs, drones and memory banks are made up, and the neighborhood names on the memory banks (Orange Mound, Whitehaven, Frayser, Midtown) are real Memphis neighborhoods used as places, with no real people. The aquifer numbers on the plant's signs and the Aquifer Fact cards come from the story bible's sourced fact list (MLGW, CAESER, Protect Our Aquifer).
