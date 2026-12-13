import {Link} from 'react-router';
import {ArrowRight, Check, Upload, Lamp, SunMoon} from 'lucide-react';
import {Reveal} from '~/components/Reveal';
import {QuoteButton} from '~/components/QuoteButton';
import {Compare} from '~/components/Compare';
import {parseTiers, type Tier} from '~/lib/bulk';
import {ALS_HANDLE, TIERS as ALS_TIERS} from '~/lib/als';
import {FTC_HANDLE, FTC_MOCK_TIERS} from '~/lib/ftc';
import {SERVICES, getServiceEntry, priceLabel} from '~/lib/services-catalog';
import alsStage from '~/assets/home/als-3d.jpg?url';
import alsStageSq from '~/assets/home/als-3d-sq.jpg?url';
import vizBefore from '~/assets/ftc/sim-room.jpg?url';
import vizAfter from '~/assets/viz/demo-after.jpg?url';
import ecoFloor from '~/assets/ftc/open-office.jpg?url';
import planImg from '~/assets/mp/svc-plan.jpg?url';
import evImg from '~/assets/svc/ev-charger.jpg?url';

/**
 * The homepage leads with what's new (owner, 2026-12): the ALS 3D
 * configurator, the room visualizer, then a 2×2 of the ECO clearance,
 * up-front electrical pricing, volume pricing and the free lighting plan.
 * Prices come from Shopify (`HomeSpotlight` in routes/_index.tsx); the
 * pictures are the real configurator UI and the visualizer's own demo pair.
 */

type Money = {amount: string};
export type SpotProduct = {
  priceRange: {minVariantPrice: Money};
  compareAtPriceRange: {minVariantPrice: Money};
  volumeTiers?: {value: string} | null;
} | null;

const usd = (amount?: string) => {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `$${n.toLocaleString('en-US', {
    minimumFractionDigits: n % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
};

const ALS_PDP = `/products/${ALS_HANDLE}`;
const ALS_DESIGN = `${ALS_PDP}/design`;
const ECO_PDP = `/products/${FTC_HANDLE}`;

/* ─────────────────────────── 1 · ALS configurator ─────────────────────────── */

/** Live custom.volume_tiers, else the preview tiers the PDPs fall back to. */
function tiersOf(p: SpotProduct, fallback: Tier[]) {
  const live = parseTiers(p?.volumeTiers?.value);
  return live.length ? live : fallback;
}

export function AlsHero({als}: {als: SpotProduct}) {
  const from = usd(als?.priceRange.minVariantPrice.amount);
  const topPct = tiersOf(als, ALS_TIERS).at(-1)?.pct;
  return (
    <section className="bg-[#121317] text-white">
      <div className="container-page flex flex-col items-center pt-16 text-center md:pt-20">
        <Reveal className="flex flex-col items-center">
          <p className="type-eyebrow !text-sky">New · ALS configurator</p>
          <h1 className="type-hero mt-4 max-w-4xl text-balance text-white">
            Design your light in 3D.
          </h1>
          <p className="type-lead mt-5 max-w-2xl text-white/70">
            Pick a rectangle, an L, a T — or draw your own shape. Set every side
            in 2 ft steps, switch it on, turn it around, and order exactly the
            sections and connectors it takes.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            <Link
              to={ALS_DESIGN}
              prefetch="intent"
              className="press inline-flex h-11 items-center gap-2 rounded-sm bg-primary px-7 text-[15px] font-medium text-white hover:bg-primary/90"
            >
              Start designing <ArrowRight className="size-4" />
            </Link>
            <Link
              to={ALS_PDP}
              prefetch="intent"
              className="press inline-flex h-11 items-center rounded-sm border border-white/30 px-6 text-[15px] font-medium text-white hover:border-white/60"
            >
              Shop ALS sections
            </Link>
          </div>
        </Reveal>
      </div>

      <Reveal delay={80} className="mx-auto mt-12 max-w-[1240px] px-4 sm:px-8">
        <Link
          to={ALS_DESIGN}
          prefetch="intent"
          aria-label="Open the ALS configurator"
          className="img-zoom block overflow-hidden rounded-lg ring-1 ring-white/10"
        >
          {/* Phones get a crop without the configurator's chrome, which would
              be too small to read at that width. */}
          <picture>
            <source media="(min-width: 640px)" srcSet={alsStage} />
            <img
              src={alsStageSq}
              alt="The ALS configurator: an 8 × 4 ft rectangle of linear sections, lit, in 3D"
              width={1000}
              height={921}
              className="w-full"
            />
          </picture>
        </Link>
      </Reveal>

      <div className="container-page flex justify-center gap-2 py-10 text-center md:py-16 [&>*]:flex-1">
        {[
          {k: from ? `${from}` : '2 · 4 · 8 ft', v: from ? 'per section · 2, 4 or 8 ft' : 'section lengths'},
          {k: 'Any shape', v: 'L, T, X and Y connectors'},
          ...(topPct ? [{k: `Up to ${topPct}% off`, v: 'by volume, applied in the cart'}] : []),
        ].map((s) => (
          <div key={s.v}>
            <p className="tnum text-[19px] font-semibold tracking-[-0.01em] sm:text-[26px] md:text-[30px]">{s.k}</p>
            <p className="mt-1 text-[12px] leading-snug text-white/60 sm:text-[14px]">{s.v}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────────── 2 · Visualizer ────────────────────────────── */

export function VisualizerTile() {
  const steps = [
    {icon: Upload, t: 'Upload a photo', d: 'A wide shot of your room, from your phone.'},
    {icon: Lamp, t: 'Pick a fixture', d: 'Any light from our catalog, at its real size.'},
    {icon: SunMoon, t: 'Day, night or both', d: 'See it installed and switched on in about a minute.'},
  ];
  return (
    <section className="bg-parchment">
      <div className="container-page section-y grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <Reveal>
          <p className="type-eyebrow !text-primary">New · Room visualizer</p>
          <h2 className="type-display mt-4 text-balance text-ink">
            See it in your space.
          </h2>
          <p className="type-lead mt-5 max-w-xl text-ink-muted">
            Not sure how a fixture will look in your room? Upload a photo and
            our visualizer shows it installed — by day, by night, or both.
          </p>
          <ol className="mt-8 grid list-none gap-5">
            {steps.map((s, i) => (
              <li key={s.t} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-primary ring-1 ring-hairline">
                  <s.icon className="size-[18px]" strokeWidth={1.8} />
                </span>
                <span>
                  <span className="type-body-strong block text-ink">
                    <span className="tnum mr-1.5 text-ink-subtle">{i + 1}.</span>
                    {s.t}
                  </span>
                  <span className="type-caption block text-ink-muted">{s.d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              to="/visualizer"
              prefetch="intent"
              className="press inline-flex h-11 items-center gap-2 rounded-sm bg-primary px-7 text-[15px] font-medium text-white hover:bg-primary/90"
            >
              Try it with your photo <ArrowRight className="size-4" />
            </Link>
            <span className="type-caption text-ink-subtle">Free · about a minute</span>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <div
            className="relative overflow-hidden rounded-lg bg-ink shadow-[0_30px_70px_-30px_rgba(10,20,50,0.55)]"
            style={{aspectRatio: '3 / 2'}}
          >
            <Compare
              before={vizBefore}
              after={vizAfter}
              afterLabel="After"
              alt="A conference room shown with linear pendants installed and switched on"
            />
          </div>
          <p className="type-fine mt-3 text-center text-ink-subtle">
            Drag to compare. AI visualization for illustration — your designer
            confirms layout and light levels.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ─────────────────────────────── 3 · 2×2 grid ─────────────────────────────── */

const SERVICE_PICKS = [
  'panel-upgrades',
  'ev-charger-installation',
  'recessed-lighting',
  'troubleshooting-repairs',
];

export function NewGrid({eco}: {eco: SpotProduct}) {
  const price = usd(eco?.priceRange.minVariantPrice.amount);
  const compare = usd(eco?.compareAtPriceRange.minVariantPrice.amount);
  const showCompare =
    compare &&
    Number(eco?.compareAtPriceRange.minVariantPrice.amount) >
      Number(eco?.priceRange.minVariantPrice.amount);
  const tiers = tiersOf(eco, FTC_MOCK_TIERS);
  const topPct = tiers.at(-1)?.pct;
  const services = SERVICE_PICKS.map(getServiceEntry).filter(
    (s): s is NonNullable<typeof s> => Boolean(s),
  );

  return (
    <section className="bg-canvas py-3">
      <div className="mx-auto grid max-w-[1440px] gap-3 px-3 md:grid-cols-2">
        {/* ECO — last chance */}
        <Reveal className="ftc-deep relative flex min-h-[600px] flex-col overflow-hidden rounded-lg text-white">
          <div className="px-8 pt-12 text-center md:px-12">
            <p className="type-eyebrow !text-white/75">Last chance · ECO series</p>
            <h2 className="type-display-sm mt-3 text-balance text-white">
              4 ft Linear LED Pendant
            </h2>
            <p className="type-body mt-3 text-white/75">
              Even, office-grade light for a whole floor. ETL &amp; DLC listed,
              0–10V dimming.
            </p>
            {price ? (
              <p className="mt-5 flex items-baseline justify-center gap-2">
                <span className="tnum text-[40px] font-semibold leading-none tracking-[-0.02em]">{price}</span>
                {showCompare ? <s className="tnum text-[18px] text-white/55">{compare}</s> : null}
                <span className="text-[14px] text-white/70">per fixture</span>
              </p>
            ) : null}
            <div className="mt-6 flex items-center justify-center gap-5">
              <Link to={ECO_PDP} prefetch="intent" className="press inline-flex h-10 items-center rounded-sm bg-white px-6 text-[14px] font-semibold text-ink hover:bg-white/90">
                Buy now
              </Link>
              <Link to={ECO_PDP} prefetch="intent" className="inline-flex items-center gap-1 text-[14px] font-medium text-white hover:underline">
                Learn more <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
          <img
            src={ecoFloor}
            alt="A Los Angeles open office lit by rows of 4 ft linear pendants"
            loading="lazy"
            className="mx-auto mt-10 w-[88%] flex-1 rounded-t-lg object-cover object-top shadow-[0_-10px_50px_-20px_rgba(0,0,0,0.6)]"
          />
        </Reveal>

        {/* Electrical, priced up front */}
        <Reveal delay={60} className="relative flex min-h-[600px] flex-col overflow-hidden rounded-lg bg-parchment">
          <div className="px-8 pt-12 text-center md:px-12">
            <p className="type-eyebrow !text-primary">New · Electrical services</p>
            <h2 className="type-display-sm mt-3 text-balance text-ink">
              Electrical work, priced up front.
            </h2>
            <p className="type-body mt-3 text-ink-muted">
              Panels, EV chargers, circuits and lighting — by our licensed C-10
              crew, with permits handled.
            </p>
          </div>
          <ul className="mx-auto mt-7 w-full max-w-md list-none divide-y divide-hairline border-y border-hairline px-2">
            {services.map((s) => (
              <li key={s.id}>
                <Link to={`/services/${s.id}`} prefetch="intent" className="group flex items-center justify-between gap-4 py-3.5">
                  <span className="type-body text-ink transition-colors group-hover:text-primary">{s.name}</span>
                  <span className="tnum shrink-0 text-[14px] font-medium text-ink">
                    {priceLabel(s.price).replace('Starting at ', 'from ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-center gap-5">
            <Link to="/services" prefetch="intent" className="press inline-flex h-10 items-center rounded-sm bg-primary px-6 text-[14px] font-medium text-white hover:bg-primary/90">
              All {SERVICES.length} services
            </Link>
            <QuoteButton className="inline-flex items-center gap-1 text-[14px] font-medium text-primary hover:underline">
              Free estimate <ArrowRight className="size-3.5" />
            </QuoteButton>
          </div>
          <img
            src={evImg}
            alt="A Level 2 EV charger installed in a Los Angeles garage"
            loading="lazy"
            className="mx-auto mt-8 h-56 w-[88%] rounded-t-lg object-cover md:mt-auto"
          />
        </Reveal>

        {/* Volume pricing */}
        <Reveal className="relative flex min-h-[520px] flex-col overflow-hidden rounded-lg bg-parchment px-8 pb-10 pt-12 text-center md:px-12">
          <p className="type-eyebrow !text-primary">Volume pricing</p>
          <h2 className="type-display-sm mt-3 text-balance text-ink">
            Buy more, pay less. Automatically.
          </h2>
          <p className="type-body mx-auto mt-3 max-w-md text-ink-muted">
            ALS sections and ECO pendants get cheaper per piece as your order
            grows{topPct ? ` — up to ${topPct}% off` : ''}. No code: the cart
            applies it.
          </p>
          {tiers.length ? (
            <ul className="mx-auto mt-auto flex w-full max-w-md list-none items-end justify-between gap-2 pt-10" aria-label="Volume discount by quantity">
              {tiers.map((t) => (
                <li key={t.min} className="flex flex-1 flex-col items-center gap-2">
                  <span className="tnum text-[15px] font-semibold text-primary">{t.pct}%</span>
                  <span
                    className="w-full rounded-t-[4px] bg-gradient-to-t from-primary to-[#7d9cf0]"
                    style={{height: `${40 + (t.pct / (topPct ?? t.pct)) * 120}px`}}
                  />
                  <span className="tnum text-[12.5px] text-ink-muted">{t.min}+</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-8 flex items-center justify-center gap-5">
            <Link to={ALS_PDP} prefetch="intent" className="inline-flex items-center gap-1 text-[14px] font-medium text-primary hover:underline">
              Shop ALS <ArrowRight className="size-3.5" />
            </Link>
            <Link to={ECO_PDP} prefetch="intent" className="inline-flex items-center gap-1 text-[14px] font-medium text-primary hover:underline">
              Shop ECO <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </Reveal>

        {/* Free lighting plan */}
        <Reveal delay={60} className="relative isolate flex min-h-[520px] flex-col justify-end overflow-hidden rounded-lg bg-onyx text-white">
          <img src={planImg} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-55" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
          <div className="px-8 pb-12 md:px-12">
            <p className="type-eyebrow !text-white/75">Free with your project</p>
            <h2 className="type-display-sm mt-3 max-w-md text-balance text-white">
              A lighting plan, on us.
            </h2>
            <p className="type-body mt-3 max-w-md text-white/75">
              Size a room in two minutes with the calculator — or send a floor
              plan and we return a photometric layout, fixture list and quote.
            </p>
            <ul className="mt-5 grid list-none gap-1.5">
              {['Photometric layout', 'Fixture list, nothing over-ordered', 'Title 24 documented'].map((t) => (
                <li key={t} className="flex items-center gap-2 text-[14px] text-white/85">
                  <Check className="size-4 text-sky" /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <Link to="/lighting-calculator" prefetch="intent" className="press inline-flex h-10 items-center rounded-sm bg-white px-6 text-[14px] font-semibold text-ink hover:bg-white/90">
                Open the calculator
              </Link>
              <QuoteButton className="inline-flex items-center gap-1 text-[14px] font-medium text-white hover:underline">
                Request a plan <ArrowRight className="size-3.5" />
              </QuoteButton>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
