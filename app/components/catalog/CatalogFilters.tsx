import {useState} from 'react';
import {useNavigation, useSearchParams} from 'react-router';
import {ChevronDown, SlidersHorizontal, X} from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '~/components/ui/sheet';
import {b2bPrice, useB2B} from '~/lib/b2b';
import {featuredRank, type CatalogProduct} from '~/lib/catalog';
import {ProductGrid} from './ProductGrid';

const GROUPS = [
  {key: 'cat', title: 'Category'},
  {key: 'cct', title: 'Color temperature'},
  {key: 'finish', title: 'Finish'},
] as const;

type Facet = (typeof GROUPS)[number]['key'];
type Row = {product: CatalogProduct; price: number};

const SORTS = [
  {value: '', title: 'Featured'},
  {value: 'price-asc', title: 'Lowest price'},
  {value: 'price-desc', title: 'Highest price'},
  {value: 'title', title: 'Name A to Z'},
];

const FILTERS = ['cat', 'cct', 'finish', 'min', 'max'];

function reset(params: URLSearchParams) {
  const next = new URLSearchParams(params);
  FILTERS.forEach((key) => next.delete(key));
  return next;
}

function update(params: URLSearchParams, key: string, value: string) {
  const next = new URLSearchParams(params);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

function toggle(params: URLSearchParams, key: Facet, value: string) {
  const next = new URLSearchParams(params);
  if (next.has(key, value)) next.delete(key, value);
  else next.append(key, value);
  return next;
}

function priceError(params: URLSearchParams) {
  const min = params.get('min');
  const max = params.get('max');
  for (const value of [min, max]) {
    if (
      value !== null &&
      (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) ||
        !Number.isFinite(Number(value)))
    )
      return 'Enter a price of $0 or more with up to two decimal places.';
  }
  if (max !== null && Number(min) > Number(max))
    return 'The maximum price must be at least the minimum.';
  return null;
}

function matches({product, price}: Row, params: URLSearchParams) {
  if (params.has('min') && price < Number(params.get('min'))) return false;
  if (params.has('max') && price > Number(params.get('max'))) return false;
  return GROUPS.every(({key}) => {
    const selected = params.getAll(key);
    if (!selected.length) return true;
    return key === 'cat'
      ? selected.includes(product.cat)
      : product[key].some((option) => selected.includes(option));
  });
}

function countLabel(count: number) {
  return `${count} ${count === 1 ? 'product' : 'products'}`;
}

type Controls = {
  params: URLSearchParams;
  commit: (params: URLSearchParams) => void;
};

function FilterDrawer({params, commit, rows}: Controls & {rows: Row[]}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(params);
  const error = priceError(draft);
  const count = error ? 0 : rows.filter((row) => matches(row, draft)).length;
  const active = FILTERS.reduce((n, key) => n + params.getAll(key).length, 0);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(params);
        setOpen(next);
      }}
    >
      <SheetTrigger className="press type-caption-strong flex min-h-11 items-center gap-2 text-ink hover:text-ink-subtle md:text-body">
        <SlidersHorizontal size={18} strokeWidth={1.5} aria-hidden />
        Filters
        {active > 0 && <span className="max-sm:sr-only">({active})</span>}
      </SheetTrigger>
      <SheetContent
        showCloseButton={false}
        className="h-dvh w-full gap-0 bg-canvas text-ink sm:max-w-md"
      >
        <div className="flex items-center justify-between px-5 py-4 md:px-8 md:py-6">
          <SheetTitle className="type-display-sm font-light">
            Filters
          </SheetTitle>
          <SheetClose
            className="press -mr-2 grid size-11 place-items-center rounded-sm hover:bg-tile"
            aria-label="Close filters"
          >
            <X size={22} strokeWidth={1.5} aria-hidden />
          </SheetClose>
        </div>
        <SheetDescription className="sr-only">
          Choose filters, then show the matching products.
        </SheetDescription>
        <form
          className="flex min-h-0 flex-1 flex-col"
          method="get"
          onSubmit={(event) => {
            event.preventDefault();
            if (!count) return;
            commit(draft);
            setOpen(false);
          }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 md:px-8">
            {GROUPS.map(({key, title}) => {
              const options = Array.from(
                new Set(rows.flatMap(({product}) => product[key])),
              ).sort((a, b) => a.localeCompare(b, 'en-US', {numeric: true}));
              if (!options.length || (key === 'cat' && options.length === 1))
                return null;
              // Count each option against the *other* facets. Within a facet
              // checking two values includes either of them.
              const rest = new URLSearchParams(draft);
              rest.delete(key);
              const candidates = rows.filter((row) => matches(row, rest));
              return (
                <fieldset
                  key={key}
                  className="min-w-0 border-t border-hairline py-4"
                >
                  <legend className="type-body-strong float-left mb-2 w-full">
                    {title}
                  </legend>
                  <div className="clear-both">
                    {options.map((value) => {
                      const checked = draft.has(key, value);
                      const total = candidates.filter(({product}) =>
                        key === 'cat'
                          ? product.cat === value
                          : product[key].includes(value),
                      ).length;
                      return (
                        <label
                          key={value}
                          className="type-body flex min-h-12 cursor-pointer items-center gap-3 wrap-anywhere text-ink-muted hover:text-ink has-disabled:cursor-not-allowed has-disabled:text-ink-subtle"
                        >
                          <input
                            type="checkbox"
                            name={key}
                            value={value}
                            className="size-5 shrink-0 cursor-pointer accent-ink disabled:cursor-not-allowed disabled:opacity-60"
                            checked={checked}
                            disabled={!checked && !total}
                            onChange={() => setDraft(toggle(draft, key, value))}
                          />
                          {value}
                          <span className="ml-auto tabular-nums text-ink-subtle">
                            {total}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
            <fieldset className="border-t border-hairline py-5">
              <legend className="type-body-strong float-left mb-4 w-full">
                Starting price
              </legend>
              <div className="clear-both grid grid-cols-2 gap-4">
                {(['min', 'max'] as const).map((key) => (
                  <label className="type-caption text-ink-muted" key={key}>
                    {key === 'min' ? 'Minimum ($)' : 'Maximum ($)'}
                    <input
                      type="text"
                      name={key}
                      inputMode="decimal"
                      aria-invalid={!!error}
                      aria-describedby={error ? 'price-error' : undefined}
                      value={draft.get(key) ?? ''}
                      placeholder={key === 'min' ? '0' : 'Any'}
                      className="type-body mt-2 h-12 w-full rounded-sm border border-ink-subtle px-3 text-ink tabular-nums placeholder:text-ink-subtle aria-invalid:border-destructive"
                      onChange={(event) =>
                        setDraft(
                          update(
                            draft,
                            key,
                            event.target.value.replace(',', '.'),
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-hairline p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-8">
            {!count && (
              <p
                id="price-error"
                className="type-caption w-full text-ink"
                role="alert"
              >
                {error ??
                  'No matches. Try a wider price range or clear the filters.'}
              </p>
            )}
            <button
              type="button"
              disabled={!FILTERS.some((key) => draft.has(key))}
              className="link-line disabled:opacity-50"
              onClick={() => setDraft(reset(draft))}
            >
              Clear all
            </button>
            <button
              type="submit"
              disabled={!count}
              className="button-primary min-h-12 flex-1"
              aria-live="polite"
            >
              {error
                ? 'Check price range'
                : count
                  ? `Show ${countLabel(count)}`
                  : 'No matches'}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function AppliedFilters({params, commit}: Controls) {
  const tags = GROUPS.flatMap(({key}) =>
    [...new Set(params.getAll(key))].map((value) => ({
      id: `${key}-${value}`,
      label: value || 'Unknown filter',
      remove: () => commit(toggle(params, key, value)),
    })),
  );
  for (const key of ['min', 'max']) {
    const value = params.get(key);
    if (value !== null)
      tags.push({
        id: key,
        label: value
          ? `${key === 'min' ? 'From' : 'Up to'} $${value}`
          : key === 'min'
            ? 'Minimum price'
            : 'Maximum price',
        remove: () => commit(update(params, key, '')),
      });
  }

  if (!tags.length) return null;
  return (
    <div
      role="group"
      aria-label="Applied filters"
      className="mb-5 flex flex-wrap gap-x-5"
    >
      {tags.map(({id, label, remove}) => (
        <button
          key={id}
          type="button"
          className="press type-caption inline-flex min-h-11 min-w-11 max-w-full items-center gap-2 wrap-anywhere text-ink-muted hover:text-ink"
          aria-label={`Remove ${label}`}
          onClick={remove}
        >
          {label}
          <X className="shrink-0" size={16} strokeWidth={1.5} aria-hidden />
        </button>
      ))}
      <button
        type="button"
        className="link-line"
        onClick={() => commit(reset(params))}
      >
        Clear all
      </button>
    </div>
  );
}

export function CatalogFilters({products}: {products: CatalogProduct[]}) {
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  const pending = navigation.location?.pathname.includes('/collections');
  const commit = (next: URLSearchParams) =>
    setParams(next, {preventScrollReset: true, replace: true});
  const b2b = useB2B();
  const rows = products.map((product) => ({
    product,
    price: b2bPrice(
      Number(product.priceRange.minVariantPrice.amount),
      undefined,
      b2b,
    ),
  }));
  const sort =
    SORTS.find(({value}) => value === params.get('sort'))?.value ?? '';
  const error = priceError(params);
  const filtered = rows
    .filter((row) => !error && matches(row, params))
    .sort((a, b) => {
      if (sort === 'price-asc') return a.price - b.price;
      if (sort === 'price-desc') return b.price - a.price;
      if (sort === 'title')
        return a.product.title.localeCompare(b.product.title, 'en-US');
      return featuredRank(a.product) - featuredRank(b.product);
    });

  return (
    <>
      <div className="my-3 flex flex-wrap items-center justify-between gap-x-2 md:mt-4 md:mb-5 md:justify-start md:gap-x-6">
        <FilterDrawer params={params} commit={commit} rows={rows} />
        <h2
          className="type-caption whitespace-nowrap text-ink-subtle tabular-nums max-[23rem]:text-fine"
          aria-live="polite"
        >
          {pending ? 'Updating…' : countLabel(filtered.length)}
        </h2>
        <label className="type-body relative inline-flex min-h-11 items-center gap-3 max-[23rem]:text-caption md:ml-auto">
          <span className="hidden text-ink-subtle sm:inline">Sort by</span>
          <select
            value={sort}
            aria-label="Sort by"
            className="h-11 cursor-pointer appearance-none bg-transparent pr-5 text-right text-ink hover:text-ink-muted"
            onChange={(event) =>
              commit(update(params, 'sort', event.target.value))
            }
          >
            {SORTS.map(({value, title}) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-0"
            size={16}
            aria-hidden
          />
        </label>
      </div>
      <AppliedFilters params={params} commit={commit} />
      {filtered.length ? (
        <ProductGrid products={filtered.map(({product}) => product)} />
      ) : (
        <div className="py-section text-center">
          <h2 className="type-display-sm text-ink">
            {error
              ? 'Check your price range'
              : 'No products match these filters'}
          </h2>
          <p className="type-body mt-3 text-ink-muted">
            {error ?? 'Remove a filter or try a wider price range.'}
          </p>
          <button
            type="button"
            className="button-secondary mt-6"
            onClick={() => commit(reset(params))}
          >
            Clear all filters
          </button>
        </div>
      )}
    </>
  );
}
