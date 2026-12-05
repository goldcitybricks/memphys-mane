# Open world asset licenses

Every downloaded asset in the open world, its license, where it came from and what the game uses it for. Budget: $0.
Rule: CC0 first; CC BY only when commercial use and changes are allowed, with the credit kept in `CREDITS.md`; never
noncommercial, editorial-only, no-derivatives, or anything ripped from a commercial game. Check each asset's own
license before it goes in (a free download is not automatically usable).

| Asset | Source | License | Used for | Files in the game |
|---|---|---|---|---|
| asphalt_02, concrete_pavement, leafy_grass, brick_wall_02, white_planks_clean, grey_roof_01, beige_wall_001, park_dirt, worn_asphalt, gravel_ground_01 | [Poly Haven textures](https://polyhaven.com/textures) | [CC0](https://polyhaven.com/license) | roads, sidewalks, grass, walls, roofs, lots | `public/assets/mound/*_diff/_nor/_arm(_lo).jpg`, `*_hi.jpg` (`tools/mound/assets.py`) |
| kloofendal_48d_partly_cloudy_puresky | [Poly Haven HDRI](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | CC0 | clear sky and the light it casts | `sky.jpg`, `sky_1k.hdr` |
| kloofendal_overcast_puresky | [Poly Haven HDRI](https://polyhaven.com/a/kloofendal_overcast_puresky) | CC0 | gray sky in cloudy and rainy weather (2027 look) | `sky_overcast.jpg`, `sky_overcast_lo.jpg` (`tools/mound/look.py`) |
| bark_brown_02 | [Poly Haven texture](https://polyhaven.com/a/bark_brown_02) | CC0 | tree bark (2027 look) | `bark_diff.jpg`, `bark_nor.jpg` |
| shrub_02 (leaf texture) | [Poly Haven model](https://polyhaven.com/a/shrub_02) | CC0 | willow oak leaves (2027 look) | `leaves.png` |
| island_tree_01 (leaf texture) | [Poly Haven model](https://polyhaven.com/a/island_tree_01) | CC0 | southern magnolia leaves (2027 look) | `leaves.png` |
| searsia_lucida (leaf texture) | [Poly Haven model](https://polyhaven.com/a/searsia_lucida) | CC0 | crepe myrtle leaves (2027 look) | `leaves.png` |
| Ultimate Animated Character Pack (17 bodies + animations) | [Quaternius via OpenGameArt](https://opengameart.org/content/ultimate-animated-character-pack) | CC0 | `?oldpeople` rigged people | `public/assets/mound/people/` |
| Universal Base Characters (male + female bodies, hair, eyebrows, skin textures) | Quaternius ([quaternius.com](https://quaternius.com)), copy fetched from the [atelier-packs release](https://github.com/WaviestSun/atelier-packs/releases) (sha256 in `tools/mound/humans/fetch.sh`) | CC0 | every street person (clothes, hats, afros, locs and props are drawn in code) | `public/assets/mound/humans/body_*.glb`, `hair.glb`, `skin*.jpg`, `hair*.jpg`, `eye.jpg` (`tools/mound/humans/build.mjs`) |
| Universal Animation Library 1 + 2 (42 of the clips) | Quaternius, copies fetched from GitHub (sha256 in `tools/mound/humans/fetch.sh`) | CC0 | walk, jog, idle, sit, phone, fights, hits, falls, dance | `public/assets/mound/humans/anims.glb` |
| Kokoro-82M (model + stock voices) | [hexgrad/Kokoro-82M](https://github.com/hexgrad/kokoro), ONNX copy from the [kokoro-onnx release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) (runner: kokoro-onnx, MIT) | Apache-2.0 (commercial use allowed); only the rendered audio ships, not the model | stand-in DJ, station ID, talk and ad voices on the car radio | `public/radio/*/voice/*.mp3`, `public/radio/_shared/spots/*.mp3` (`tools/radio/voices.py`) |
| Map data | [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL (credited on screen) | streets, buildings, land use | `memphis.json` |

Everything else in the open world (buildings, cars, clothing, props, signs) is drawn in code. Car bodies (`cars.ts`) are original designs with no real brand's shapes or badges.

Poly Haven states that all of its assets are CC0: free for any use, commercial included, no attribution required.
