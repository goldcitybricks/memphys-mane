# Exterior kit: corrections list

Every kit building's record carries an `approx` list. This file lists what is estimated so it can be corrected from photos or a survey. Generated from `root.userData.records` (see `docs/exterior-kit.md`).

- **roof**: the roof form is assumed (OSM has no roof shape for these buildings).
- **height**: no `building:levels` in OSM, so the height is the map builder's default.
- **entrance**: the door is placed by rule (no door or walk seen, or a narrow lot where it may be on the side).

## By block

| Block | District | Buildings | Roof assumed | Height assumed | Entrance by rule |
|---|---|---|---|---|---|
| `dallas-melrose` | orangeMound | 38 | 38 | 38 | 3 |
| `cooper-young` | cooperYoung | 9 | 9 | 7 | 0 |
| `south-main-ge-patterson` | southMain | 27 | 27 | 18 | 23 |
| `east-parkway-approach` | fairgrounds | 19 | 19 | 19 | 0 |
| `union-midtown` | midtown | 17 | 17 | 17 | 8 |
| `mclean-central-gardens` | midtown | 4 | 4 | 4 | 0 |
| `mclean-apartments` | midtown | 4 | 4 | 4 | 0 |
| `overton-square` | overtonSquare | 22 | 22 | 21 | 0 |
| `poplar-tucker` | overtonPark | 4 | 4 | 3 | 0 |
| `cleveland-concourse` | crosstown | 5 | 5 | 5 | 2 |
| `marshall-edge` | medical | 13 | 13 | 13 | 4 |
| `madison-campus` | medical | 6 | 6 | 5 | 0 |
| `main-at-union` | downtown | 2 | 2 | 2 | 0 |
| `union-to-front` | downtown | 6 | 6 | 4 | 0 |
| `beale-to-forum` | beale | 4 | 4 | 4 | 0 |
| `union-to-riverside` | riverfront | 4 | 4 | 2 | 0 |
| `island-drive` | mudIsland | 3 | 3 | 3 | 0 |
| `river-park` | mudIsland | 1 | 1 | 0 | 1 |
| `north-main-pinch` | uptown | 15 | 15 | 15 | 0 |
| `north-6th-houses` | uptown | 6 | 6 | 6 | 1 |
| `mclemore-college` | southMemphis | 26 | 26 | 26 | 0 |

## Entrances placed by rule

These are the ones a player is most likely to notice. Check each against a photo and move the door if needed.

- `dallas-melrose`: `2233_2116`, `2266_2006`, `2271_2019`
- `south-main-ge-patterson`: `-5400_-402`, `-5395_-342`, `-5350_-337`, `-5348_-348`, `-5343_-357`, `-5346_-364`, `-5346_-372`, `-5404_-365`, `-5404_-373`, `-5392_-380`, `-5405_-389`, `-5411_-425`, `-5406_-435`, `-5346_-379`, `-5342_-386`, `-5344_-394`, `-5335_-401`, `-5343_-410`, `-5333_-416`, `-5338_-425`, `-5395_-350`, `-5424_-339`, `-5417_-339`
- `union-midtown`: `-177_-618`, `-560_-685`, `-228_-621`, `-37_-614`, `-44_-596`, `-75_-621`, `-162_-636`, `-422_-659`
- `cleveland-concourse`: `-1307_-2291`, `-1151_-2354`
- `marshall-edge`: `-3506_-1039`, `-3463_-1074`, `-3443_-1055`, `-3588_-1191`
- `river-park`: `-5301_-2141`
- `north-6th-houses`: `-3745_-2939`

## Landmark slots

Kept slots are left exactly as the existing landmark code builds them. Placeholder slots get a kit building now (venue, storefront) that a custom model replaces on the same anchor and footprint.

| Slot | Name | Kind | Height (m) |
|---|---|---|---|
| `orangeMound/historic-melrose` | Memphis Public Libraries Orange Mound Branch | kept | 9.0 |
| `southMain/central-station` | The Central Station Memphis, Curio Collection by Hilton | kept | 28.2 |
| `southMain/arcade-restaurant` | southMain/arcade-restaurant | kept | 4.0 |
| `fairgrounds/university-theater` | University Theater | kept | 9.0 |
| `fairgrounds/mid-south-coliseum` | Mid-South Coliseum | kept | 9.0 |
| `overtonSquare/playhouse-on-the-square` | Playhouse on the Square | placeholder | 9.0 |
| `overtonSquare/circuit-playhouse` | Circuit Playhouse | placeholder | 9.0 |
| `overtonSquare/hattiloo-theatre` | Hattiloo Theatre | placeholder | 9.0 |
| `overtonPark/brooks-museum` | Brooks Museum of Art | kept | 9.0 |
| `overtonPark/levitt-shell` | Levitt Shell | kept | 6.0 |
| `overtonPark/art-lofts` | Art Lofts @ Overton | placeholder | 18.0 |
| `crosstown/concourse` | Crosstown Concourse | kept | 40.0 |
| `crosstown/theater` | Crosstown Theater | kept | 9.0 |
| `medical/le-bonheur` | Le Bonheur Children's Hospital | kept | 18.0 |
| `downtown/cotton-exchange` | Cotton Exchange Building | kept | 45.0 |
| `downtown/88-union` | 88 Union Center | kept | 54.0 |
| `beale/first-baptist-beale` | First Baptist Church Beale Street | kept | 11.0 |
| `beale/fedexforum` | FedExForum | kept | 11.2 |
| `mudIsland/river-park-center` | Mud Island | placeholder | 11.2 |
| `southMemphis/stax-museum` | Stax Museum | kept | 9.0 |
| `southMemphis/stax-music-academy` | Stax Music Academy | kept | 9.0 |
