// SYSTEM 02: the American Treasure Collection. 50 Aquifer Fact Cards about the Memphis Sand Aquifer.
// Every card's fact is written in our own words from the source listed with it (the source registry, SOURCES).
// Rules we hold to: the aquifer is water held in sand between clay layers, not an underground lake; it is not
// unlimited; nothing claims Memphis water is the purest in the world; nothing here is a claim about the MEMPHYS Water
// product. Splashgates and other game mythology never appear on these cards.
// Verified: each statement was checked against its source on 3 Dec 2026 (status 'verified').

export type CardCat = 'MEMPHIS WATER HISTORY' | 'AQUIFER GEOLOGY' | 'WATER PURITY AND QUALITY' | 'GROUNDWATER SCIENCE' | 'CONSERVATION AND PROTECTION' | 'AMERICAN TREASURE SPECIAL EDITION';
export type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'ULTRA RARE' | 'LEGENDARY';
export const RARITY: Record<Rarity, { value: number; color: string; dark: string; n: number }> = {
  COMMON: { value: 50, color: '#c8ccd4', dark: '#6a707c', n: 20 },
  UNCOMMON: { value: 100, color: '#4fd27a', dark: '#1d6a3a', n: 15 },
  RARE: { value: 250, color: '#4a9cff', dark: '#1a4a8a', n: 8 },
  'ULTRA RARE': { value: 500, color: '#b06cff', dark: '#4a1f7a', n: 5 },
  LEGENDARY: { value: 1000, color: '#ffcf3a', dark: '#8a5a00', n: 2 },
};

export interface SourceRef { org: string; title: string; url: string; date: string }
export const SOURCES: Record<string, SourceRef> = {
  caeser: { org: 'University of Memphis CAESER', title: 'The Memphis aquifer', url: 'https://caeser.memphis.edu/resources/memphis-aquifer/', date: 'page updated 2025-02-17' },
  caeserWhp: { org: 'University of Memphis CAESER', title: 'Wellhead protection plans and annual contamination source inventory', url: 'https://caeser.memphis.edu/wellhead-protection-plans-and-annual-contamination-source-inventory/', date: 'n.d.' },
  um2023: { org: 'University of Memphis', title: "UofM's CAESER releases results from 5-year, $5 million MLGW aquifer study", url: 'https://memphis.edu/mediaroom/releases/2023/september/uofm-caeser-mlgw-aquifer-study.php', date: 'September 2023' },
  mlgwHist: { org: 'Memphis Light, Gas and Water', title: 'History', url: 'https://www.mlgw.com/about/history', date: 'n.d.' },
  mlgwSky: { org: 'Memphis Light, Gas and Water', title: 'From Sky to Faucet (brochure)', url: 'https://www.mlgw.com/images/content/files/pdf/Brochures/from%20Sky%20to%20Faucet%202025.pdf', date: '2025' },
  mlgwFacts: { org: 'Memphis Light, Gas and Water', title: 'Facts, figures and information', url: 'https://www.mlgw.com/images/content/files/pdf/FactsFiguresInfo.pdf', date: 'data as of 2025-12-31' },
  wkno2025: { org: 'WKNO-FM (reporting MLGW 2024 Water Quality Report)', title: "Memphis water among nation's best, 2024 quality report finds", url: 'https://www.wknofm.org/news/2025-05-19/memphis-water-among-nations-best-2024-quality-report-finds/', date: '2025-05-19' },
  wkno2009: { org: 'WKNO-FM', title: 'Memphis Moment: Artesian Wells', url: 'https://www.wknofm.org/news-and-features/2009-07-16/memphis-moment-artesian-wells', date: '2009-07-16' },
  usgs1964: { org: 'U.S. Geological Survey', title: 'Hydrology of aquifer systems in the Memphis area, Tennessee (Water-Supply Paper 1779-O; Criner, Sun, Nyman)', url: 'https://www.usgs.gov/publications/hydrology-aquifer-systems-memphis-area-tennessee', date: '1964' },
  usgs1990: { org: 'U.S. Geological Survey', title: 'Geology and ground-water resources of the Memphis Sand in western Tennessee (WRI 88-4182; Parks, Carmichael)', url: 'https://pubs.usgs.gov/publication/wri884182', date: '1990' },
  usgsAtlas: { org: 'U.S. Geological Survey', title: 'Ground Water Atlas of the United States, HA 730-K: Mississippi embayment aquifer system', url: 'https://pubs.usgs.gov/ha/ha730/ch_k/K-text6.html', date: '1995' },
  usgsArtesian: { org: 'U.S. Geological Survey Water Science School', title: 'Artesian water and artesian wells', url: 'https://www.usgs.gov/water-science-school/science/artesian-water-and-artesian-wells', date: 'n.d.' },
  usgsAquifers: { org: 'U.S. Geological Survey Water Science School', title: 'Aquifers and groundwater', url: 'https://www.usgs.gov/water-science-school/science/aquifers-and-groundwater', date: 'n.d.' },
  usgsImportant: { org: 'U.S. Geological Survey Water Science School', title: 'How important is groundwater?', url: 'https://www.usgs.gov/water-science-school/science/water-qa-how-important-groundwater', date: 'n.d. (2015 data)' },
  scotus: { org: 'Supreme Court of the United States, via SCOTUSblog', title: 'Mississippi v. Tennessee, No. 143, Orig. (decided Nov. 22, 2021)', url: 'https://www.scotusblog.com/2021/11/court-unanimously-favors-tennessee-in-groundwater-dispute-with-mississippi', date: '2021-11-22' },
  epaCcr: { org: 'U.S. Environmental Protection Agency', title: 'Consumer Confidence Report Rule revisions: FAQ', url: 'https://www.epa.gov/system/files/documents/2024-12/ccr3-final-rule-faq_508.pdf', date: '2024-12' },
  tnEnc: { org: 'Tennessee Encyclopedia (Tennessee Historical Society)', title: 'Yellow Fever Epidemics', url: 'https://tennesseeencyclopedia.net/?p=1954', date: 'n.d.' },
};

export interface CardFact { title: string; cat: CardCat; rarity: Rarity; fact: string; src: string[] }
const H: CardCat = 'MEMPHIS WATER HISTORY', G: CardCat = 'AQUIFER GEOLOGY', Q: CardCat = 'WATER PURITY AND QUALITY', S: CardCat = 'GROUNDWATER SCIENCE', P: CardCat = 'CONSERVATION AND PROTECTION', T: CardCat = 'AMERICAN TREASURE SPECIAL EDITION';

// card 001 is index 0
export const CARD_FACTS: CardFact[] = [
  // ---------- Memphis Water History (10)
  { title: 'BEFORE THE WELLS', cat: H, rarity: 'COMMON', fact: 'Before 1852, Memphis got its water from cisterns and the Wolf River.', src: ['mlgwHist'] },
  { title: '1878', cat: H, rarity: 'UNCOMMON', fact: 'The 1878 yellow fever epidemic infected more than 17,000 people in Memphis and killed 5,150. Yellow fever spreads by mosquitoes, not by drinking water.', src: ['tnEnc'] },
  { title: '1887', cat: H, rarity: 'RARE', fact: 'In 1887, drillers unexpectedly tapped an underground artesian water supply beneath Memphis, and the Artesian Water Company was formed to deliver it.', src: ['mlgwHist', 'wkno2009'] },
  { title: 'CLEANING UP THE CITY', cat: H, rarity: 'COMMON', fact: 'After the yellow fever returned in 1879, Memphis began major sanitation reforms. New sewers and a better water supply helped prevent water-borne diseases such as cholera and dysentery.', src: ['tnEnc'] },
  { title: 'THE DOWNTOWN GUSHER', cat: H, rarity: 'COMMON', fact: 'The Memphis aquifer was discovered in downtown Memphis in the 1880s, when a well struck a gusher.', src: ['caeser'] },
  { title: '1902', cat: H, rarity: 'UNCOMMON', fact: 'In 1902 the City of Memphis bought the Artesian Water Company and formed the Memphis Artesian Water Department, which MLGW calls the first city-owned utility.', src: ['mlgwHist'] },
  { title: '150 MILLION GALLONS', cat: H, rarity: 'COMMON', fact: 'By 1960, wells in the Memphis area pumped about 150 million gallons of groundwater a day, nearly all of it for city and industrial use.', src: ['usgs1964'] },
  { title: 'THE 1983 COUNT', cat: H, rarity: 'COMMON', fact: 'In 1983, public and industrial wells drew an average of about 227 million gallons a day from the Memphis Sand in western Tennessee; about 183 million of it in the Memphis area.', src: ['usgs1990'] },
  { title: 'FALLING WATER LEVELS', cat: H, rarity: 'UNCOMMON', fact: 'Long-term observation wells showed Memphis aquifer water levels dropping from 1928 to 1983, by up to 1.3 feet a year. The biggest declines were in the Memphis area, where pumping is heaviest.', src: ['usgs1990'] },
  { title: 'STATE LINE SHOWDOWN', cat: H, rarity: 'RARE', fact: 'In Mississippi v. Tennessee (2021), the U.S. Supreme Court ruled unanimously that the aquifer under both states is a shared interstate resource, to be divided fairly if a dispute is proven, not owned by one state.', src: ['scotus'] },
  // ---------- Aquifer Geology (10)
  { title: 'SAND, NOT A LAKE', cat: G, rarity: 'COMMON', fact: 'An aquifer is not an underground lake. The Memphis aquifer is layers of sand whose tiny spaces between grains are filled with water.', src: ['caeser', 'usgsAquifers'] },
  { title: 'THE CLAY SHIELD', cat: G, rarity: 'COMMON', fact: 'Gray clay layers separate the aquifers under Memphis. The clay keeps the deep water under pressure and helps protect it from pollution above.', src: ['caeser'] },
  { title: 'A SINKING COAST', cat: G, rarity: 'RARE', fact: 'About 70 million years ago the land here cooled and sank, forming the Mississippi Embayment, a trough the ocean washed into. Sand and clay settled in layers over millions of years.', src: ['caeser'] },
  { title: 'NINE STATES DEEP', cat: G, rarity: 'RARE', fact: 'The Mississippi Embayment, the low trough of sand and clay layers that holds the aquifer system, covers parts of nine states.', src: ['caeser'] },
  { title: 'EOCENE SANDS', cat: G, rarity: 'UNCOMMON', fact: 'Most Memphis-area groundwater comes from sands laid down in the Eocene epoch, long known to drillers as the "500-foot" and "1,400-foot" sands.', src: ['usgs1964'] },
  { title: '7,400 SQUARE MILES', cat: G, rarity: 'UNCOMMON', fact: 'The Memphis Sand underlies about 7,400 square miles of western Tennessee and is up to about 900 feet thick.', src: ['usgs1990'] },
  { title: 'SPARTA BY ANOTHER NAME', cat: G, rarity: 'COMMON', fact: 'Outside Tennessee, the same water-bearing sand is called the Sparta aquifer.', src: ['caeser'] },
  { title: '3,000 FEET OF LAYERS', cat: G, rarity: 'COMMON', fact: 'Under the Memphis area, sand, clay and gravel sediments reach about 3,000 feet thick.', src: ['usgs1964'] },
  { title: 'DEEPER STILL', cat: G, rarity: 'UNCOMMON', fact: 'Below the Memphis Sand lie deeper aquifers: the Fort Pillow Sand, the McNairy Sand and, deepest, the Coffee Sand.', src: ['mlgwSky'] },
  { title: 'THE SHALLOW LAYER', cat: G, rarity: 'COMMON', fact: 'Just under the city is a shallow aquifer of brown silt, gravel, sand and clay laid down by rivers and wind. It sits above the protective clay.', src: ['caeser'] },
  // ---------- Water Purity and Quality (10)
  { title: '40,000 TESTS', cat: Q, rarity: 'UNCOMMON', fact: "MLGW's water lab runs more than 40,000 tests a year on samples from sites across Shelby County.", src: ['mlgwSky', 'wkno2025'] },
  { title: 'AERATION', cat: Q, rarity: 'COMMON', fact: 'Treatment step one: air is forced into the raw well water to help remove iron and other dissolved minerals.', src: ['mlgwSky'] },
  { title: 'FILTRATION', cat: Q, rarity: 'COMMON', fact: 'Treatment step two: filters remove the mineral particles left after aeration.', src: ['mlgwSky'] },
  { title: 'ONE PART PER MILLION', cat: Q, rarity: 'COMMON', fact: 'Chlorine is added at about one part per million so bacteria cannot grow in the water after it leaves the pumping station.', src: ['mlgwSky'] },
  { title: 'PIPE PROTECTOR', cat: Q, rarity: 'COMMON', fact: 'Phosphate is added at about one part per million to help keep water mains and home pipes from corroding.', src: ['mlgwSky'] },
  { title: 'FLUORIDE', cat: Q, rarity: 'UNCOMMON', fact: 'Fluoride is added to help prevent tooth decay. MLGW lowered its target to 0.7 milligrams per liter in 2013.', src: ['wkno2025', 'mlgwSky'] },
  { title: 'SOFT WATER', cat: Q, rarity: 'RARE', fact: "MLGW's 2025 averages: hardness 57 parts per million, alkalinity 48 parts per million and pH 7.3.", src: ['mlgwFacts'] },
  { title: 'TREATED BY LAW', cat: Q, rarity: 'UNCOMMON', fact: 'Even good raw groundwater must be treated before it is served: MLGW notes the raw water is pure enough to drink, but federal law requires treatment.', src: ['mlgwSky'] },
  { title: 'LEAD AND COPPER', cat: Q, rarity: 'UNCOMMON', fact: "MLGW's 2024 Water Quality Report showed zero exceedances of the federal lead and copper action levels in its sampling of 50 homes.", src: ['wkno2025'] },
  { title: 'THE REPORT CARD', cat: Q, rarity: 'COMMON', fact: 'Under the Safe Drinking Water Act, community water systems must send customers a yearly Consumer Confidence Report on where their water comes from and what was found in it.', src: ['epaCcr'] },
  // ---------- Groundwater Science (10)
  { title: 'ARTESIAN PRESSURE', cat: S, rarity: 'COMMON', fact: 'Water trapped under pressure between clay layers is artesian. A well into it rises above the top of the aquifer, and if it rises above the ground it flows on its own.', src: ['usgsArtesian'] },
  { title: 'NO MAGIC IN THE NAME', cat: S, rarity: 'UNCOMMON', fact: 'Artesian water is ordinary groundwater. "Artesian" describes the pressure that pushes it up, not how pure it is.', src: ['usgsArtesian'] },
  { title: 'SLOW SAND FILTER', cat: S, rarity: 'COMMON', fact: 'As groundwater seeps through sand it is filtered naturally, very slowly, over a very long time.', src: ['caeser'] },
  { title: 'THE WATER TABLE', cat: S, rarity: 'COMMON', fact: 'The water table is the top of the zone where every gap between grains of soil and rock is filled with water.', src: ['usgsAquifers'] },
  { title: 'GROUNDWATER SPEED LIMIT', cat: S, rarity: 'UNCOMMON', fact: 'Groundwater can move several meters a day through loose sand, or only centimeters in a century through clay.', src: ['usgsAquifers'] },
  { title: 'CONE OF DEPRESSION', cat: S, rarity: 'RARE', fact: 'Pumping a well faster than the aquifer refills it pulls the water level down in a cone around the well. The effect can last for decades.', src: ['usgsAquifers'] },
  { title: 'THE RECHARGE ZONE', cat: S, rarity: 'UNCOMMON', fact: 'Rain refills the Memphis aquifer in a band across West Tennessee where the aquifer sand comes up to the surface with no clay on top.', src: ['caeser', 'usgs1990'] },
  { title: 'ONE THIRD', cat: S, rarity: 'COMMON', fact: 'Nationwide, groundwater supplies about one third of the water city and county utilities deliver, and more than 90 percent of rural households on their own wells.', src: ['usgsImportant'] },
  { title: 'CALCIUM BICARBONATE', cat: S, rarity: 'RARE', fact: 'Memphis Sand water is mostly calcium bicarbonate water, low in dissolved solids (19 to 333 milligrams per liter in USGS samples).', src: ['usgs1990'] },
  { title: '2,000 YEARS UNDERGROUND', cat: S, rarity: 'LEGENDARY', fact: 'Most of the water pumped from the Memphis aquifer fell as rain more than 2,000 years ago and has been slowly filtering through the sand ever since.', src: ['caeser', 'mlgwSky'] },
  // ---------- Conservation and Protection (5)
  { title: 'BREACHES', cat: P, rarity: 'RARE', fact: 'In places the protective clay is thin or missing. A 2023 CAESER study counted 6 known and 35 suspected breaches where shallow water can leak toward the Memphis aquifer.', src: ['um2023', 'caeser'] },
  { title: 'NOT UNLIMITED', cat: P, rarity: 'ULTRA RARE', fact: "Nobody yet knows exactly how fast rain refills the Memphis aquifer, so scientists can't say whether pumping takes out more than nature puts back. It must be managed with care.", src: ['caeser'] },
  { title: 'WELLHEAD PROTECTION', cat: P, rarity: 'UNCOMMON', fact: 'Every year CAESER surveys the land around public wells for possible pollution sources (tanks, dry cleaners, landfills) and reports them to the state and the utilities.', src: ['caeserWhp'] },
  { title: 'KEEP THE TOP CLEAN', cat: P, rarity: 'UNCOMMON', fact: 'The shallow aquifer under Shelby County is polluted in places from decades of human activity. The clay below it is what keeps that water out of the drinking supply.', src: ['caeser'] },
  { title: "YOUR NEIGHBOR'S WELL", cat: P, rarity: 'COMMON', fact: "Over-pumping can lower the water so far that wells stop working, including a neighbor's well tapping the same aquifer.", src: ['usgsAquifers'] },
  // ---------- American Treasure Special Editions (5)
  { title: 'ALL FROM THE GROUND', cat: T, rarity: 'LEGENDARY', fact: 'MLGW describes Memphis as the largest city in the world to rely solely on artesian wells for its water supply.', src: ['mlgwSky'] },
  { title: 'NOT FROM THE RIVER', cat: T, rarity: 'ULTRA RARE', fact: 'The Mississippi River rolls right past downtown, but Memphis does not use it for drinking water. Every drop comes from wells.', src: ['mlgwSky'] },
  { title: '135 WELLS', cat: T, rarity: 'ULTRA RARE', fact: 'MLGW runs 10 pumping stations in Shelby County with more than 135 wells, 500 to 1,400 feet deep.', src: ['mlgwSky'] },
  { title: 'A SHARED TREASURE', cat: T, rarity: 'ULTRA RARE', fact: 'Most of the water used in West Tennessee, eastern Arkansas and northern Mississippi is pumped from underground aquifers.', src: ['caeser'] },
  { title: 'STILL STUDYING', cat: T, rarity: 'ULTRA RARE', fact: 'CAESER has studied the Memphis aquifer for more than 25 years. In 2023 the City and MLGW funded a new five-year study of the protective clay across all of Shelby County.', src: ['um2023'] },
];
