import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import {useLocation} from 'react-router';
import {X} from 'lucide-react';

type AsideType = 'search' | 'cart' | 'mobile' | 'quote' | 'closed';

/**
 * What the quote drawer was opened *about*. Set when the request starts from a
 * product page, so the lead reaches sales naming the fixture instead of an
 * anonymous "someone wants a quote".
 */
export type QuoteContext = {
  productTitle: string;
  /** Selected variant, e.g. "Black / 3000K". Omitted for single-variant items. */
  variantTitle?: string;
  quantity: number;
  /** Product path, so the description links straight back to the item. */
  path: string;
  /** 'install' (default) asks for the job site; 'pricing' is a price request
   *  for parts or a layout — no address, sales quotes the order; 'service' is
   *  an estimate for a /services job (job site asked, no quantity). */
  kind?: 'install' | 'pricing' | 'service';
  /** What exactly is being quoted (e.g. a configured layout's parts and
   *  estimate), shown in the drawer and sent with the lead. */
  details?: string;
  /** Prefill the form when we already know who is asking (e.g. /visualizer). */
  contact?: {name: string; email: string; phone: string};
};

type AsideContextValue = {
  type: AsideType;
  quoteContext: QuoteContext | null;
  open: (mode: AsideType, quoteContext?: QuoteContext) => void;
  close: () => void;
};

/** Native modality handles Escape, focus containment and returning focus. */
export function useShellDialog(type: AsideType) {
  const {type: activeType, close} = useAside();
  const expanded = type === activeType;
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!expanded || !element) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    (
      element.querySelector<HTMLInputElement>('input[type="search"]') ?? element
    ).focus();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [expanded]);

  return {dialog, close, expanded};
}

/** A native dialog traps focus and restores it to the opener on close.
 * Keep form content mounted so dismissing a panel preserves drafts. */
export function Aside({
  children,
  heading,
  type,
}: {
  children?: React.ReactNode;
  type: AsideType;
  heading: React.ReactNode;
}) {
  const {dialog, close} = useShellDialog(type);
  const id = useId();

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      onCancel={close}
      aria-labelledby={id}
      className="shell-dialog fixed inset-0 h-full max-h-none w-full max-w-none overflow-hidden bg-ink/35 p-0 text-ink backdrop:bg-transparent"
    >
      <aside className="absolute right-0 top-0 z-10 flex h-full w-full max-w-[440px] flex-col bg-canvas">
        <header className="flex items-center justify-between border-b border-hairline px-5 py-3 sm:px-6">
          <h2 id={id} className="type-body-strong text-ink">
            {heading}
          </h2>
          <button
            type="button"
            className="press -mr-3 inline-flex size-11 items-center justify-center rounded-sm text-ink hover:bg-tile"
            onClick={close}
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6">
          {children}
        </div>
      </aside>
      <button
        type="button"
        aria-label="Dismiss panel"
        tabIndex={-1}
        onClick={close}
        className="absolute inset-0 h-full w-full"
      />
    </dialog>
  );
}

const AsideContext = createContext<AsideContextValue | null>(null);

Aside.Provider = function AsideProvider({children}: {children: ReactNode}) {
  const [type, setType] = useState<AsideType>('closed');
  const [quoteContext, setQuoteContext] = useState<QuoteContext | null>(null);
  const {pathname} = useLocation();

  // Any navigation dismisses the panel. Without this the cart drawer's own
  // "View cart" link would leave the drawer sitting on top of the cart page.
  useEffect(() => {
    // Functional form so an already-closed panel is a genuine bail-out. A plain
    // setType('closed') still schedules a render, and on mount that lands
    // inside the layout's Suspense boundary before hydration finishes.
    setType((t) => (t === 'closed' ? t : 'closed'));
  }, [pathname]);

  return (
    <AsideContext.Provider
      value={{
        type,
        quoteContext,
        open: (mode, context) => {
          // Cleared on every open, not just when one is passed: otherwise the
          // next quote from the header would inherit whichever product page the
          // visitor happened to open a request from earlier.
          setQuoteContext(context ?? null);
          setType(mode);
        },
        close: () => setType('closed'),
      }}
    >
      {children}
    </AsideContext.Provider>
  );
};

export function useAside() {
  const aside = useContext(AsideContext);
  if (!aside) {
    throw new Error('useAside must be used within an AsideProvider');
  }
  return aside;
}
