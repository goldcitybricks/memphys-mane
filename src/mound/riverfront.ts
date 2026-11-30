// The riverfront, from the Pyramid down to the South Bluffs, from Jack's aerial shots (30 Nov 2026): the buildings
// between the river and Main get their real height, wall color and window pattern through Court Square's facade kit
// (one painted bay per building, no hand-built detail). Heights are from the real buildings' floor counts; colors and
// window patterns follow the photos. Painted in our own style; no photo pixels are used.
import type { Spec } from './courtsquare';

export const RIVERFRONT_SPECS: Spec[] = [
  // ---- the civic center and the north end of Front
  { n: 'Clifford Davis-Odell Horton Federal Building', h: 47, wall: '#f0f0ec', trim: '#e4e4e0', win: 'grid', bay: 1.7, base: 6, baseC: '#30363c', piers: true },
  { n: 'Comfort Inn Downtown', h: 40, wall: '#ebe8e2', trim: '#d2cdc4', win: 'grid', bay: 3.2, base: 4.5, baseC: '#3a3a3c' },
  { n: 'Claridge House', h: 68, wall: '#d6d4ce', trim: '#bcb8b0', win: 'strip', bay: 4.2, base: 5, baseC: '#2e3236' },
  { n: 'Raymond James Tower', h: 105, wall: '#94705e', trim: '#7e5e4e', win: 'grid', bay: 2.6, base: 8, baseC: '#2e2a28' },
  { n: '100 North Main', h: 131, wall: '#ecebe6', trim: '#d6d4cc', win: 'grid', bay: 2.2, base: 6, baseC: '#2e3236', piers: true, top: '#e2e0d8' },
  { n: 'Courtyard Memphis Downtown', h: 14, wall: '#e4ded2', trim: '#c8bfae', win: 'grid', bay: 3.4, base: 4.2 },
  { n: 'MOXY Memphis Downtown', h: 24, wall: '#9a5a44', trim: '#e0d0b4', win: 'grid', bay: 2.8, brick: true, base: 4.4 },
  // ---- Madison to Union: the old terra-cotta and brick towers along Front and Main
  { n: 'Falls Building', h: 45, wall: '#e8e2d4', trim: '#d4cab4', win: 'pair', bay: 2.8, base: 5, top: '#ddd4c0' },
  { n: 'SpringHill Suites', h: 28, wall: '#dcd8d0', trim: '#c4beb2', win: 'grid', bay: 3.0, base: 4.4 },
  { n: '60 Madison Ave', h: 38, wall: '#a8a8a4', trim: '#8e8e8a', win: 'strip', bay: 2.6, base: 5, baseC: '#30363c' },
  { n: 'Kress Building', h: 18, wall: '#ece6d6', trim: '#d4c8ae', win: 'grid', bay: 3.0, base: 4.4, top: '#e0d6c0' },
  { n: 'University of Memphis Law School', h: 22, wall: '#e6e2d8', trim: '#d0cabc', win: 'arch', bay: 3.4, floor: 5, base: 5, baseC: '#d8d2c4' },
  { n: 'Cossitt-Goodwyn Public Library', h: 12, wall: '#d8cfc0', trim: '#c0b49e', win: 'arch', bay: 3.2, floor: 4.6, base: 1 },
  { n: 'The Hu Hotel', h: 22, wall: '#e2dccf', trim: '#c8bea8', win: 'grid', bay: 2.8, base: 4.4 },
  { n: 'Shrine Building', h: 48, wall: '#8a5a44', trim: '#d8c4a0', win: 'grid', bay: 2.6, brick: true, base: 5, top: '#c8b08a' },
  { n: 'Brinkley Plaza', h: 35, wall: '#e6e4dc', trim: '#cfccc2', win: 'grid', bay: 2.8, base: 5 },
  { n: 'Business Men\'s Club', h: 24, wall: '#b07a5c', trim: '#e2d4bc', win: 'arch', bay: 2.8, brick: true, base: 4.4 },
  { n: 'Brodnax building', h: 18, wall: '#d8cbb2', trim: '#c0b090', win: 'grid', bay: 2.8, base: 4.4 },
  { n: '88 Union Center', h: 54, wall: '#9aa4ac', trim: '#80898f', win: 'strip', bay: 2.8, base: 5, baseC: '#2a3036' },
  { n: 'Cotton Exchange Building', h: 45, wall: '#d2c4a8', trim: '#bca88a', win: 'pair', bay: 2.8, base: 6, baseC: '#d8d0bc', top: '#c8b898' },
  // ---- Cotton Row: the brick cotton houses on Front, three to five floors, arched and square windows
  { n: 'Mid-South Cotton Growers Association Building', h: 14, wall: '#9a5a44', trim: '#e0d0b4', win: 'arch', bay: 2.8, brick: true, base: 4.2 },
  { n: 'Hart Building', h: 14, wall: '#a8765a', trim: '#e2d4bc', win: 'grid', bay: 2.8, brick: true, base: 4.2 },
  { n: 'Ketchum Building', h: 14, wall: '#8e4a38', trim: '#d8c4a0', win: 'arch', bay: 2.8, brick: true, base: 4.2 },
  { n: 'Bluff City Cotton Company Building', h: 14, wall: '#b08a6a', trim: '#e2d6c0', win: 'grid', bay: 3.0, brick: true, base: 4.2 },
  { n: 'Timpani Building', h: 11, wall: '#7e4434', trim: '#d6c2a0', win: 'arch', bay: 2.8, brick: true, base: 4.2 },
  { n: 'Joseph N. Oliver Building', h: 14, wall: '#a05a42', trim: '#e0ceb0', win: 'grid', bay: 3.0, brick: true, base: 4.2 },
  { n: 'Stewart Building', h: 12, wall: '#c8b494', trim: '#e6dcc8', win: 'arch', bay: 2.8, base: 4.2 },
  { n: 'Vergos Building', h: 14, wall: '#8a5240', trim: '#dccab0', win: 'grid', bay: 2.8, brick: true, base: 4.2 },
  { n: 'Barton Flats', h: 12, wall: '#b4765a', trim: '#e2d2b8', win: 'arch', bay: 2.8, brick: true, base: 4.2 },
  { n: 'Farmhouse', h: 12, wall: '#e0dcd2', trim: '#c4bcac', win: 'grid', bay: 3.0, base: 4.2 },
  // ---- south of Union: the AutoZone offices, the towers by Beale, the South Bluffs apartments
  { n: 'AutoZone Store Support Center', h: 34, wall: '#c8b8a0', trim: '#a89478', win: 'strip', bay: 3.0, base: 5, baseC: '#2e3236' },
  { n: 'Waterford Plaza', h: 66, wall: '#eeeeea', trim: '#d8d8d4', win: 'strip', bay: 4.6, base: 5, baseC: '#2e3236' },
  { n: 'Hyatt Centric Beale Street Memphis', h: 34, wall: '#e8e8e6', trim: '#cfcfcc', win: 'glass', bay: 3.0, base: 5, baseC: '#2a3036' },
  { n: 'The Oliver Luxury Apartments', h: 26, wall: '#ecebe8', trim: '#d0cec8', win: 'strip', bay: 3.6, base: 4.4 },
  { n: 'The Lofts at South Bluff', h: 16, wall: '#d8cdb8', trim: '#bca88a', win: 'grid', bay: 3.2, base: 4.2 },
  { n: 'Annex Lofts', h: 12, wall: '#9a5a44', trim: '#e0d0b4', win: 'grid', bay: 3.0, brick: true, base: 4.2 },
  { n: 'Chickasaw Bluffs', h: 10, wall: '#d4c8b2', trim: '#b8a888', win: 'grid', bay: 3.2, base: 3.6 },
];
