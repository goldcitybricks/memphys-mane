# Site kits: what a building is for

The district facade kit (`docs/exterior-kit.md`) decides how an ordinary building looks. The site kits are a second
layer on top: OpenStreetMap decides what the building **is**, and a kit for that category dresses its lot.

| Piece | File |
| --- | --- |
| Registry builder (reads the same OSM tiles as `osm_build.py`) | `tools/mound/osm_registry.py` |
| Registry, loaded with the map | `public/assets/mound/registry.json` (about 120 KB) |
| Original tags and reasons, loaded only by the inspector | `public/assets/mound/registry-tags.json` |
| Kits | `src/mound/sitekits.ts` |
| Developer inspector (`mound.html?inspect`, aim and press I) | `src/mound/inspector.ts` |

Rebuild after a map rebuild:

    python3 tools/mound/osm_registry.py <folder of .osm tiles> public/assets/mound/memphis.json public/assets/mound

## Confidence

| Level | Meaning |
| --- | --- |
| Verified | The building's own OSM tags name its use, or a business POI node stands inside its footprint |
| Verified (broad) | Only a class is tagged (building=commercial, retail, industrial), not the business |
| Inferred | Worked out from where it stands: inside a campus or fuel lot, a landuse area, or a bare pump canopy next to a small store |
| Unknown | building=yes and nothing else |

POIs join the footprint that **contains** them, never the nearest one. What a kit adds (pumps, bollards, a trailer, a
school bus, prices on a sign) is generated to suit the category, not real-world data; the inspector lists it as such.

## The eight starter kits

| Kit | Categories | Pieces |
| --- | --- | --- |
| Gas station | registry gas sites (store + canopies) | the mapped canopy drawn open, pump islands, dispensers, bollards, under-canopy lights, concrete apron, ice chest, propane cage, air and water machine, price sign, stalls, lot lights, dumpster. A fuel POI with no canopy mapped gets a generated one if the forecourt is deep enough |
| Church | church | steeple and cross (not on mosques, synagogues, temples, Kingdom Halls), letter board with the mapped name |
| Restaurant / fast food | restaurant, fast_food, cafe, bar | pylon with a trade word from the cuisine (BAR-B-Q, CHICKEN, PIZZA ...), drive-thru lane and menu board, patio tables, dumpster |
| Corner store | convenience, liquor | bollards, ice chest, propane, trash can, security lights, pylon when set back, dumpster |
| School | school, childcare, college | flagpole, monument sign with the mapped name, bike rack, school bus where there's room (colleges: the sign only) |
| Warehouse | warehouse, industrial, storage | dock or roll-up doors on the wall with a clear apron, bumpers, dock lights, a parked trailer, pallets |
| Auto shop | auto, car_wash | service bay doors, tire stacks, an oil drum |
| Parking lot | amenity=parking areas | stall stripes and light poles inside the mapped lot |

District styling (canopy and sign colors, what pylons and monuments stand on, steeple finish, bollard color, paint
age) is the `STYLE` table in `sitekits.ts`. Real brands never appear: signs use a trade word until Jack approves a
game name for the brand. Hero landmarks, the hand-surveyed kit blocks and the dressed Downtown facades are skipped.

Cost: plans and colliders are made once when the world is built; only near chunks draw the pieces, baked into the
same per-material meshes as the kit buildings. Phones skip the parking stripes, school buses and trailers.

## Brands

Real brands never show on a sign. `src/mound/brands.json` maps each OpenStreetMap brand to the game name Jack
approved (3 Dec 2026, all 107 brands found in the play area). The registry records each building's brand (`br`): its
own brand tag, a branded POI inside it, or a name that starts with a known brand (business buildings only). Shop sign
bands (kitcity.ts, kitblocks.ts), pylons and gas price signs (sitekits.ts) and delivery stops show the game name; a
brand with no game name yet gets the trade word. A gas station's store takes the fuel brand, not a food counter inside.
