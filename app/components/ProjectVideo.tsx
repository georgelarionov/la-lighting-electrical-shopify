import {useState} from 'react';
import {Play} from 'lucide-react';
import installation from '~/assets/resort-6.jpg?url';
import {responsive} from '~/lib/utils';

export const VIDEO_POSTER = installation;

/** Play the installation film only on request. */
export function ProjectVideo({
  youtubeId,
  alt,
}: {
  youtubeId: string;
  alt: string;
}) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="relative aspect-video w-full bg-ink-black">
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={alt}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play video: ${alt}`}
      className="group/vid relative block w-full"
    >
      <img
        {...responsive(installation)}
        sizes="(min-width: 1280px) 1200px, 100vw"
        fetchPriority="high"
        alt=""
        width={1600}
        height={900}
        className="aspect-video w-full"
      />
      <span className="absolute inset-0 grid place-items-center bg-ink-black/20 group-hover/vid:bg-ink-black/30">
        <span className="grid size-16 place-items-center rounded-full bg-white/95 text-ink shadow-product motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover/vid:scale-105 sm:size-20">
          <Play className="size-6 translate-x-0.5 fill-current sm:size-7" />
        </span>
      </span>
    </button>
  );
}
