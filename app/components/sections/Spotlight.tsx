import {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router';
import {Pause, Play} from 'lucide-react';
import {Compare} from '~/components/Compare';
import {ALS_HANDLE} from '~/lib/als';
import {cn, responsive} from '~/lib/utils';
import lobby from '~/assets/resort-6.jpg?url';
import systemView from '~/assets/home/als-band.jpg?url';
import rectangle from '~/assets/home/als-band-sq.jpg?url';
import customLayout from '~/assets/home/als-custom.jpg?url';
import tee from '~/assets/home/als-t-slide.jpg?url';
import installation from '~/assets/resort-4.jpg?url';
import before from '~/assets/ftc/sim-room.jpg?url';
import after from '~/assets/viz/demo-after.jpg?url';

const system = `/products/${ALS_HANDLE}`;
const design = `${system}/design`;

/** The first slide: the homepage's main photo, preloaded in `_index`. */
export const HERO = {
  src: lobby,
  sizes: '(min-width: 768px) 100vw, 140vw',
};

const slides = [
  {
    title: 'Commercial LED lighting',
    copy: 'Shop fixtures, plan a layout or book installation in Los Angeles.',
    action: 'Shop lighting',
    to: '/collections',
    image: lobby,
    alt: 'Linear lights in the glass walkway at The Resort in Playa Vista',
  },
  {
    title: 'Design in 3D',
    copy: 'Build a custom ALS layout and order the parts together.',
    action: 'Open the 3D builder',
    to: `${design}?shape=rectangle`,
    image: systemView,
    alt: 'Suspended rectangular fixture assembled from ALS sections',
  },
  {
    title: 'Licensed electricians',
    copy: 'Our Los Angeles team installs lighting and upgrades electrical panels.',
    action: 'Request installation',
    to: '/?service=Installation#quote',
    image: installation,
    alt: 'LALE lighting installation at the Playa Vista fitness center',
  },
] as const;

export function HomeHero() {
  const hero = useRef<HTMLElement>(null);
  const start = useRef<React.Touch | null>(null);
  const [current, setCurrent] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  // The other slides' photos wait for the page, so they don't slow the first.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const done = () => setLoaded(true);
    if (document.readyState === 'complete') done();
    else window.addEventListener('load', done, {once: true});
    return () => window.removeEventListener('load', done);
  }, []);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    // Give the visitor a fresh eight seconds when they return to the hero.
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (hero.current) observer.observe(hero.current);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  function advance(delta: number) {
    setCurrent((index) => (index + delta + slides.length) % slides.length);
  }

  return (
    <section
      ref={hero}
      data-home-hero
      data-paused={paused || hidden || undefined}
      aria-label="Lighting and services"
      aria-roledescription="carousel"
      className="home-hero relative isolate grid bg-tile-deep text-white"
      onTouchStart={(event) => {
        start.current = event.touches.length === 1 ? event.touches[0] : null;
      }}
      onTouchCancel={() => {
        start.current = null;
      }}
      onTouchEnd={(event) => {
        if (!start.current) return;
        const dx = event.changedTouches[0].clientX - start.current.clientX;
        const dy = event.changedTouches[0].clientY - start.current.clientY;
        start.current = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          advance(dx < 0 ? 1 : -1);
        }
      }}
    >
      {slides.map((slide, index) => {
        const active = current === index;
        const render = slide.image === systemView;
        const Title = active ? 'h1' : 'div';
        return (
          <div
            key={slide.title}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
            aria-hidden={!active}
            className={cn(
              'relative col-start-1 row-start-1 flex items-end motion-safe:transition-opacity motion-safe:duration-250 motion-safe:ease-out',
              active ? 'opacity-100' : 'pointer-events-none opacity-0',
              render ? 'als-stage isolate' : 'hero-photo',
            )}
          >
            {(index === 0 || active || loaded) && (
              <img
                {...responsive(slide.image)}
                sizes={render ? '(min-width: 768px) 58vw, 100vw' : HERO.sizes}
                alt={slide.alt}
                {...(index === 0
                  ? {fetchpriority: 'high'}
                  : {fetchpriority: 'low'})}
                className={cn(
                  'absolute inset-y-0 right-0 w-full',
                  render
                    ? 'h-auto top-0 left-1/2 max-h-[46%] -translate-x-1/2 md:inset-y-0 md:left-auto md:my-auto md:max-h-full md:w-[58%] md:translate-x-0'
                    : 'size-full object-cover object-[center_42%]',
                )}
              />
            )}
            <div className="container-page relative z-10 pb-20 md:pb-12">
              {render && <p className="type-eyebrow mb-2">New</p>}
              <Title className="type-hero">{slide.title}</Title>
              <p
                className={cn(
                  'type-lead mt-3 max-w-[62ch]',
                  render && 'md:max-w-[34vw]',
                )}
              >
                {slide.copy}
              </p>
              <Link
                to={slide.to}
                tabIndex={active ? 0 : -1}
                className="button-primary mt-5 min-h-12 border-white/50 focus-visible:outline-white md:mt-7"
              >
                {slide.action}
              </Link>
            </div>
          </div>
        );
      })}
      <div className="container-page pointer-events-none relative z-10 col-start-1 row-start-1 flex items-end pb-4 md:justify-end md:pb-12">
        <div
          role="group"
          aria-label="Choose slide"
          className="pointer-events-auto flex items-center gap-2"
        >
          {slides.map(({title}, index) => (
            <button
              type="button"
              key={title}
              aria-label={title}
              aria-pressed={index === current}
              className="press group flex h-11 w-12 items-center focus-visible:outline-white md:w-16"
              onClick={() => setCurrent(index)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                const next =
                  (index + (e.key === 'ArrowLeft' ? -1 : 1) + slides.length) %
                  slides.length;
                setCurrent(next);
                const buttons =
                  e.currentTarget.parentElement?.querySelectorAll('button');
                buttons?.[next]?.focus();
              }}
            >
              <span className="relative block h-0.5 w-full bg-white/55 group-hover:bg-white/80 group-aria-pressed:h-1">
                {index === current && (
                  <span
                    className={cn(
                      'absolute inset-0 bg-white',
                      visible && 'hero-progress',
                    )}
                    onAnimationEnd={() => advance(1)}
                  />
                )}
              </span>
            </button>
          ))}
          <button
            type="button"
            className="press hero-play grid motion-reduce:hidden size-11 place-items-center hover:opacity-80 focus-visible:outline-white"
            aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
            onClick={() => setPaused(!paused)}
          >
            {paused ? (
              <Play size={18} aria-hidden />
            ) : (
              <Pause size={18} aria-hidden />
            )}
          </button>
          <span className="sr-only" aria-live={paused ? 'polite' : 'off'}>
            {slides[current].title}
          </span>
        </div>
      </div>
    </section>
  );
}

const layouts = [
  {
    id: 'rectangle',
    label: 'Rectangle',
    image: rectangle,
    caption: 'Size each side in 2 ft steps. Four L connectors close the loop.',
    alt: 'An 8 by 4 ft rectangle of suspended ALS linear lights',
  },
  {
    id: 't',
    label: 'T-shape',
    image: tee,
    caption: 'Adjust the crossbar and stem around one T connector.',
    alt: 'A suspended ALS T with an 8 ft crossbar and a 4 ft stem',
  },
  {
    id: 'custom',
    label: 'Custom shape',
    image: customLayout,
    caption: 'Draw on a 2 ft grid. We list every section and connector.',
    alt: 'Two square bays of ALS lighting with a 2 ft branch at the center',
  },
] as const;

export function DesignTools() {
  const [active, setActive] = useState(0);
  const layout = layouts[active];

  return (
    <>
      <section id="builder" className="bg-parchment">
        <div className="container-page section-y grid items-center gap-6 md:grid-cols-12">
          <div className="md:col-span-5 lg:pr-12">
            <p className="type-eyebrow mb-3 text-ink-muted">New</p>
            <h2 className="type-display max-w-[16ch]">
              Build a linear system in 3D
            </h2>
            <p className="type-body mt-4 max-w-[41ch] text-ink-muted">
              Start with a shape or draw your own. See the price as you build
              and add the entire ALS layout to your cart.
            </p>
            <Link
              className="button-primary mt-6"
              to={`${design}?shape=${layout.id}`}
            >
              Design in 3D
            </Link>
          </div>
          <figure className="order-first min-w-0 md:order-last md:col-span-7">
            <div className="tool-stage media-frame als-stage grid place-items-center">
              {layouts.map((option) => (
                <img
                  key={option.id}
                  {...responsive(option.image)}
                  sizes="(min-width: 768px) 58vw, 130vw"
                  alt={option.alt}
                  aria-hidden={option !== layout}
                  loading="lazy"
                  className={cn(
                    'absolute w-auto aria-hidden:opacity-0 motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out',
                    option.id === 't'
                      ? '-top-[10%] h-[110%]'
                      : option.id === 'custom'
                        ? 'top-0 h-[calc(100%-4rem)] max-w-none'
                        : 'top-0 h-[calc(100%-3rem)]',
                  )}
                />
              ))}
              <div
                role="group"
                aria-label="Preview layout"
                className="absolute bottom-2 grid max-[360px]:flex w-[calc(100%-1rem)] max-w-sm grid-cols-3 rounded-sm border border-white/60 bg-tile-deep text-white md:bottom-5"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-1/3 rounded-sm bg-white max-[360px]:hidden motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
                  style={{transform: `translateX(${active * 100}%)`}}
                />
                {layouts.map((option, index) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={option === layout}
                    className="press type-caption-strong relative min-h-11 hover:underline focus-visible:-outline-offset-4 aria-pressed:text-ink whitespace-nowrap max-[360px]:flex-auto max-[360px]:rounded-sm max-[360px]:text-xs max-[360px]:aria-pressed:bg-white"
                    onClick={() => setActive(index)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <figcaption
              className="type-caption mt-3 min-h-[2lh] text-center text-balance text-ink-muted lg:min-h-[1lh]"
              aria-live="polite"
            >
              {layout.caption}
            </figcaption>
          </figure>
        </div>
      </section>

      <section
        id="preview"
        className="container-page section-y grid items-center gap-6 md:grid-cols-12"
      >
        <div className="tool-stage media-frame bg-tile-deep md:col-span-7">
          <Compare
            before={before}
            after={after}
            afterLabel="AI preview"
            alt="Three 4 ft linear pendants above a conference table"
            loading="lazy"
            hint
          />
        </div>
        <div className="md:col-span-5 md:pl-6 lg:pl-gutter">
          <p className="type-eyebrow mb-3 text-ink-muted">New</p>
          <h2 className="type-display">Preview your space</h2>
          <p className="type-body mt-4 max-w-[41ch] text-ink-muted">
            Upload a photo of your room. See how a fixture could look by day or
            at night.
          </p>
          <Link className="button-primary mt-6" to="/visualizer">
            Try the visualizer
          </Link>
        </div>
      </section>
    </>
  );
}
