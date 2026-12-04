#!/bin/sh
# The CC0 sources for the street people (tools/mound/humans/build.mjs). All by Quaternius, CC0 1.0:
#   Universal Base Characters (Standard): https://quaternius.com/packs/universalbasecharacters.html
#   Universal Animation Library 1 + 2 (Standard): https://quaternius.com/packs/universalanimationlibrary.html
# Their own site sits behind itch.io; these are byte-for-byte mirrors on GitHub, checked by SHA-256.
set -e
D=${1:-/tmp/humans-src}
mkdir -p "$D" && cd "$D"
get() { [ -f "$2" ] || curl -sfL -o "$2" "$1"; echo "$3  $2" | sha256sum -c -; }
get https://github.com/WaviestSun/atelier-packs/releases/download/packs-2/Universal-Base-Characters-Standard.zip ubc.zip fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40
get https://raw.githubusercontent.com/tilakpatell/tilakverse-assets/main/quaternius/universal-animation-library/Unreal-Godot/UAL1.glb UAL1.glb d1cb4537efa4c06a953ca951e5935062f88c2580ac68e45045592d587bddb43d
get https://raw.githubusercontent.com/tilakpatell/tilakverse-assets/main/quaternius/universal-animation-library-2/Unreal-Godot/UAL2.glb UAL2.glb ad3ae049c7d3d4846133b59dba6218fdabebe05d3aec646caef6665f6c540684
[ -d ubc ] || unzip -q ubc.zip -d ubc
echo "sources in $D"
