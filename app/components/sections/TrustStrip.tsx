import {Link} from 'react-router';
import {
  BadgeCheck,
  ClipboardCheck,
  DraftingCompass,
  ShieldCheck,
} from 'lucide-react';
import {TRUST_ITEMS} from '~/lib/site';

const icons = [BadgeCheck, ShieldCheck, ClipboardCheck, DraftingCompass];

export function TrustStrip() {
  return (
    <div className="container-page pb-6 md:pt-3 md:pb-8">
      <ul className="type-caption grid grid-cols-2 gap-x-2 text-ink-muted md:grid-cols-4 md:gap-x-6">
        {TRUST_ITEMS.map((item, index) => {
          const Icon = icons[index];
          return (
            <li className="flex items-center gap-2 md:gap-3" key={item}>
              <Icon size={19} strokeWidth={1.5} aria-hidden />
              {item === 'Free lighting plan' ? (
                <Link className="link-line" to="/?service=Lighting+plan#quote">
                  {item}
                </Link>
              ) : (
                <span className="py-2">{item}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
