import {useEffect, useRef} from 'react';

export function useSectionEnter() {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      !page.current ||
      !('IntersectionObserver' in window) ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;

    // The server renders every section visible. Only sections initially
    // below the viewport get a short entrance, once per visit.
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        entry.target.classList.add('section-enter');
      }
    });
    for (const section of page.current.children) {
      if (
        section.getBoundingClientRect().top >= window.innerHeight &&
        getComputedStyle(section).position !== 'fixed'
      ) {
        observer.observe(section);
      }
    }
    return () => observer.disconnect();
  }, []);

  return page;
}
