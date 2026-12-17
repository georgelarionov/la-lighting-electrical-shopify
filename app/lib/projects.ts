/**
 * Project portfolio — static brand content (projects are not a Storefront API
 * resource). Mirrors `services-catalog.ts`: marketing copy lives in code. Consumed by
 * `routes/projects._index.tsx` (grid) and `routes/projects.$handle.tsx`
 * (detail). `image` is the card/hero photo (self-hosted, same-origin).
 */

import resort from '~/assets/resort-3.jpg?url';
import project1 from '~/assets/project-1.jpg?url';
import project2 from '~/assets/project-2.jpg?url';
import project3 from '~/assets/project-3.jpg?url';
import project4 from '~/assets/project-4.jpg?url';
import project5 from '~/assets/project-5.jpg?url';
import project6 from '~/assets/project-6.jpg?url';

export type Project = {
  handle: string;
  title: string;
  location: string;
  category: string;
  year: string;
  /** One line — used on cards and as the meta description. */
  summary: string;
  /** Longer body, one entry per paragraph. */
  description: string[];
  /** What the job involved. */
  scope: string[];
  /** Card and hero photo. */
  image: string;
  /** Optional YouTube video id — renders a click-to-play hero. */
  youtubeId?: string;
  /** Handles into `services-catalog.ts` for cross-linking. */
  services: string[];
};

export const PROJECTS: ReadonlyArray<Project> = [
  {
    handle: 'the-resort-playa-vista',
    title: 'The Resort, Playa Vista',
    location: 'Playa Vista, Los Angeles, CA',
    category: 'Hospitality',
    year: '2026',
    summary:
      'Full replacement of an unreliable custom lighting system with a modular, in-house architectural linear pendant system.',
    description: [
      "For five to six years, The Resort community in Playa Vista relied on a custom lighting system that never lived up to its cost. Poor engineering meant components burned out regularly, and replacement parts were costly and hard to source. By the time Playa Vista's management brought us in, 90% of the lighting was non-operational, a significant problem for a community whose reputation rests on a premium, resort-style atmosphere.",
      "We started with lighting design, running full photometric calculations and developing a new lighting layout, which we reviewed and confirmed with Playa Vista's management before finalizing the product. We then supplied our own architectural linear pendant system, a fully modular solution with L, X, T, and Y-shaped connectors that allows long continuous runs to be configured to any ceiling geometry. Our C-10 licensed electricians handled the full removal of the old system and installation of the new one, creating a cohesive, upscale lighting composition befitting the property.",
    ],
    scope: [
      'Photometric calculations and custom lighting layout design',
      'Design and product review/sign-off with Playa Vista management',
      'Supply of custom-configured, in-house architectural linear pendant system',
      'Removal of old system and full installation by C-10 licensed electricians',
    ],
    youtubeId: 'pnwd9xA2_3Q',
    image: resort,
    services: [
      'architectural-led-lighting',
      'lighting-design',
      'commercial-lighting',
    ],
  },
  {
    handle: 'marina-del-rey-residence',
    title: 'Ambient lighting for compact interiors',
    location: 'Marina Del Rey',
    category: 'Private Residence',
    year: '2024',
    summary:
      'A layered, low-glare scheme that makes a small home feel calm and open after dark.',
    description: [
      'A compact residence near the water wanted light that felt warm and unhurried without crowding the ceilings. We kept fixtures recessed and tight, then let dimming do the rest.',
      'The result is a home that shifts easily from bright and practical in the morning to soft and quiet in the evening, all from a handful of scenes.',
    ],
    scope: [
      'Photometric layout tuned to the existing ceilings',
      'Recessed fixtures with a consistent warm color',
      'Whole-home dimming with morning and evening scenes',
      'Licensed install and final aiming',
    ],
    image: project1,
    services: [
      'lighting-design',
      'recessed-lighting',
      'architectural-led-lighting',
    ],
  },
  {
    handle: 'santa-monica-storefront',
    title: 'Storefront relight on a tight footprint',
    location: 'Santa Monica',
    category: 'Retail',
    year: '2023',
    summary:
      'An LED relight that brightened the merchandise and cut the energy bill on a small retail floor.',
    description: [
      'An aging storefront was running hot, dim, and uneven. We surveyed the floor, modeled the savings, and replaced the old fixtures with LED that flatters the product instead of flattening it.',
      'Sales staff got brighter, cleaner light to work under, and the owner got a power bill that pays the upgrade back on a schedule we could show on paper.',
    ],
    scope: [
      'Energy survey and savings model',
      'LED retrofit matched to the existing color',
      'Accent lighting on key displays',
      'Permit coordination and install',
    ],
    image: project2,
    services: ['lighting-design', 'commercial-lighting', 'permits-inspections'],
  },
  {
    handle: 'beverly-hills-evening-room',
    title: 'Layered lighting for an evening room',
    location: 'Beverly Hills',
    category: 'Hospitality',
    year: '2023',
    summary:
      'Three layers of light and a set of scenes that carry a room from afternoon to late night.',
    description: [
      'A hospitality space needed to feel different at 4pm than it does at 10pm. We built it in layers — ambient, accent, and detail — so each can be dialed independently.',
      'A small set of scenes lets the staff change the whole mood from a single tap, and the controls are simple enough that nobody fights the panel.',
    ],
    scope: [
      'Three-layer lighting design',
      'Scene programming for service hours',
      'Dimming and warm-glow tuning',
      'Licensed install and commissioning',
    ],
    image: project3,
    services: [
      'lighting-design',
      'architectural-led-lighting',
      'commercial-lighting',
    ],
  },
  {
    handle: 'culver-city-office',
    title: 'Daylight-tuned lighting for an open office',
    location: 'Culver City',
    category: 'Office',
    year: '2024',
    summary:
      'A code-compliant office layout that follows the daylight and stays comfortable all day.',
    description: [
      'An open-plan office wanted even, glare-free light that did not fight the windows. We laid it out for comfort at the desk and documented it for Title 24 up front.',
      'Daylight and occupancy sensing trim the lights when the sun does the work or a zone sits empty, so the space meets code and quietly saves energy.',
    ],
    scope: [
      'Photometric layout for desk-level comfort',
      'Title 24 compliance documentation',
      'Daylight and occupancy sensing',
      'Controls programming and handover',
    ],
    image: project4,
    services: ['lighting-design', 'commercial-lighting', 'permits-inspections'],
  },
  {
    handle: 'venice-gallery',
    title: 'Gallery lighting that disappears',
    location: 'Venice',
    category: 'Retail',
    year: '2022',
    summary:
      'Clean, accurate light on the work and almost nothing visible on the ceiling.',
    description: [
      'A gallery needed light that served the work without ever drawing attention to itself. We kept the hardware minimal and the color accurate, so what you notice is the art.',
      'Adjustable heads let the team re-aim for each show in minutes, and a maintenance plan keeps the color consistent as lamps age.',
    ],
    scope: [
      'Accurate, high-color-rendering fixtures',
      'Adjustable heads for changing shows',
      'Discreet ceiling layout',
      'Ongoing maintenance and re-aiming',
    ],
    image: project5,
    services: [
      'lighting-design',
      'commercial-lighting',
      'troubleshooting-repairs',
    ],
  },
  {
    handle: 'downtown-la-restaurant',
    title: 'Warm scenes for a dining room',
    location: 'Downtown LA',
    category: 'Hospitality',
    year: '2022',
    summary:
      'A warm, efficient relight with scenes that match the room to the hour.',
    description: [
      'A downtown dining room felt flat at night and expensive to run. We brought the color temperature down, layered in accents, and put the whole room on scenes.',
      'An LED retrofit lowered the running cost while the new controls let the staff move from bright lunch service to a soft dinner glow without touching a dimmer dial by dial.',
    ],
    scope: [
      'Warm LED retrofit',
      'Accent lighting on tables and bar',
      'Scene programming for service hours',
      'Licensed install and commissioning',
    ],
    image: project6,
    services: [
      'lighting-design',
      'commercial-lighting',
      'architectural-led-lighting',
    ],
  },
];

export function getProject(handle: string): Project | undefined {
  return PROJECTS.find((project) => project.handle === handle);
}
