// Real mural photos. Jack's call (Dec 2026): show the real artwork, credited to its artist and to the site that lists
// it, and take any piece down if its artist asks. Until a mural has a photo here, its wall in the game is our own
// stand-in painting with the title and the artist's name on it.
//
// Add a photo: save it as public/assets/mound/murals/<ID>.jpg (about 1024 px on the long side, JPEG quality ~80, so
// phones stay light) and add a line below with who took the photo. The wall shows it when Mane walks up, and the
// mural's page and the MURAL MAP show it too. IDs are in docs/murals-inventory.md.
//
// Take one down: add its ID to PULLED. It leaves the city, the map, the album and the completion count (a save that
// already found it keeps the ID harmlessly).
export const MURAL_ART: Record<string, { photo: string }> = {
  // M022: { photo: 'Photo: Jack, 2026' },
};

export const PULLED = new Set<string>([
  // 'M022',
]);

export const muralPhoto = (id: string) => `assets/mound/murals/${id}.jpg`;
