# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary:** small businesses and contractors who pick lighting from a photo or a short description and need to finish a space on schedule (offices, conference rooms, retail, hospitality). They buy online at the posted price and want to see the full cost, the kit contents and the lead time before they pay.
- **Secondary:** specifiers (architects, designers, facility managers) replacing a fixture to a spec. They need spec sheets, dimensions, dimming, voltage and comparable configuration.
- Both read on phones on site and on desktops at the office.

## Product Purpose
Los Angeles Lighting & Electrical (LALE) sells architectural linear lighting online and books licensed electrical, installation and lighting-design work in LA. Success over the first 60 days of the current run is total USD gross profit from paid online orders of the two focus families: **ALS** (modular linear system, internal name ILS) and **ECO pendant** (spec model FTC, a 4 ft standalone pendant being sold off as last units).

## Positioning
A licensed C-10 electrical contractor that also stocks the fixtures in California: buy the light at an open price, and the same team can plan the layout and install it. Products ship from California in 1–2 business days.

## Operating Context
- Shopify Hydrogen storefront on Oxygen; Preview and Production read the same Shopify store, so data edits are live immediately.
- Main path: product page → cart → Shopify checkout at the posted price. Secondary paths: bulk/trade pricing, request a quote, free lighting plan, licensed install.
- B2B pricing (groups, per-customer percent, per-variant prices) and volume tiers are applied in the cart by a Shopify Functions discount; the product page shows the same math.
- Marketing decisions, evidence and open owner questions live in `marketing/runs/*/records/decisions.md`.

## Capabilities and Constraints
- Prices, variants and availability always come from Shopify. Inventory counts are not exposed (tracking off, no storefront inventory scope), so stock is stated as "In stock in California", never as a number.
- Shipping copy must match what checkout charges. Returns: 30% restocking fee, buyer pays return shipping.
- ECO pendant: pendant mount only (J-box canopy included; T-clip/T-support for drop ceilings sold separately), cable up to 15 ft, standalone (not linkable). No reorder: "last units" is true.
- Customer-facing copy is plain US English; internal notes are Russian.
- Open: ECO parcel shipping rate vs $279 freight, return window, COGS for volume-tier margin.

## Brand Commitments
- Name: Los Angeles Lighting & Electrical (LALE). Licensed C-10 electrical contractor (company license, may be shown).
- Visual language in production: the 2026 Tesla-style redesign (white/achromatic, accent blue `#3e6ae1` for primary actions, Inter, no serif, small radii). Tokens in `app/styles/tailwind.css`.
- Voice: precise, engineered, plain. No buzzwords. No sparkle or star icons anywhere in UI.

## Evidence on Hand
- Product photography in Shopify (studio, mounting, desk, meeting room, open office frames for ECO); self-hosted marketing imagery in `app/assets/` and `app/assets/mp/`.
- ECO spec sheet (LED Lights Direct, model FTC): 30 W, 3,000 lm, CRI 91+, 0–10V/1–10V, 48 × 2.76 × 2.56 in, 30,000 h, downlight. 100–277 V from the LED Lights Direct product page.
- Certifications: owner states UL/ETL listing and DLC for the linear lines and instructed showing UL, ETL and DLC marks on ECO without file numbers (2026-11-13, D19). File numbers and certificates not yet supplied.
- Absent, must not be fabricated: customer reviews, ratings, "best seller" claims, project attributions for ECO, stock counts, countdowns. Generated images are atmosphere only, never presented as a real installation.

## Product Principles
1. Price truth first: the number on the page is the number in the cart.
2. Show the whole cost early: unit price, total for the chosen quantity, shipping, before checkout.
3. Facts carry a source; when evidence is missing, say less rather than invent.
4. One clear purchase path per page; quotes, plans and install are secondary doors.
5. Phones are a first-class buying surface.
