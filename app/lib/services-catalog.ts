/**
 * The service catalog — the single source for /services (grid + tabs), every
 * /services/<id> detail page, the header mega-menu and project cross-links.
 * Marketing copy + imagery only (services are not a Storefront resource).
 *
 * Copy follows the owner's services brief (LALE_Website_Electrical_Services_EN.pdf)
 * and starting prices from the owner's flyer (2026-12). `lighting-design` has no
 * `detail`: it keeps its own bespoke page in `routes/services.$handle.tsx`.
 * Imagery in `app/assets/svc/` is generated illustration, not our installs.
 */
import design from '~/assets/mp/svc-design.jpg?url';
import ceilingLight from '~/assets/svc/ceiling-light.jpg?url';
import ceilingFan from '~/assets/svc/ceiling-fan.jpg?url';
import outdoor from '~/assets/svc/outdoor-lighting.jpg?url';
import recessed from '~/assets/svc/recessed-lighting.jpg?url';
import architectural from '~/assets/svc/architectural-led.jpg?url';
import commercial from '~/assets/svc/commercial-lighting.jpg?url';
import panel from '~/assets/svc/panel-upgrade.jpg?url';
import subpanel from '~/assets/svc/subpanel.jpg?url';
import ev from '~/assets/svc/ev-charger.jpg?url';
import circuits from '~/assets/svc/dedicated-circuits.jpg?url';
import wiring from '~/assets/svc/wiring-rewiring.jpg?url';
import troubleshooting from '~/assets/svc/troubleshooting.jpg?url';
import outlets from '~/assets/svc/outlets-switches.jpg?url';
import grounding from '~/assets/svc/grounding-surge.jpg?url';
import permits from '~/assets/svc/permits.jpg?url';

export type SvcCat = 'Lighting' | 'Power' | 'Repairs';

export const CAT_LABEL: Record<SvcCat, string> = {
  Lighting: 'Lighting',
  Power: 'Power & panels',
  Repairs: 'Repairs & safety',
};

/** `'free'` = the free design service; omitted = priced by estimate. */
export type ServicePrice = 'free' | {from: number; unit?: string; note?: string};

export type ServiceDetail = {
  lead: string;
  overview: string[];
  includes: string[];
  signs: string[];
  factors: string[];
  faqs: {q: string; a: string}[];
  related: string[];
};

export type ServiceEntry = {
  id: string;
  cat: SvcCat;
  name: string;
  /** One line: card copy and meta description. */
  blurb: string;
  img: string;
  price?: ServicePrice;
  detail?: ServiceDetail;
};

export const PRICE_FOOTNOTE =
  'Starting prices. Final pricing depends on project scope, materials, and permit requirements.';

export const SERVICES: ServiceEntry[] = [
  /* ── Lighting ─────────────────────────────────────────── */
  {
    id: 'lighting-design',
    cat: 'Lighting',
    name: 'Lighting Design',
    blurb: 'A free photometric plan — layout, fixture list and spacing for your exact space.',
    img: design,
    price: 'free',
  },
  {
    id: 'ceiling-light-installation',
    cat: 'Lighting',
    name: 'Ceiling Light Installation',
    blurb: 'Flush-mount, semi-flush and pendant ceiling lights — installed, wired and tested.',
    img: ceilingLight,
    price: {from: 175},
    detail: {
      lead: 'New fixture, old fixture, or a room that never had one: we mount it to a properly rated box, wire it to the switch and test it before we leave.',
      overview: [
        'Most ceiling light swaps are quick, but the details matter: a box rated for the fixture’s weight, solid connections, the right dimmer for LED, and a clean finish against the ceiling. We handle all of it, in homes and small commercial spaces across Los Angeles County.',
        'Already bought the fixture? We install customer-supplied fixtures. Still choosing? We can help you pick one that suits the room and the existing wiring.',
      ],
      includes: [
        'Removal and disposal of the old fixture',
        'A check of the ceiling box — replaced or braced if it isn’t rated for the new fixture',
        'Mounting, wiring and grounding of the new fixture',
        'A compatible dimmer or switch on request',
        'Testing and clean-up',
      ],
      signs: [
        'Replacing a dated or failing fixture',
        'Adding a light where there was none',
        'Swapping a flush mount for a pendant or chandelier',
        'Flicker or buzz after an LED upgrade',
      ],
      factors: [
        'Ceiling height and access',
        'Fixture weight and assembly time',
        'Whether a new box, switch or wiring run is needed',
        'Number of fixtures on the same visit',
      ],
      faqs: [
        {q: 'Can you install a fixture I already bought?', a: 'Yes. We install customer-supplied fixtures — we just ask that it’s UL- or ETL-listed and has all its parts.'},
        {q: 'What if there’s no box or switch where I want the light?', a: 'We can add them. New wiring to a location without power is quoted after a quick look at the access above the ceiling.'},
        {q: 'Do you hang heavy chandeliers?', a: 'Yes. Heavier fixtures need a rated box and sometimes bracing; we confirm the weight before the visit.'},
        {q: 'Why does my new LED light flicker?', a: 'Usually an older dimmer that isn’t rated for LED. We can swap it for a compatible one while we’re there.'},
      ],
      related: ['ceiling-fan-installation', 'recessed-lighting', 'outlets-switches'],
    },
  },
  {
    id: 'ceiling-fan-installation',
    cat: 'Lighting',
    name: 'Ceiling Fan Installation',
    blurb: 'Fans and fan-light combos on a fan-rated box, wired to your controls and balanced to run quiet.',
    img: ceilingFan,
    price: {from: 200},
    detail: {
      lead: 'A ceiling fan is a moving load hanging over your bed or sofa. We mount it to a fan-rated box, wire the light and controls, and balance it so it runs quiet.',
      overview: [
        'Fans that are hung from an ordinary light box wobble, loosen and hum. We check the box first and replace it with a fan-rated brace when needed, then assemble, wire and balance the fan.',
        'We install standard, flush-mount and downrod fans on flat and vaulted ceilings, with a wall control, a remote, or separate switches for the fan and the light.',
      ],
      includes: [
        'Fan-rated box or brace — checked, and replaced where needed',
        'Assembly, mounting and downrod sizing',
        'Wiring for the fan and its light kit',
        'Wall control, remote or separate fan/light switching',
        'Blade balancing and a test on every speed',
      ],
      signs: [
        'Replacing a light with a fan',
        'An old fan that wobbles, clicks or hums',
        'Adding a fan to a bedroom or covered patio',
        'Wanting separate control of the fan and the light',
      ],
      factors: [
        'Ceiling height, vaulted or sloped ceilings',
        'Whether a fan-rated brace has to be added',
        'New switch or control wiring',
        'Outdoor (damp- or wet-rated) locations',
      ],
      faqs: [
        {q: 'Can a fan go where my light fixture is now?', a: 'Usually. We confirm the box is fan-rated and add a brace if it isn’t — in most cases without opening the ceiling.'},
        {q: 'Can the fan and the light have separate switches?', a: 'If there’s an extra conductor at the switch we can split them; if not, a remote or smart control does the same job without new wiring.'},
        {q: 'Do you install on high or vaulted ceilings?', a: 'Yes. We size the downrod and use a sloped-ceiling adapter where needed. Very high ceilings may affect the price.'},
        {q: 'Can you install an outdoor fan?', a: 'Yes, on a covered patio, with a damp- or wet-rated fan and the right protection on the circuit.'},
      ],
      related: ['ceiling-light-installation', 'outdoor-lighting', 'outlets-switches'],
    },
  },
  {
    id: 'outdoor-lighting',
    cat: 'Lighting',
    name: 'Outdoor & Security Lighting',
    blurb: 'Exterior sconces, porch, landscape and security lights with weather-rated boxes and sealed connections.',
    img: outdoor,
    price: {from: 250},
    detail: {
      lead: 'Outdoor fixtures live in sun, rain and sprinklers. We install them with weather-rated boxes, sealed connections and the right controls, so they last and come on when you need them.',
      overview: [
        'From replacing a porch light to adding motion-sensor floodlights over the driveway, exterior work needs wet-rated fixtures, in-use covers and GFCI protection where required. We take care of all of it.',
        'Lights can run on a timer, a photocell, a motion sensor or a smart switch — and we can add exterior outlets while we’re there.',
      ],
      includes: [
        'Wall sconces, porch, garage and security lights',
        'Landscape and path lighting, including low-voltage systems',
        'Motion sensors, photocells and timers',
        'Weather-rated boxes and sealed wall penetrations',
        'Exterior outlets with in-use covers',
        'Aiming of floodlights and a dusk test',
      ],
      signs: [
        'Dark entries, driveways or side yards',
        'Corroded or failing exterior fixtures',
        'Adding security or motion lighting',
        'Planning patio or landscape lighting',
      ],
      factors: [
        'Wall material — stucco, siding or masonry',
        'Distance from an existing power source',
        'Mounting height and ladder access',
        'Number of fixtures and controls',
      ],
      faqs: [
        {q: 'Can you add a light where there’s no wiring?', a: 'Yes. We extend an existing circuit or run a new one; the route and wall material set the price.'},
        {q: 'Do you install landscape and path lighting?', a: 'Yes, including low-voltage systems with a transformer and timer.'},
        {q: 'Can the lights turn on by themselves?', a: 'Yes — with a photocell (dusk to dawn), a motion sensor, a timer, a smart switch, or a combination.'},
        {q: 'Will it hold up to the weather?', a: 'We use fixtures and boxes rated for wet locations, seal every penetration and put in-use covers on outlets.'},
      ],
      related: ['recessed-lighting', 'ceiling-fan-installation', 'grounding-surge-protection'],
    },
  },
  {
    id: 'recessed-lighting',
    cat: 'Lighting',
    name: 'Recessed & LED Lighting',
    blurb: 'Slim LED downlights, evenly laid out and wired to dimmers — in new ceilings or existing ones.',
    img: recessed,
    price: {from: 150, unit: 'per light', note: '6+ lights · $175 per light for 1–5'},
    detail: {
      lead: 'We lay out recessed lights so the room is evenly lit, cut them in cleanly and wire them to a dimmer — in new ceilings or existing ones.',
      overview: [
        'Most of our recessed work is retrofit: slim canless LED downlights installed into existing drywall ceilings. We plan the spacing from the room size and ceiling height, so you don’t end up with a runway of lights or dark corners.',
        'California’s Title 24 requires high-efficacy lighting in most new residential work, so we install compliant fixtures and compatible dimmers. Want a full plan first? Our lighting design is free with your project.',
      ],
      includes: [
        'Layout and spacing for the room',
        'Canless LED downlights or remodel housings',
        'Wiring from the existing switch, or a new switch location',
        'LED-compatible dimmers and zones',
        'Title 24 compliant fixtures',
        'Clean cut-outs and clean-up',
      ],
      signs: [
        'Dark kitchens, living rooms or hallways',
        'Replacing old cans with slim LEDs',
        'Remodels and room additions',
        'Adding dimming and zones to a room',
      ],
      factors: [
        'Number of lights — $150 each for 6 or more, $175 each for 1–5',
        'Attic access, or none above the ceiling',
        'Ceiling type and height',
        'New switch locations and dimmer zones',
      ],
      faqs: [
        {q: 'How many recessed lights does my room need?', a: 'It depends on the size, ceiling height and how the room is used. We work out the spacing with you; for larger projects our free lighting design gives you a full layout.'},
        {q: 'Do you need attic access?', a: 'No. Canless downlights install from below in most ceilings. Attic access just makes the wiring faster.'},
        {q: 'Can you convert my old cans to LED?', a: 'Yes — with retrofit LED trims or new canless fixtures, whichever fits the existing housings better.'},
        {q: 'Is drywall patching included?', a: 'We keep cut-outs to the fixture size. Patching and painting old openings, if any, is quoted separately.'},
      ],
      related: ['lighting-design', 'ceiling-light-installation', 'architectural-led-lighting'],
    },
  },
  {
    id: 'architectural-led-lighting',
    cat: 'Lighting',
    name: 'Custom & Architectural LED Lighting',
    blurb: 'Recessed linear LED, custom profiles and integrated lighting — coordinated, wired and installed with precision.',
    img: architectural,
    detail: {
      lead: 'Linear and integrated LED only look effortless when the details are right. We coordinate the layout, size the drivers and install it precisely, in modern homes and commercial interiors.',
      overview: [
        'We install recessed linear LED systems, custom aluminum profiles, cove, shelf, stair and toe-kick lighting, track systems, and suspended linear pendants — including our own modular linear system with L, T, X and Y connectors.',
        'We coordinate cut-outs and mud-in profiles with your designer or contractor, size and place drivers and power supplies so they stay serviceable, and wire the dimming so the light behaves as intended.',
      ],
      includes: [
        'Layout coordination with designers and contractors',
        'Recessed, mud-in, surface and suspended linear profiles',
        'Cove, shelf, stair and toe-kick LED',
        'Driver and power-supply sizing and placement',
        'Dimming — 0–10V, phase or DALI',
        'Precision installation and final adjustment',
      ],
      signs: [
        'Clean lines of light in a modern remodel',
        'Linear pendants over offices, restaurants or kitchens',
        'Integrated lighting in millwork or stairs',
        'A designer’s spec that needs a careful installer',
      ],
      factors: [
        'Total run length and number of corners or connectors',
        'Recessed (mud-in) vs. surface or suspended',
        'Driver location and dimming protocol',
        'Coordination with drywall and millwork trades',
      ],
      faqs: [
        {q: 'Do you only install fixtures you sell?', a: 'No. We install our own linear system and supplied fixtures from other manufacturers, as long as they’re listed and complete.'},
        {q: 'When should you get involved?', a: 'Ideally before drywall. Recessed profiles and driver locations are far simpler to plan at the framing stage.'},
        {q: 'Where do the drivers go?', a: 'Somewhere you can reach them — a closet, an access panel or a remote location within the allowed wire run. Never sealed behind finished drywall.'},
        {q: 'Can you work from our designer’s plans?', a: 'Yes. We review the plans, flag anything that won’t work electrically, and install to the spec.'},
      ],
      related: ['lighting-design', 'commercial-lighting', 'recessed-lighting'],
    },
  },
  {
    id: 'commercial-lighting',
    cat: 'Lighting',
    name: 'Commercial Lighting & LED Retrofits',
    blurb: 'New lighting and LED upgrades for offices, retail and restaurants — planned around your business hours.',
    img: commercial,
    detail: {
      lead: 'We install and replace lighting in offices, retail and hospitality spaces, and upgrade aging fixtures to efficient LED — scheduled around your business hours.',
      overview: [
        'Fluorescent troffers, old high-bays and halogen track all cost more to run and maintain than modern LED. We survey what you have, propose an LED replacement that matches or improves the light, and install it in phases if you need to stay open.',
        'For tenant improvements and new spaces we install complete lighting packages, including the controls California’s Title 24 requires in commercial spaces.',
      ],
      includes: [
        'Site survey and fixture count',
        'LED retrofit kits or full fixture replacement',
        'Office, retail, restaurant and warehouse fixtures',
        'Occupancy, daylight and dimming controls',
        'Phased or after-hours installation',
        'Disposal of old fixtures and lamps',
      ],
      signs: [
        'Flickering or failing fluorescent lights',
        'High lighting energy or maintenance costs',
        'A tenant improvement or new lease',
        'A retail or restaurant refresh',
      ],
      factors: [
        'Number and type of fixtures',
        'Ceiling height and lift access',
        'After-hours scheduling',
        'Controls required by code',
      ],
      faqs: [
        {q: 'Can you work after hours?', a: 'Yes. We schedule evenings, weekends or phases so your business stays open.'},
        {q: 'Retrofit kit or new fixture?', a: 'Kits cost less when the existing housings are sound; new fixtures make sense when they aren’t, or when you want a different look. Where it’s close, we quote both.'},
        {q: 'Are there rebates for LED upgrades?', a: 'LADWP and Southern California Edison run commercial lighting incentive programs from time to time. We can point you to current ones; eligibility is set by the utility.'},
        {q: 'Do you handle multi-location projects?', a: 'Yes, across Los Angeles County, with one spec and one schedule for every site.'},
      ],
      related: ['architectural-led-lighting', 'lighting-design', 'permits-inspections'],
    },
  },

  /* ── Power & panels ───────────────────────────────────── */
  {
    id: 'panel-upgrades',
    cat: 'Power',
    name: 'Panel Upgrades & Replacements',
    blurb: '100A, 125A and 200A upgrades, main panel replacements and service equipment — permitted and coordinated with your utility.',
    img: panel,
    price: {from: 4500, note: '100A to 200A panel upgrade'},
    detail: {
      lead: 'An outdated or undersized panel limits what your property can run. We upgrade or replace it, pull the permit, and coordinate the shutoff and reconnection with your utility.',
      overview: [
        'Panel upgrades usually start with something new — an EV charger, a heat pump, a kitchen remodel, an ADU — or with equipment that is old, damaged or no longer safe. We begin with a load assessment, so the new service is sized for what you run now and what you plan to add.',
        'We handle 100-amp, 125-amp and 200-amp upgrades, main panel replacements and service equipment improvements for homes and small commercial properties, including the permit with LADBS or your local building department and service coordination with LADWP or Southern California Edison.',
      ],
      includes: [
        'Load assessment and service sizing',
        'New main panel and breakers',
        'Meter-main and service equipment updates where required',
        'Grounding and bonding brought up to current code',
        'Permit, inspection and utility coordination',
        'A labeled circuit directory',
      ],
      signs: [
        'Adding an EV charger, heat pump or ADU',
        'Breakers trip often, or the panel feels warm',
        'An older or recalled panel brand',
        'No free spaces for new circuits',
      ],
      factors: [
        'Upgrade size, e.g. 100A to 200A',
        'Panel location, and whether it has to move',
        'Meter-main or service mast changes',
        'Utility requirements and scheduling',
      ],
      faqs: [
        {q: 'How long will the power be off?', a: 'Usually most of one day for a straight replacement. The utility sets the disconnect and reconnect window, and we schedule around it.'},
        {q: 'Do I need a permit?', a: 'Yes. Panel and service work requires a permit and inspection. We pull it and meet the inspector.'},
        {q: 'Do I really need 200 amps?', a: 'Not always. A load calculation shows whether your current service can handle what you plan to add. Sometimes a smaller change, or a load-management device, is enough.'},
        {q: 'Why does the price vary?', a: 'Panel location, the condition of the service entrance and the utility’s requirements all change the scope. You get a written estimate after a site visit.'},
      ],
      related: ['subpanel-installation', 'ev-charger-installation', 'grounding-surge-protection'],
    },
  },
  {
    id: 'subpanel-installation',
    cat: 'Power',
    name: 'Subpanel Installation & Feeder Upgrades',
    blurb: 'New subpanels and feeders for garages, additions, ADUs and workshops — sized, routed and grounded correctly.',
    img: subpanel,
    price: {from: 1250},
    detail: {
      lead: 'When a garage, addition or accessory space needs more circuits, a subpanel brings the power to where you need it — without crowding the main panel.',
      overview: [
        'We install new subpanels, replace or reroute existing feeders, and add circuit capacity to garages, workshops, additions, accessory spaces and existing buildings.',
        'The work is in the details: conductors sized for the load and the distance, a safe route, neutral and ground kept separate at the subpanel, and a breaker in the main panel sized to protect the feeder.',
      ],
      includes: [
        'Load review and subpanel sizing',
        'Feeder conductors sized for load and distance',
        'Routing through conduit, attic or trench as needed',
        'Correct grounding and bonding',
        'New branch circuits as required',
        'Permit and inspection',
      ],
      signs: [
        'A garage workshop or home gym',
        'A room addition, ADU or detached studio',
        'The main panel is out of spaces',
        'An old or damaged feeder to an outbuilding',
      ],
      factors: [
        'Distance between the main panel and the subpanel',
        'Route — interior, attic, exterior conduit or trench',
        'Subpanel size and number of new circuits',
        'Whether the main service has spare capacity',
      ],
      faqs: [
        {q: 'Will a subpanel give me more power?', a: 'It gives you more circuits, not more total capacity. If your main service is near its limit, we’ll tell you and price a panel upgrade instead.'},
        {q: 'Can you run power to a detached garage or ADU?', a: 'Yes, in conduit, including trenching where needed. Some ADUs need their own service — we check what your project requires.'},
        {q: 'Does a subpanel need a permit?', a: 'Yes. We pull the permit and handle the inspection.'},
        {q: 'Can you replace an old feeder?', a: 'Yes. We replace undersized or damaged feeders and reroute them where the old path isn’t practical.'},
      ],
      related: ['panel-upgrades', 'dedicated-circuits', 'wiring-rewiring'],
    },
  },
  {
    id: 'ev-charger-installation',
    cat: 'Power',
    name: 'EV Charger Installation',
    blurb: 'Hardwired Level 2 chargers and 240V EV outlets, with a panel capacity check before we start.',
    img: ev,
    price: {from: 850},
    detail: {
      lead: 'We install hardwired Level 2 chargers and 240-volt EV receptacles — after checking that your panel can carry the load.',
      overview: [
        'Every EV install starts at your panel: its capacity, its free spaces, and what else runs at the same time. From there we choose the circuit size and protection, and the shortest clean route to where you park.',
        'We install the charger you bought, or help you choose one, set its current limit to match the circuit, and test it with your car if it’s home.',
      ],
      includes: [
        'Panel capacity check and load calculation',
        'A dedicated 240V circuit sized for the charger',
        'Hardwired charger, or a NEMA 14-50 / 6-50 receptacle',
        'GFCI protection where required',
        'Charger configuration and a charging test',
        'Permit and inspection',
      ],
      signs: [
        'A new or upcoming electric vehicle',
        'Charging on a 120V outlet is too slow',
        'A second EV in the household',
        'Charging for a small business parking area',
      ],
      factors: [
        'Distance from the panel to the parking spot',
        'Panel capacity — some homes need an upgrade or load management',
        'Garage wall vs. exterior wall or pedestal',
        'Hardwired charger vs. receptacle',
      ],
      faqs: [
        {q: 'Hardwired charger or a 240V outlet?', a: 'A hardwired charger can deliver more power and avoids wear on an outlet. A NEMA 14-50 receptacle is flexible if you use a portable charger. We recommend one based on your car and your panel.'},
        {q: 'Will I need a panel upgrade?', a: 'Not always. A load calculation tells us. Often a smaller circuit or a load-management device avoids a full upgrade.'},
        {q: 'Are there rebates?', a: 'LADWP and Southern California Edison have offered EV charger rebates, but programs change — check current eligibility. We can provide the invoice and permit details programs usually ask for.'},
        {q: 'Can you install a charger I already bought?', a: 'Yes, any UL-listed charger. Have it delivered to the site before the visit.'},
      ],
      related: ['panel-upgrades', 'dedicated-circuits', 'subpanel-installation'],
    },
  },
  {
    id: 'dedicated-circuits',
    cat: 'Power',
    name: 'Dedicated 120V & 240V Circuits',
    blurb: 'Dedicated lines for dryers, kitchen appliances, laundry, HVAC equipment and heaters — sized for the load.',
    img: circuits,
    price: {from: 750, note: '240V dryer line'},
    detail: {
      lead: 'Big appliances need a circuit of their own. We run dedicated 120V and 240V lines sized to the equipment, when your electrical system can support them.',
      overview: [
        'Sharing a circuit with a dryer, oven, microwave or heater is how breakers trip and wires run hot. A dedicated circuit gives the appliance its own breaker and conductors sized to the manufacturer’s rating.',
        'We install dedicated circuits for dryers, ranges and cooktops, dishwashers, microwaves, refrigerators, laundry equipment, HVAC-related connections, electric heaters and workshop tools — after checking that your panel has the capacity.',
      ],
      includes: [
        'A review of the appliance specs and panel capacity',
        'A new breaker and correctly sized conductors',
        'The right receptacle (e.g. NEMA 14-30 for dryers) or a hardwired connection',
        'GFCI/AFCI protection where required',
        'Testing under load',
      ],
      signs: [
        'A new dryer, range or cooktop',
        'Switching from gas to electric appliances',
        'Breakers trip when two appliances run',
        'Space heaters, mini-splits or shop tools',
      ],
      factors: [
        'Distance from the panel',
        'Voltage and amperage of the appliance',
        'Free spaces and capacity in the panel',
        'Finished walls vs. open access',
      ],
      faqs: [
        {q: 'Why “starting at” $750 for a dryer line?', a: 'A short, accessible run from a panel with spare capacity sits at the low end. Long runs, finished walls or panel work add to it — you get the exact number in your estimate.'},
        {q: 'Can you convert a gas dryer or range location to electric?', a: 'Yes, if the panel has the capacity. If it doesn’t, we’ll show you the options, including a panel upgrade.'},
        {q: 'Do mini-splits and heat pumps need a dedicated circuit?', a: 'Yes. We run the circuit and the disconnect; your HVAC contractor sets and connects the equipment.'},
        {q: 'Do I need a permit?', a: 'New circuits generally do. We take care of it.'},
      ],
      related: ['panel-upgrades', 'ev-charger-installation', 'subpanel-installation'],
    },
  },
  {
    id: 'wiring-rewiring',
    cat: 'Power',
    name: 'Electrical Wiring & Rewiring',
    blurb: 'New circuits, extensions, relocations and replacement of outdated wiring for remodels, kitchens, baths and commercial spaces.',
    img: wiring,
    detail: {
      lead: 'From one new circuit to a whole-house rewire, we wire remodels, kitchens, bathrooms, garages and commercial spaces to current code.',
      overview: [
        'A remodel is the best time to fix wiring: walls are open, layouts are changing, and kitchens and bathrooms carry strict code requirements. We add new circuits, extend branch circuits, relocate devices and replace outdated wiring.',
        'In older Los Angeles homes we often find ungrounded or cloth-insulated wiring and overloaded circuits. We assess what’s there and replace what needs replacing — room by room or all at once.',
      ],
      includes: [
        'New circuits and branch-circuit extensions',
        'Circuit and device relocations',
        'Kitchen and bathroom circuits to code',
        'Replacement of outdated or damaged wiring',
        'Outlet and switch installation',
        'Rough-in and final inspections',
      ],
      signs: [
        'A kitchen, bath or whole-home remodel',
        'An older home with ungrounded outlets',
        'Two-prong outlets or cloth-covered wiring',
        'Converting a garage or adding a room',
      ],
      factors: [
        'Open walls vs. finished walls',
        'Number of circuits and devices',
        'Access from the attic or crawl space',
        'Permit and inspection stages',
      ],
      faqs: [
        {q: 'Do I need to rewire the whole house?', a: 'Not always. We inspect and prioritize — sometimes replacing a few circuits and adding grounding where it matters is enough.'},
        {q: 'Can you rewire without tearing out walls?', a: 'Often, using attic and crawl-space access and small openings. Some patching is usually needed.'},
        {q: 'Do you work with my general contractor?', a: 'Yes. We schedule rough-in and finish around the other trades and attend the inspections.'},
        {q: 'Is knob-and-tube wiring a problem?', a: 'It’s ungrounded and often brittle with age, and many insurers ask for it to be replaced. We can assess and replace it.'},
      ],
      related: ['outlets-switches', 'subpanel-installation', 'permits-inspections'],
    },
  },

  /* ── Repairs & safety ─────────────────────────────────── */
  {
    id: 'troubleshooting-repairs',
    cat: 'Repairs',
    name: 'Electrical Troubleshooting & Repairs',
    blurb: 'Power loss, tripping breakers, dead outlets, flickering lights — we find the cause, then fix it.',
    img: troubleshooting,
    price: {from: 150, note: 'Service call'},
    detail: {
      lead: 'Something isn’t working and you don’t know why. We find the cause first — then repair or replace what failed, not just the symptom.',
      overview: [
        'We trace power loss, tripping breakers, dead or warm outlets, flickering or malfunctioning lights, voltage irregularities and other electrical problems in homes and small commercial spaces.',
        'Every job starts with a diagnostic service call. Once we’ve found the cause, we explain what we found and quote the repair before we do it.',
      ],
      includes: [
        'A diagnostic visit with proper test equipment',
        'Tracing faults on circuits and devices',
        'Repair or replacement of failed breakers, outlets, switches and fixtures',
        'Spotting overloaded circuits',
        'A clear explanation and a repair quote before any work',
      ],
      signs: [
        'Part of the property lost power',
        'A breaker keeps tripping',
        'Outlets or switches are warm, buzzing or dead',
        'Lights flicker or dim when appliances start',
      ],
      factors: [
        'Time needed to locate the fault',
        'Access to wiring and junction boxes',
        'Parts needed for the repair',
        'Whether the fix needs a permit',
      ],
      faqs: [
        {q: 'What if it’s an emergency?', a: 'If you smell burning, see smoke or sparks, or the panel is hot to the touch, turn off the main breaker if it’s safe to do so and call 911 or your utility first. Then call us.'},
        {q: 'What happens after the diagnosis?', a: 'We explain what we found and give you a price for the repair. Simple repairs can often be done on the same visit.'},
        {q: 'Can you fix flickering LED lights?', a: 'Yes. Incompatible dimmers, loose connections and failing drivers are the usual causes.'},
        {q: 'Do you work on commercial properties?', a: 'Yes — offices, retail and restaurants, including after hours.'},
      ],
      related: ['outlets-switches', 'panel-upgrades', 'wiring-rewiring'],
    },
  },
  {
    id: 'outlets-switches',
    cat: 'Repairs',
    name: 'Outlets, Switches & Safety Devices',
    blurb: 'Outlets, switches, GFCI and AFCI protection, dimmers and USB outlets — installed, added or relocated.',
    img: outlets,
    detail: {
      lead: 'We install, replace, add and relocate outlets and switches, and add the GFCI and AFCI protection current code calls for.',
      overview: [
        'Small devices make a big difference to how a home works and how safe it is. We replace worn or damaged outlets and switches, add GFCI protection in kitchens, bathrooms, laundry rooms, garages and outdoors, and add AFCI protection where required.',
        'We also install dimmers, USB and USB-C outlets, smart switches and occupancy sensors, and add or relocate devices during upgrades and remodels.',
      ],
      includes: [
        'Outlet and switch replacement',
        'GFCI outlets and breakers',
        'AFCI protection where required',
        'Dimmers, smart switches and sensors',
        'USB and USB-C outlets',
        'Adding or relocating outlets and switches',
      ],
      signs: [
        'Loose, cracked or warm outlets',
        'Two-prong outlets',
        'No GFCI protection in wet areas',
        'Not enough outlets where you need them',
      ],
      factors: [
        'Number of devices',
        'Replacing in place vs. adding new locations',
        'GFCI/AFCI breakers vs. devices',
        'Wall type and access',
      ],
      faqs: [
        {q: 'Can you swap two-prong outlets for three-prong?', a: 'Only the right way: we either add a ground, or install GFCI protection and label the outlet as the code requires.'},
        {q: 'What’s the difference between GFCI and AFCI?', a: 'GFCI protects people from shock in wet areas; AFCI protects against arcing faults that can start fires. The code requires each in different places.'},
        {q: 'Can you add an outlet where there isn’t one?', a: 'Yes — by extending a nearby circuit if it has capacity, or by running a new one.'},
        {q: 'Do you install smart switches?', a: 'Yes. Many need a neutral wire in the switch box; we check before you buy.'},
      ],
      related: ['troubleshooting-repairs', 'wiring-rewiring', 'grounding-surge-protection'],
    },
  },
  {
    id: 'grounding-surge-protection',
    cat: 'Repairs',
    name: 'Grounding, Bonding & Surge Protection',
    blurb: 'Grounding electrode systems, bonding conductors and whole-home surge protection for eligible projects.',
    img: grounding,
    detail: {
      lead: 'Grounding and bonding are what make the rest of the system safe. We install or improve them, and add surge protection for the whole property.',
      overview: [
        'Many older properties have missing, corroded or incomplete grounding. We install or improve service grounding electrode systems, bond metal water and gas piping as required, and correct grounding problems we find during other work.',
        'A surge protective device at the panel helps protect appliances, electronics and EV chargers from surges that come in on the service. It’s a small addition that pairs naturally with a panel upgrade.',
      ],
      includes: [
        'Grounding electrode systems — rods, concrete-encased or water pipe',
        'Bonding of metal water and gas piping',
        'Grounding corrections at the panel',
        'Whole-home surge protective device (SPD)',
        'Testing and a written summary of the work',
      ],
      signs: [
        'An older home or panel',
        'Ungrounded outlets throughout',
        'A new panel, EV charger or solar system',
        'Sensitive electronics, or recent surge damage',
      ],
      factors: [
        'Condition of the existing grounding',
        'Access to the electrode and piping',
        'Type of surge protector',
        'Done on its own or with a panel upgrade',
      ],
      faqs: [
        {q: 'Does a whole-home surge protector replace power strips?', a: 'No — they work together. The panel device stops large surges coming in on the service; plug-in protectors handle smaller, local ones.'},
        {q: 'Is surge protection required?', a: 'The current electrical code requires it when a home’s service is installed or replaced. We include it with panel upgrades and can add it to an existing panel.'},
        {q: 'How do I know if my home is grounded?', a: 'Three-prong outlets don’t guarantee it. We test and inspect the grounding at the panel and at the electrode.'},
        {q: 'Can you ground my two-prong outlets?', a: 'Yes — by running a ground, or with GFCI protection where running one isn’t practical.'},
      ],
      related: ['panel-upgrades', 'outlets-switches', 'ev-charger-installation'],
    },
  },
  {
    id: 'permits-inspections',
    cat: 'Repairs',
    name: 'Permits, Inspections & Utility Coordination',
    blurb: 'Electrical permits, inspections and utility service coordination with LADBS, LADWP and Southern California Edison.',
    img: permits,
    detail: {
      lead: 'We handle the paperwork side of electrical work: permits, inspections and utility coordination — with LADBS, LADWP and Southern California Edison, as your project needs.',
      overview: [
        'Most electrical work beyond simple replacements needs a permit, and service work needs coordination with the utility. We file the permit, schedule and attend the inspections, and make the service disconnect and reconnect requests.',
        'We work with the City of Los Angeles (LADBS) and other building departments across Los Angeles County, and with LADWP or Southern California Edison, depending on who serves your property.',
      ],
      includes: [
        'Permit applications filed for you',
        'Inspection scheduling and attendance',
        'Corrections if the inspector asks for changes',
        'Utility service requests — disconnect, reconnect, upgrades',
        'Title 24 lighting documentation where required',
        'Final sign-off paperwork for your records',
      ],
      signs: [
        'Panel upgrades and service changes',
        'New circuits, subpanels and EV chargers',
        'Remodels and additions',
        'Commercial tenant improvements',
      ],
      factors: [
        'Scope of work and jurisdiction',
        'Number of inspections required',
        'Utility involvement',
        'Plan check for larger projects',
      ],
      faqs: [
        {q: 'Does my project need a permit?', a: 'Like-for-like replacements of fixtures and devices usually don’t. New circuits, panels, subpanels, EV chargers and service changes usually do. We’ll tell you in the estimate.'},
        {q: 'Who deals with the inspector?', a: 'We do. We schedule the inspection, meet the inspector on site and handle any corrections.'},
        {q: 'Who is my utility?', a: 'LADWP serves most of the City of Los Angeles; Southern California Edison serves much of the rest of the county, and some cities — like Burbank, Glendale and Pasadena — run their own. We coordinate with whichever serves you.'},
        {q: 'How long do permits take?', a: 'Simple electrical permits are often issued quickly; projects that need plan check take longer. The timing is part of your estimate.'},
      ],
      related: ['panel-upgrades', 'ev-charger-installation', 'wiring-rewiring'],
    },
  },
];

/** How an electrical job runs — shared by /services and every detail page. */
export const SERVICE_STEPS = [
  {n: '01', t: 'Request', d: 'Call, text or send the form — tell us what you need, a few photos help.'},
  {n: '02', t: 'Estimate', d: 'We confirm the scope, with a site visit when it’s needed, and send a written estimate.'},
  {n: '03', t: 'Permit & schedule', d: 'We pull any permits and coordinate with LADWP or SCE when the utility is involved.'},
  {n: '04', t: 'Install & inspect', d: 'Our licensed C-10 crew does the work, cleans up and meets the inspector.'},
];

export const SERVICE_TABS: {id: 'All' | SvcCat; label: string}[] = [
  {id: 'All', label: 'All services'},
  {id: 'Lighting', label: CAT_LABEL.Lighting},
  {id: 'Power', label: CAT_LABEL.Power},
  {id: 'Repairs', label: CAT_LABEL.Repairs},
];

/**
 * Retired handles → where they live now (301 in `services.$handle`). Track and
 * linear are products (catalog), not services; the older 6-service handles were
 * folded into the services above.
 */
export const SERVICE_REDIRECTS: Record<string, string> = {
  'hospitality-architectural-lighting-installation': '/services/architectural-led-lighting',
  'office-linear': '/services/architectural-led-lighting',
  'retail-linear': '/services/architectural-led-lighting',
  'residential-track': '/collections',
  'horeca-track': '/collections',
  'office-track': '/collections',
  'retail-track': '/collections',
  'museum-track': '/collections',
  installation: '/services/architectural-led-lighting',
  'electrical-installation': '/services/commercial-lighting',
  electrical: '/services',
  'title-24-compliance': '/services/permits-inspections',
  'lighting-controls': '/services/lighting-design',
  'led-retrofits': '/services/commercial-lighting',
  'maintenance-service': '/services/troubleshooting-repairs',
};

export function getServiceEntry(handle: string): ServiceEntry | undefined {
  return SERVICES.find((s) => s.id === handle);
}

const usd = (n: number) => `$${n.toLocaleString('en-US')}`;

/** Card/hero price line, e.g. "Starting at $175", "From $150 per light". */
export function priceLabel(price: ServicePrice | undefined): string {
  if (price === 'free') return 'Free with your project';
  if (!price) return 'Free estimate';
  return price.unit
    ? `From ${usd(price.from)} ${price.unit}`
    : `Starting at ${usd(price.from)}`;
}
