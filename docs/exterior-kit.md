# Exterior building kit

This is how ordinary buildings in the real-map open world are rebuilt from reusable parts. It follows Jack's *MEMPHYS Open World: Exterior Building Developer Guide*. Hero landmarks (The Mallard/Peabody, Sterick, Moon Studio, the Lorraine and so on) keep their own hand-built files. Every other building on a surveyed block comes from the kit, on its real OpenStreetMap footprint and height.

## Files

| File | What it holds |
|---|---|
| `src/mound/kit.ts` | Shells, exterior pieces, shared materials, the opening and sign atlases, the 15 district presets, the block presets (`BLOCK_PRESETS`), the site pieces (`site`), and the building record type |
| `src/mound/kitblocks.ts` | The surveyed blocks (`BLOCKS`), landmark slots (`SLOTS`), brand renames (`RENAME`), and the builder that turns a block into meshes, records and yard trees |
| `src/mound/kitcity.ts` | The city-wide pass: every other ordinary house and low shop building gets a kit shell picked by its district and area |
| `src/mound/real.ts` | Calls `buildKitBlocks` once at load. It skips the kit's buildings in the plain chunk builder and forwards night and distance updates |

## The kit

**Residential shells** (`buildHouse`): `frontGable` (narrow, gable to the street, part porch with a hip roof), `porchBungalow` (low side gable sweeping over a full-width porch), `brickCottage` (low hip, stoop with a gabled hood), `twoStoryPorch` (two stories, hip, chimney, one-story porch), `townhouse` (two stories, steep front gable, stoop), `duplex` (two doors, two walks' worth of steps, full porch).

**Commercial shells** (`buildCommercial`, on the real outline): `storefront`, `cornerShop` (a corner entrance on both faces), `serviceGarage` (alternating roll-up doors and shop bays), `warehouseBay` (tall loft stories, deep openings, mixed ground floors), `townRow` (row houses with stoops), and `institutional` and `venue`, which use the same wall and opening system with their own presets.

**Pieces**: real recessed openings (`wallWith`: the solid wall is cut around each opening, with jambs, head and sill going back into the wall and the glass or door at the back), projecting sills and lintels, bricked-in infill with a small sash, foundations (brick piers with dark crawlspace gaps, block, painted band), eave trim and corner boards, gable and hip roofs, gable vents, porch decks, square posts, brick piers with tapered columns, iron columns, rails left open at the steps, steps that always end on the ground, stoop hoods, porch lights, house number plaques, sign bands, canvas awnings with valances, cornices, parapets with inside faces and coping, raised parapet panels, and rooftop units.

**Materials** (each kept separate so it can be changed alone): red brick, buff brick, painted brick, lap siding, concrete block, stone, stucco, shingles, standing seam, flat roof membrane, trim paint, metal, awning canvas, walks, driveways. Night states are separate materials too: house windows that come on, house windows that stay dark, doors, shop windows, signs, house numbers and porch lights. Each has its own day and night brightness.

**Ground floors** on commercial faces are one of:

- `shop`: display glass over a bulkhead, a recessed door 1 m deep, a transom.
- `adapted`: new glass set deep in an old loading opening.
- `loading`: a steel roll-up door.
- `infill`: bricked in, lighter newer brick, a small sash.
- `theater`: a recess 1.8 m deep with glass doors at the back, and a marquee with the name, a second line and bulbs (the venue's entrance bay).
- `lobby`: full-height glass, with an optional drop-off canopy, a DROP-OFF sign, bollards and yellow curb paint (`institutional`).
- `band`: ribbon windows (`institutional`).
- `stoop`: a row-house door with stoop, steps and a lamp (`townRow`).
- `court`: a small door, a window and a lamp, on faces toward a courtyard.

Blade signs (vertical, lit at night) can hang off the bays of a block that asks for them (Beale).

**Site pieces** (`site` in `kit.ts`): masonry piers, gates with a named beam, light poles and stadium light towers, pavilions, kiosks, benches, paths, parking stripes, fences, and, set at absolute terrain height, bluff stairs and retaining walls.

## District presets

`DISTRICTS` in `kit.ts` has a row for each of the 15 districts in the guide's table. Each row has a residential preset and/or a commercial preset: the shell mix, wall materials and tints, trims, roofs, foundations, porch posts, floor height, porch depth, yard tree share, bay width, ground floor mix, upper window type, reveal depth, infill share, awnings, sign colors and generic trade words. A residential side street and a commercial corridor in the same district use different presets.

**Block presets** (`BLOCK_PRESETS`) set rules for one area where a district holds several distinct ones: `fairgroundsEdge`, `unionAve` and `centralGardens` (both Midtown), `overtonSquare`, `poplarPark`, `crosstownCleveland`, `edge` and `campus` (both Medical District), `mainStreet` and `frontStreet` (both Downtown), `bealeBlock`, `riverPark`, `harborTown`, `pinch`, `uptownRes`, `soulsville`, `glenview` and `frenchFort`. A block names its preset; a block without one uses its district's row.

## The surveyed blocks

The first three blocks were the quality bar (approved). The other 12 districts each have one continuous segment chosen to show the arrival, the buildings up close and the way out.

| Block | Code | What's built |
|---|---|---|
| Orange Mound, Dallas St across from Historic Melrose, Spottswood to Park | `dallas-melrose` | 38 houses on both sides: observed footprint, setback and street side; narrow lots get the front gable; no two neighbors share a shell; walks, driveways, yard trees, porch lights and house numbers |
| Cooper & Young | `cooper-young` | The storefronts on the four corners and along both streets, with a corner entrance on the corner vertex and real local names |
| South Main, Butler to G.E. Patterson | `south-main-ge-patterson` | The warehouse and storefront block: tall stories, deep loft openings, mixed ground floors, service doors on the alleys |
| South Main, Beale down to G.E. Patterson | `south-main-beale-patterson` | The rest of the South Main strip that the downtown dressing and the landmarks leave plain (about 40 buildings) in the same warehouse and storefront kit; civic names only, so chains and shops get trade words |
| South Main, G.E. Patterson to past Crump | `south-main-central-station` | The plain warehouses and shops south of the G.E. Patterson corner, same kit; Central Station itself stays plain for a landmark pass |
| South Main in French Fort | `south-main-french-fort` | The house-scale stretch (about 20 buildings) on the French Fort preset |
| South Main in Soulsville | `south-main-soulsville` | The house-scale stretch (about 15 buildings) on the Soulsville preset |
| Fairgrounds, East Parkway approach | `east-parkway-approach` | The houses facing the park, light poles down the park side, a LIBERTY PARK gate with ticket kiosks, a path in and light towers, and a separate fenced service edge with a guard booth and striped parking |
| Midtown, Union Ave | `union-midtown` | Freestanding shops with curb cuts |
| Midtown, McLean turnoff (Central Gardens side) | `mclean-central-gardens`, `mclean-apartments` | Houses with deeper setbacks, deep porches and shade, and a row of apartments with stoops |
| Overton Square, Madison & Cooper | `overton-square` | Theater marquees on the street, smaller doors and windows on the courtyard faces |
| Overton Park, Poplar & Tucker | `poplar-tucker` | Gate piers at Kenilworth Place, low stone walls, a path, benches and layered trees |
| Crosstown, Cleveland | `cleveland-concourse` | Small storefronts on the approach to the Concourse (kept as is) |
| Medical District, Union & Marshall | `marshall-edge` | Low painted-brick shops and garage doors |
| Medical District, the campus on Madison | `madison-campus` | Larger wings, glass lobbies and drop-off canopies |
| Downtown, Main at Union | `main-at-union` | Close-set storefronts with readable doors |
| Downtown, Union to Front | `union-to-front` | Bigger masses and fewer, larger entrances |
| Beale, toward the arena | `beale-to-forum` | Narrow brick bays, blade signs and recessed entries |
| Riverfront, Union down to Riverside | `union-to-riverside` | Retaining walls along the drop, bluff stairs, a riverside path with pavilions, a kiosk, benches and lights |
| Mud Island, Island Drive | `island-drive` | Village-scale rows on Island Drive |
| Mud Island, River Park | `river-park` | Its own preset (park buildings) |
| Uptown, North Main (the Pinch) | `north-main-pinch` | North Main storefronts |
| Uptown, North 6th | `north-6th-houses` | A residential block |
| South Memphis, McLemore & College | `mclemore-college` | Storefronts at house scale around the corner, houses beyond |

The Orange Mound houses near Park Ave are still built by `orangemound.ts`. Most of Beale, Main and the riverfront are already dressed by `downtown.ts`, `courtsquare.ts` and `riverfront.ts`, so the kit takes only the buildings those leave plain.

**Outside the map.** Harbor Town Square and the Greenlaw Addition are north of the map's edge, so Mud Island uses Island Drive and River Park, and Uptown uses North 6th. Extending the map is a change to `tools/mound/osm_build.py`.

**Names.** The first three blocks show real local business names. The new blocks show only civic and historic names (and schools, hospitals and museums). Other businesses get a trade word (BBQ, BEAUTY, MARKET) until Jack approves game names.

## City-wide pass

Every ordinary house and low shop building that isn't on a surveyed block or a landmark gets a kit shell (`kitcity.ts`). The surveyed blocks stay hand-tuned and win where they exist.

- **District and area.** A building's district is the nearest neighborhood name on the big map (`REAL_ZONES`), with Mud Island by its own box. Inside a district, an area preset applies: Central Gardens for Midtown's houses between Union and Central, Union Avenue's freestanding shops for Midtown's big streets, the Edge for most of the Medical District and the campus for its big buildings, Main or Front downtown, the Pinch and Uptown houses, Soulsville, Glenview and French Fort in South Memphis, and so on.
- **Houses** (`r` 1, up to 320 m² and 10 m tall) face the nearest street, get a shell from the area's mix (narrow lots get the front gable, and neighbors don't share a shell), a walk to the sidewalk, a driveway where there is room, and yard trees. Bigger apartment blocks keep the plain box for now.
- **Shops** (4.4 to 30 m tall, up to 6,000 m², not civic) get the area's commercial shell on their real outline, storefronts on the faces toward a street, a corner entrance where two streets meet, and service doors toward alleys. Signs show civic and historic names; other businesses get a trade word.
- **Only near the player.** The chunks within one chunk of the player (a 600 m square) are built with the kit. Farther chunks keep the plain boxes, and a chunk is rebuilt when it changes between the two. Each building's plan is worked out once, so it looks the same every time, and yard trees stand in far chunks too.
- **Cost.** On the low-spec setting, a street view draws about 100 more draw calls than before (roughly 430 to 570 instead of 340 to 480), with about the same triangle count. A near chunk takes about 20 ms longer to build than a plain one. Signs are drawn once per word and color into a shared 2048 px atlas.
- **Approximations.** Everything in this pass is estimated from the footprint: roof form, stories (from the OSM height), the front door, and the materials. Survey a block into `BLOCKS` to correct it.

## Landmark slots

`SLOTS` in `kitblocks.ts` reserves landmark buildings on kit blocks. Each slot records its ID, name, OSM footprint, anchor (footprint centre), height and ground level in `root.userData.slots`. A custom model goes on the same anchor later, and the footprint does not move.

- **Kept** slots are left exactly as the existing code builds them (Historic Melrose, Central Station, the Arcade, the Mid-South Coliseum, the Brooks, the Levitt Shell, Crosstown Concourse, Le Bonheur, the Cotton Exchange, FedExForum, the Stax Museum and others).
- **Placeholder** slots get a kit building now (Playhouse on the Square, Circuit Playhouse and Hattiloo get a venue with a marquee; the Art Lofts and the River Park centre get a kit shell), so the street reads right until the custom model arrives.

The full list, with which are kept and which are placeholders, is in `docs/exterior-corrections.md`.

## Building records

Every kit building gets a `BuildingRecord` (see `kit.ts`) in `root.userData.records`. The fields follow the guide's minimum record:

- **ID**: `district/block/x_z`, from the footprint's rounded centre. It is stable across map rebuilds.
- **Placement and form**: footprint, front and secondary frontage, setback, shell, stories, height, roof, and ridge.
- **Façade and materials**: door, porch, steps, bays, ground floor kinds, awnings, sign, wall, trim, foundation and roof.
- **Site and states**: walk, driveway and tree, the entrance anchor, and the night parts.
- **Source**: the source, plus what was observed and what is estimated.
- **Approximations** (`approx`): `roof` when the roof form is assumed, `height` when OSM has no level count, `entrance` when the door is placed by rule. `docs/exterior-corrections.md` lists them by block.

To log a defect, use the building ID and the view. In the browser console:

```js
let kb; __mound.scene.traverse(o => { if (o.name === 'kit-blocks') kb = o; });
kb.userData.records.filter(r => r.block === 'cooper-young')
```

## Adding a block

1. Add an entry to `BLOCKS` with the district, the use (`residential` or `commercial`), the street regexes (main street first, then the cross street), a centre and radius (plus a z range if needed), the largest setback that still counts as facing the street, and the source notes.
2. If a landmark stands on the block, add it to `SLOTS`.
3. If a sign would carry a national brand, add a rename to `RENAME` for Jack to approve.
4. Tune the district's preset in `DISTRICTS` from Jack's photos.
5. If the block needs site pieces (gates, stairs, pavilions), add a `site(ctx)` function. `root.userData.site` lists what each block placed.
6. Test: run a build check, then take one small day screenshot and one small dusk screenshot of the block.

## Performance

Each block bakes into one mesh per material, about fifteen draw calls for the whole block. Pieces set at absolute height (stairs, retaining walls) bake into a separate group that the terrain bend skips. Shells and roofs draw out to 700 m. Porch posts, rails, steps, awnings, trim, walks and driveways draw only within 180 m. On low-spec devices, sills, lintels, corner boards, rails, awnings, chimneys, stoop hoods and side windows are left out, and nothing casts shadows. The kit's materials are made once and shared by every block.
