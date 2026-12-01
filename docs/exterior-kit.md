# Exterior building kit

This is how ordinary buildings in the real-map open world are rebuilt from reusable parts. It follows Jack's *MEMPHYS Open World: Exterior Building Developer Guide*. Hero landmarks (The Mallard/Peabody, Sterick, Moon Studio, the Lorraine and so on) keep their own hand-built files. Every other building on a surveyed block comes from the kit, on its real OpenStreetMap footprint and height.

## Files

| File | What it holds |
|---|---|
| `src/mound/kit.ts` | Shells, exterior pieces, shared materials, the opening and sign atlases, the 15 district presets, and the building record type |
| `src/mound/kitblocks.ts` | The surveyed blocks (`BLOCKS`), landmark slots (`SLOTS`), brand renames (`RENAME`), and the builder that turns a block into meshes, records and yard trees |
| `src/mound/real.ts` | Calls `buildKitBlocks` once at load. It skips the kit's buildings in the plain chunk builder and forwards night and distance updates |

## The kit

**Residential shells** (`buildHouse`): `frontGable` (narrow, gable to the street, part porch with a hip roof), `porchBungalow` (low side gable sweeping over a full-width porch), `brickCottage` (low hip, stoop with a gabled hood), `twoStoryPorch` (two stories, hip, chimney, one-story porch), `townhouse` (two stories, steep front gable, stoop), `duplex` (two doors, two walks' worth of steps, full porch).

**Commercial shells** (`buildCommercial`, on the real outline): `storefront`, `cornerShop` (a corner entrance on both faces), `serviceGarage` (alternating roll-up doors and shop bays), `warehouseBay` (tall loft stories, deep openings, mixed ground floors), and `institutional` and `venue`, which use the same wall and opening system with their own presets.

**Pieces**: real recessed openings (`wallWith`: the solid wall is cut around each opening, with jambs, head and sill going back into the wall and the glass or door at the back), projecting sills and lintels, bricked-in infill with a small sash, foundations (brick piers with dark crawlspace gaps, block, painted band), eave trim and corner boards, gable and hip roofs, gable vents, porch decks, square posts, brick piers with tapered columns, iron columns, rails left open at the steps, steps that always end on the ground, stoop hoods, porch lights, house number plaques, sign bands, canvas awnings with valances, cornices, parapets with inside faces and coping, raised parapet panels, and rooftop units.

**Materials** (each kept separate so it can be changed alone): red brick, buff brick, painted brick, lap siding, concrete block, stone, stucco, shingles, standing seam, flat roof membrane, trim paint, metal, awning canvas, walks, driveways. Night states are separate materials too: house windows that come on, house windows that stay dark, doors, shop windows, signs, house numbers and porch lights. Each has its own day and night brightness.

**Ground floors** on commercial faces are one of `shop` (display glass over a bulkhead, a recessed door 1 m deep, a transom), `adapted` (new glass set deep in an old loading opening), `loading` (a steel roll-up door), or `infill` (bricked in, lighter newer brick, a small sash).

## District presets

`DISTRICTS` in `kit.ts` has a row for each of the 15 districts in the guide's table. Each row has a residential preset and/or a commercial preset: the shell mix, wall materials and tints, trims, roofs, foundations, porch posts, floor height, porch depth, yard tree share, bay width, ground floor mix, upper window type, reveal depth, infill share, awnings, sign colors and generic trade words. A residential side street and a commercial corridor in the same district use different presets.

The rows other than Orange Mound, Cooper-Young and South Main are first guesses from the guide's text. Tune them when that district's block is surveyed.

## The surveyed blocks (first milestone)

| Block | Code | What's built |
|---|---|---|
| Orange Mound, Dallas St across from Historic Melrose (the Orange Mound library), Spottswood to Park | `dallas-melrose` | 38 houses on both sides. The observed footprint, setback and street side are kept. Narrow lots always get the front gable, and no two neighbors on one side share a shell. Front walks run to the back of the sidewalk, driveways go on whichever side has room, and there are front and back yard oaks and magnolias, porch lights and house numbers |
| Cooper & Young | `cooper-young` | The storefront buildings on the four corners and along both streets. The corner vertex gets a corner entrance on both faces. OSM business names go on the sign bands, and national brands get a plain word (`RENAME`) |
| South Main, Butler to G.E. Patterson | `south-main-ge-patterson` | The warehouse and storefront block on both sides of Main: tall stories, deep loft openings, mixed shop, adapted, loading and infilled bays, service doors on the alley sides, and real tenant names |

The Orange Mound houses near Park Ave are still built by `orangemound.ts` (the first row on Park). The kit skips them.

## Landmark slots

`SLOTS` in `kitblocks.ts` reserves landmark buildings on kit blocks: Historic Melrose, Central Station and the Arcade (which `downtown.ts` already dresses). The kit leaves them standing as they are and records each one's ID, OSM footprint, anchor (footprint centre), height and ground level in `root.userData.slots`. A custom model goes on the same anchor later, and the footprint does not move.

## Building records

Every kit building gets a `BuildingRecord` (see `kit.ts`) in `root.userData.records`. The fields follow the guide's minimum record:

- **ID**: `district/block/x_z`, from the footprint's rounded centre. It is stable across map rebuilds.
- **Placement and form**: footprint, front and secondary frontage, setback, shell, stories, height, roof, and ridge.
- **Façade and materials**: door, porch, steps, bays, ground floor kinds, awnings, sign, wall, trim, foundation and roof.
- **Site and states**: walk, driveway and tree, the entrance anchor, and the night parts.
- **Source**: the source, plus what was observed and what is estimated.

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
5. Test: run a build check, then take one small day screenshot and one small dusk screenshot of the block.

## Performance

Each block bakes into one mesh per material, about fifteen draw calls for the whole block. Shells and roofs draw out to 700 m. Porch posts, rails, steps, awnings, trim, walks and driveways draw only within 180 m. On low-spec devices, sills, lintels, corner boards, rails, awnings, chimneys, stoop hoods and side windows are left out, and nothing casts shadows. The kit's materials are made once and shared by every block.
