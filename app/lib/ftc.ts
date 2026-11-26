/**
 * ECO pendant (spec-sheet model FTC) — the clearance 4 ft linear pendant.
 * Brief: ~/Downloads/Chrome/LALE_ECO_Pendant_Claude_Brief.md. Facts are scoped in
 * marketing/runs/2026-11-10-alsftc/iterations/02-FTC/seo-naming.md (spec sheet,
 * owner answers D13–D18, checkout config read 2026-11-13).
 *
 * ponytail: product-specific copy in code, like ALS. Price, variants and stock
 * always come from Shopify; only the words live here.
 */
import {SHOW_MOCKS} from './als';
import type {Tier} from './bulk';

export const FTC_HANDLE = 'led-linear-eco-pendant';

export const FTC_COPY = {
  eyebrow: 'ECO Series',
  title: '4 ft Linear LED Pendant',
  catalogName: 'LED Linear ECO Pendant',
  seoTitle: '4 ft LED Linear Pendant Light | Dimmable, Black or White',
  seoDescription:
    'Hanging 4 ft LED light for desks, counters and conference tables. 3,000 lm, 0–10V dimmable, 3000K–4000K, black or white.',
  // Brief §3.2, minus "mount it directly to the ceiling": the spec sheet lists
  // pendant mounts only (J-box, T-clip, T-support) and the owner sells it as a
  // pendant (D4) — see the report.
  // Owner 2026-11-13: sell to offices first, and say it is the balance of
  // price and build quality. Brief §3.2 wording, pendant-only (D17).
  lede: 'Direct, even light for desks and conference tables across a whole office. Rigid aluminum, 3,000 lumens, CRI 91+ and 0–10V dimming.',
  balance: 'Commercial build quality at a price that works when you need a whole floor of them.',
  // Owner: no reorder (D17), so no numbers, no timer. 2026-11-13 call: say
  // "Last chance" outright, "Last units" read as unclear.
  lastUnits: 'Last chance',
  lastUnitsLine: 'Final stock, priced to clear.',
  stock: 'In stock in California',
  ship: 'Ships in 1–2 business days · Delivered in about a week',
  // Owner 2026-11-13 (D14, confirmed in chat): one flat rate per order. The
  // checkout rate is NOT changed yet (owner sets it in Shopify) — see report.
  shipCost: 'Flat $279 shipping per order, any quantity',
};

/** Value → buyer words. Keys are the real Shopify option values. */
export const CCT_NAME: Record<string, string> = {
  '3000K': 'Warm white',
  '3500K': 'Neutral white',
  '4000K': 'Cool white',
};

/**
 * Owner's steps (D16) for preview only. The live source is the product
 * metafield custom.volume_tiers, which the discount Function also reads.
 */
export const FTC_MOCK_TIERS: Tier[] = SHOW_MOCKS
  ? [
      {min: 6, pct: 2},
      {min: 10, pct: 3},
      {min: 16, pct: 4},
      {min: 20, pct: 5},
      {min: 30, pct: 6},
    ]
  : [];

/*
 * Gallery, by the `-N` suffix of the Shopify file names. Studio frames follow
 * the finish (every variant points at the black photo today); scenes show the
 * black fixture. 'dims' is the drawn dimension slide.
 */
export const STUDIO: Record<string, number[]> = {Black: [0, 5], White: [1, 7]};
/** Generated scenes (app/assets/ftc/<key>.jpg): atmosphere, labeled as illustrations. */
export type Scene = 'open-office' | 'training-room' | 'white-studio' | 'coworking';
export const GALLERY: Array<{frame: number | 'dims' | Scene; label: string}> = [
  {frame: 'open-office', label: 'Open office'},
  {frame: 4, label: 'Meeting room'},
  {frame: 'training-room', label: 'Training room'},
  {frame: 'white-studio', label: 'White, in rows'},
  {frame: 3, label: 'Salon'},
  {frame: 'coworking', label: 'Loft, 3000K'},
  {frame: 'dims', label: 'Dimensions'},
  {frame: 6, label: 'Mounting'},
  {frame: 2, label: 'Above a desk'},
];
/** "Built for whole floors": first is the big tile. Scenes are labeled illustrations. */
export const ROOMS: Array<{frame: number | Scene; label: string; alt: string}> = [
  {frame: 'open-office', label: 'Open office', alt: 'Rows of black 4 ft linear pendants over an open-plan office'},
  {frame: 4, label: 'Conference room', alt: 'Four black ECO pendants over a conference table, each hung at its own angle'},
  {frame: 6, label: 'From a ceiling box', alt: 'Black ECO pendant hung from a round ceiling canopy'},
  {frame: 'coworking', label: 'Loft, 3000K warm white', alt: 'Black linear pendants in long rows over loft desks, warm white light'},
  {frame: 'white-studio', label: 'Studio, white finish', alt: 'White linear pendants in two rows over long studio desks'},
  {frame: 3, label: 'Salon', alt: 'Black ECO pendants over salon stations'},
];
export const ROOMS_LEDE = 'Offices, conference rooms, training rooms and studios. Each pendant hangs on its own two cables, so rows and spacing follow your desks.';

/** Flat swatches for the light-color options (bordered, so 4000K reads on white). */
export const CCT_SWATCH: Record<string, string> = {
  '3000K': '#ffd08f',
  '3500K': '#fde9c8',
  '4000K': '#e4edfb',
};

/** On-screen stand-ins for each light color in the simulator. */
export const CCT_GLOW: Record<string, string> = {
  '3000K': '#ffb45e',
  '3500K': '#ffd9a6',
  '4000K': '#eaf1ff',
};

/** Under the gallery: the facts people check before buying (spec sheet). */
export const KEY_SPECS = [
  {icon: 'output', v: '3,000 lm', k: 'Light output'},
  {icon: 'power', v: '30 W', k: 'Power'},
  {icon: 'cri', v: 'CRI 91+', k: 'Color accuracy'},
  {icon: 'dim', v: '0–10V', k: 'Dimmable'},
  {icon: 'volt', v: '100–277 V', k: 'Input voltage'},
  {icon: 'length', v: '48 in', k: 'Length'},
] as const;

/*
 * D19 → owner call 2026-11-13: ETL and DLC only (UL dropped; C-10 is the
 * company license, not a fixture mark). No file numbers yet — delete a line
 * here to drop a mark. Artwork self-hosted in app/assets/ftc/certs: ETL from
 * Wikimedia Commons, DLC = the official "DLC QPL Listed" color PNG from the
 * designlights.org marketing toolkit.
 */
export const CERTS: Array<{mark: string; label: string; title: string; logo: 'etl' | 'dlc'}> = [
  {mark: 'ETL', label: 'ETL Listed', title: 'ETL Listed (Intertek)', logo: 'etl'},
  {mark: 'DLC', label: 'DLC Listed', title: 'DesignLights Consortium listed', logo: 'dlc'},
];

/** Simulator hotspots, placed on the drawn room (% of the 3:2 scene). */
export const HOTSPOTS = [
  {x: 50, y: 44, title: 'Even down light', body: '3,000 lumens through a flat opal lens. CRI 91+ keeps skin, wood and paper looking true.'},
  {x: 41.2, y: 29, title: 'Cables adjust on site', body: 'Each fixture hangs on its own two cables, up to 15 ft. Set every row to the same height.'},
  {x: 29, y: 39, title: 'Rigid aluminum body', body: '48 × 2.76 × 2.56 in, black or white. Straight and stiff over the whole 4 ft.'},
  {x: 60, y: 66, title: '30–36 in above the table', body: 'Measure from the surface to the bottom of the light. Over desks, the same rule applies.'},
];

export const DIMENSIONS = {length: '48 in', width: '2.76 in', height: '2.56 in', cable: 'up to 15 ft'};

export const MOUNTING = [
  {
    title: 'Ceiling junction box',
    body: 'The canopy covers a standard junction box and holds both cables. Included.',
  },
  {
    title: 'Drop ceiling',
    body: 'Hangs from a T-bar grid with a T-clip or T-support. Sold separately. Ask us when you order.',
  },
];

export const IN_THE_BOX = [
  '4 ft fixture',
  'Junction-box canopy',
  'Two suspension cables, adjustable up to 15 ft',
  'Power cord',
];

export const SPECS = [
  {label: 'Model', value: 'LED Linear ECO Pendant (FTC)'},
  {label: 'Length', value: '4 ft (48 in)'},
  {label: 'Size (L × W × H)', value: '48 × 2.76 × 2.56 in'},
  {label: 'Power', value: '30 W'},
  {label: 'Light output', value: '3,000 lm'},
  {label: 'Light direction', value: 'Down'},
  {label: 'Color temperature', value: '3000K, 3500K or 4000K (choose when ordering)'},
  {label: 'CRI', value: '91+'},
  {label: 'Input voltage', value: '100–277 VAC'},
  {label: 'Dimming', value: '0–10V / 1–10V'},
  {label: 'Mounting', value: 'Pendant · junction box, or drop ceiling with T-clip / T-support'},
  {label: 'Connectable', value: 'No, each fixture is standalone'},
  {label: 'Material', value: 'Aluminum'},
  {label: 'Finish', value: 'Black or White'},
  {label: 'Rated life', value: '30,000 hours'},
  {label: 'Use', value: 'Indoor only'},
  {label: 'Certifications', value: 'ETL Listed, DLC Listed'},
  {label: 'Design', value: 'Designed in Italy, developed in the USA'},
];

export const FAQS = [
  {
    q: 'Will it work with my regular wall dimmer?',
    a: "It dims on 0–10V, so use a 0–10V dimmer or control system. Standard wall dimmers (TRIAC or phase) aren't supported.",
  },
  {
    q: 'Can I plug it in?',
    a: "No. It's hardwired to a ceiling junction box. We recommend a licensed electrician.",
  },
  {
    q: 'How high should I hang it over a table or desk?',
    a: 'About 30–36 in from the surface to the bottom of the fixture. The cables adjust on site.',
  },
  {
    q: 'Which light color should I pick?',
    a: '3000K warm white for homes, dining and hospitality. 3500K neutral white for offices and retail. 4000K cool white for workspaces and task lighting. Use one color for every fixture in a room.',
  },
  {
    q: 'Why is the price so low?',
    a: 'We’re clearing the last units of this model and won’t restock it. When they sell out, this listing closes.',
  },
  {
    q: 'Can I connect several into one continuous line?',
    a: 'No, each fixture hangs and connects to power on its own. For continuous runs and L, T or X shapes, see the ALS Linkable Linear Pendant.',
  },
];

export const RETURNS =
  'Contact us to start a return. A 30% restocking fee applies, and you pay return shipping.';
