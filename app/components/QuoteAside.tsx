import {useEffect, useState} from 'react';
import {Link, useFetcher} from 'react-router';
import {CheckCircle2} from 'lucide-react';
import {Aside, useAside} from '~/components/Aside';
import {Button} from '~/components/ui/button';
import {Input} from '~/components/ui/input';
import {Textarea} from '~/components/ui/textarea';
import {Label} from '~/components/ui/label';
import {Checkbox} from '~/components/ui/checkbox';
import {SmsConsent} from '~/components/SmsConsent';
import type {HomeActionData} from '~/lib/home-forms';
import {HINT} from '~/lib/home-forms';
import {SendFailed} from '~/components/sections/QuoteCta';

/**
 * Global "Request a quote" slide-over. Opened via useAside().open('quote')
 * (see QuoteButton). Posts to the /api/quote resource route so it works from
 * any page. Mirrors the homepage quote form + the required SMS opt-in.
 *
 * Two modes. Opened bare, it is the project enquiry: tell us about the space.
 * Opened from a product page with a `quoteContext`, it becomes the install
 * request for that fixture — the item is stated at the top and travels with the
 * lead, the address of the job is asked for, and the free-text box and lighting
 * preferences stop being the point (installing a known fixture is not a design
 * brief). Sales should never receive one of these wondering what to quote.
 */
export function QuoteAside() {
  const {quoteContext, type} = useAside();
  const forProduct = Boolean(quoteContext);
  const pricing = quoteContext?.kind === 'pricing';
  const service = quoteContext?.kind === 'service';
  const install = forProduct && !pricing;
  const fetcher = useFetcher<HomeActionData>();
  const data = fetcher.data;
  const errors = data?.ok === false ? data.errors : undefined;
  const submitting = fetcher.state !== 'idle';
  // Both consent boxes must be ticked before the form can be submitted.
  const [consent, setConsent] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);
  const failed = !submitting && data?.ok === false && !data.errors;

  // A finished request must not greet the next one: once the drawer closes
  // after a success, start clean. Unsent drafts are left alone.
  const done = Boolean(data?.ok);
  useEffect(() => {
    if (type === 'quote' || !done) return;
    fetcher.reset();
    setConsent(false);
    setSmsConsent(false);
  }, [type, done, fetcher]);

  return (
    <Aside
      type="quote"
      heading={
        service
          ? 'Request a free estimate'
          : install
            ? 'Request an install quote'
            : quoteContext?.details
              ? 'Get a quote'
              : pricing
                ? 'Request pricing'
                : 'Request a free quote'
      }
    >
      {data?.ok ? (
        <div className="flex h-full flex-col items-center justify-center py-10 text-center">
          <CheckCircle2 className="size-12 text-primary" strokeWidth={1.75} />
          <h3 className="type-display-sm mt-5 text-ink">
            Thanks — request received
          </h3>
          <p className="type-body mt-3 max-w-sm text-ink-muted">
            Our team will contact you about your request.
          </p>
        </div>
      ) : (
        <fetcher.Form
          method="post"
          action="/api/quote"
          className="flex flex-col gap-5"
        >
          {quoteContext ? (
            <>
              <input
                type="hidden"
                name="productTitle"
                value={quoteContext.productTitle}
              />
              <input
                type="hidden"
                name="productVariant"
                value={quoteContext.variantTitle ?? ''}
              />
              <input
                type="hidden"
                name="productQuantity"
                value={String(quoteContext.quantity)}
              />
              <input
                type="hidden"
                name="productPath"
                value={quoteContext.path}
              />
              <input
                type="hidden"
                name="kind"
                value={quoteContext.kind ?? 'install'}
              />
              <input
                type="hidden"
                name="productDetails"
                value={quoteContext.details ?? ''}
              />
              <div className="rounded-sm border border-hairline bg-parchment p-4">
                <p className="type-fine font-semibold uppercase tracking-[0.14em] text-ink-subtle">
                  {pricing
                    ? 'Pricing for'
                    : service
                      ? 'Estimate for'
                      : 'Installing'}
                </p>
                <p className="type-body-strong mt-1.5 text-ink">
                  {quoteContext.productTitle}
                </p>
                {service ? null : (
                  <p className="type-caption mt-0.5 text-ink-muted">
                    {[quoteContext.variantTitle, `Qty ${quoteContext.quantity}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {quoteContext.details ? (
                  <p className="type-caption mt-2 whitespace-pre-line text-ink-muted">
                    {quoteContext.details}
                  </p>
                ) : null}
              </div>
              <p className="type-caption text-ink-muted">
                {quoteContext.details
                  ? "Your layout and parts list come with this request. We'll email you a quote."
                  : service
                    ? "Tell us about the job and where it is. We'll send a written estimate."
                    : pricing
                      ? "Tell us what you need. We'll email you a price for the whole order."
                      : 'Installation costs depend on the site. Tell us about the space so we can prepare an estimate.'}
              </p>
            </>
          ) : (
            <p className="type-caption text-ink-muted">
              Tell us about the space and the work you need.
            </p>
          )}
          <QField
            id="qd-name"
            name="name"
            label="Full name"
            placeholder={HINT.name}
            defaultValue={quoteContext?.contact?.name}
            error={errors?.name}
          />
          <QField
            id="qd-email"
            name="email"
            type="email"
            label="Email"
            placeholder={HINT.email}
            defaultValue={quoteContext?.contact?.email}
            error={errors?.email}
          />
          <QField
            id="qd-phone"
            name="phone"
            type="tel"
            label="Phone (optional)"
            placeholder={HINT.phone}
            defaultValue={quoteContext?.contact?.phone}
            error={errors?.phone}
          />
          {install ? (
            <QField
              id="qd-address"
              name="address"
              label="Job site address"
              placeholder="Street, city, ZIP"
              error={errors?.address}
            />
          ) : null}
          <div className="flex flex-col gap-2">
            <Label
              htmlFor="qd-message"
              className="type-caption-strong text-ink"
            >
              {forProduct ? (
                <>
                  {quoteContext?.details
                    ? 'Anything we should know'
                    : pricing
                      ? 'Other parts, sizes or layout'
                      : 'Anything we should know'}{' '}
                  <span className="type-caption font-normal text-ink-muted">
                    (optional)
                  </span>
                </>
              ) : (
                'Project details'
              )}
            </Label>
            <Textarea
              id="qd-message"
              name="message"
              rows={4}
              placeholder={
                forProduct
                  ? quoteContext?.details
                    ? 'Ceiling height, timeline, changes to the layout…'
                    : service
                      ? 'What’s the job? Appliance, panel size, symptoms, timeline…'
                      : pricing
                        ? 'e.g. 6 × 4 ft sections, 4 × L connectors, or the room size'
                        : 'Ceiling height, access, timeline…'
                  : 'Tell us about the space, scope, and timeline'
              }
              className="rounded-sm type-body"
              aria-invalid={Boolean(errors?.message)}
            />
            {errors?.message ? (
              <p className="type-caption text-destructive">{errors.message}</p>
            ) : null}
          </div>

          {/* Design wishes belong to a project enquiry. Someone asking us to
              install a fixture they already picked has made those choices. */}
          {forProduct ? null : <LightingPreferences />}

          <div className="flex min-h-11 items-center gap-3">
            <Checkbox
              id="qd-consent"
              name="consent"
              checked={consent}
              onCheckedChange={(v) => setConsent(v === true)}
            />
            <Label
              htmlFor="qd-consent"
              className="type-caption block min-h-11 py-3 font-normal text-ink-muted"
            >
              I agree to the{' '}
              <Link
                to="/privacy-policy"
                className="text-primary underline underline-offset-4"
              >
                Privacy Policy
              </Link>
              .
            </Label>
          </div>
          {errors?.consent ? (
            <p className="type-caption text-destructive">{errors.consent}</p>
          ) : null}

          <SmsConsent
            id="qd-sms"
            checked={smsConsent}
            onCheckedChange={setSmsConsent}
          />

          {failed && <SendFailed />}
          <Button
            type="submit"
            disabled={submitting || !consent || !smsConsent}
            className="mt-1 h-12 w-full type-body font-normal"
          >
            {submitting
              ? 'Sending…'
              : service
                ? 'Request estimate'
                : install
                  ? 'Request install quote'
                  : 'Request a quote'}
          </Button>
        </fetcher.Form>
      )}
    </Aside>
  );
}

/**
 * Optional lighting-plan preferences. These are design wishes (not purchasable
 * Shopify variants), so they live on the quote request rather than the product
 * buy box. All optional; captured with the quote payload.
 */
const DIRECTIONS = ['Down', 'Up & Down'];
const DIMMING = ['0–10V', 'Non-dim'];
const SHAPES = ['Straight line', 'L-shape', 'Rectangle', 'Grid', 'Custom'];

function LightingPreferences() {
  return (
    <details className="rounded-sm border border-hairline">
      <summary className="type-caption-strong cursor-pointer select-none px-4 py-3 text-ink">
        Lighting preferences{' '}
        <span className="type-caption font-normal text-ink-muted">
          (optional)
        </span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-hairline p-4">
        <div className="grid grid-cols-2 gap-4">
          <QSelect
            id="qd-direction"
            name="direction"
            label="Light direction"
            options={DIRECTIONS}
          />
          <QSelect
            id="qd-dimming"
            name="dimming"
            label="Dimming"
            options={DIMMING}
          />
        </div>
        <QSelect id="qd-shape" name="shape" label="Geometry" options={SHAPES} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="qd-run" className="type-caption-strong text-ink">
            Approx. run length (ft)
          </Label>
          <Input
            id="qd-run"
            name="runLength"
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="e.g. 24"
            className="h-11 rounded-sm type-body"
          />
        </div>
      </div>
    </details>
  );
}

function QSelect({
  id,
  name,
  label,
  options,
}: {
  id: string;
  name: string;
  label: string;
  options: string[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="type-caption-strong text-ink">
        {label}
      </Label>
      <select
        id={id}
        name={name}
        defaultValue=""
        className="h-11 rounded-sm border border-hairline bg-canvas px-3 type-body text-ink"
      >
        <option value="">No preference</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

function QField({
  id,
  name,
  label,
  type = 'text',
  placeholder,
  defaultValue,
  error,
}: {
  id: string;
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  defaultValue?: string;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="type-caption-strong text-ink">
        {label}
      </Label>
      <Input
        id={id}
        name={name}
        type={type}
        autoComplete={
          name === 'address'
            ? 'street-address'
            : name === 'phone'
              ? 'tel'
              : name
        }
        aria-describedby={error ? `${id}-error` : undefined}
        placeholder={placeholder}
        defaultValue={defaultValue}
        aria-invalid={Boolean(error)}
        className="h-11 rounded-sm type-body"
      />
      {error ? (
        <p
          role="alert"
          id={`${id}-error`}
          className="type-caption text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
