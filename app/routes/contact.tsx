import {useState} from 'react';
import {Form, Link, useActionData, useNavigation} from 'react-router';
import type {Route} from './+types/contact';
import {seo} from '~/lib/seo';
import {ChevronDown, CheckCircle2} from 'lucide-react';
import {SmsConsent} from '~/components/SmsConsent';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {
  validateQuote,
  describeQuoteLead,
  type QuoteErrors,
} from '~/lib/home-forms';
import {createZohoLead} from '~/lib/zoho';
import {HINT} from '~/lib/home-forms';
import {SendFailed} from '~/components/sections/QuoteCta';

export const meta: Route.MetaFunction = ({location}) => {
  return seo({
    title: `Contact | ${COMPANY_NAME}`,
    description:
      'Request a lighting plan, ask about an order or get directions to our Gardena showroom.',
    url: location.pathname,
  });
};

type ContactActionData = {ok: boolean; errors?: QuoteErrors};

export async function action({
  request,
  context,
}: Route.ActionArgs): Promise<ContactActionData> {
  const formData = await request.formData();
  const {ok, errors, values} = validateQuote(formData);
  if (!ok) return {ok, errors};
  const delivered = await createZohoLead(context.env, {
    name: values.name,
    email: values.email,
    phone: values.phone,
    source: 'Website — contact page',
    description: describeQuoteLead(values, {
      smsConsent: formData.get('smsConsent') === 'yes',
      projectType: String(formData.get('type') ?? '').trim() || undefined,
    }),
  });
  return {ok: delivered};
}

const PROJECT_TYPES = [
  'Residential',
  'Retail',
  'Hospitality',
  'Office / Commercial',
  'Other',
];

const FAQ = [
  {
    q: 'What should I include in my request?',
    a: 'Tell us where the project is, what you want to light and when you need it. If you have photos or a floor plan, include a link or email them to sales.',
  },
  {
    q: 'Can I get a lighting plan?',
    a: 'Yes. Send your room dimensions or a floor plan. We’ll recommend fixtures and show where to place them. The lighting plan is free.',
  },
  {
    q: 'Can your team install the fixtures?',
    a: 'Our C-10 licensed electricians install fixtures in Los Angeles County. Include your city and the work you need when you request a quote.',
  },
];

export default function Contact() {
  const [mapOpen, setMapOpen] = useState(false);
  return (
    <div className="container-page section-y">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-gutter">
        <div className="min-w-0 lg:col-span-5">
          <h1 className="type-display">Contact us</h1>
          <p className="type-body mt-4 max-w-[42ch] text-ink-muted">
            Talk to our Gardena team about fixtures, an installation or an
            existing order.
          </p>
          <dl className="mt-6 divide-y divide-hairline">
            {[
              ['Call', CONTACT.phoneDisplay, CONTACT.phoneHref],
              ['Sales', CONTACT.emailSales, `mailto:${CONTACT.emailSales}`],
              [
                'Order support',
                CONTACT.emailSupport,
                `mailto:${CONTACT.emailSupport}`,
              ],
            ].map(([label, text, href]) => (
              <div
                key={label}
                className="py-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3"
              >
                <dt className="type-caption text-ink-subtle">{label}</dt>
                <dd className="min-w-0">
                  <a
                    href={href}
                    className="link-line max-w-full wrap-anywhere text-left"
                  >
                    {text}
                  </a>
                </dd>
              </div>
            ))}
          </dl>

          <section id="map" className="mt-5">
            <h2 className="type-tagline">Gardena showroom</h2>
            <address className="type-body mt-3 text-ink-muted not-italic">
              {CONTACT.addressLine1}
              <br />
              {CONTACT.addressLine2}
            </address>
            <p className="type-caption mt-2 text-ink-muted">
              {CONTACT.hoursDisplay} PT
              <br />
              Weekends by appointment
            </p>
            <div className="mt-1 flex flex-wrap gap-x-6">
              <a
                href={CONTACT.mapHref}
                target="_blank"
                rel="noreferrer"
                className="link-line"
              >
                Get directions
              </a>
              <button
                type="button"
                className="link-line"
                aria-expanded={mapOpen}
                onClick={() => setMapOpen(!mapOpen)}
              >
                {mapOpen ? 'Hide map' : 'Show map'}
              </button>
            </div>
            {mapOpen && (
              <iframe
                title="Map to our Gardena showroom"
                // Official Google Maps "Embed a map" code for our Google
                // Business Profile place (feature id 0x80c2cb3eab554d11:…) —
                // pins the exact listing, keyless. Regenerate via Maps →
                // Share → Embed a map if the listing location changes.
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3220.935943529053!2d-118.27609222358689!3d33.902820022821885!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x80c2cb3eab554d11%3A0x237ddaa7659a2c7c!2sLos%20Angeles%20Lighting%20%26%20Electrical!5e0!3m2!1sen!2sus!4v1784401567292!5m2!1sen!2sus"
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
                className="aspect-video min-h-56 w-full rounded-lg border border-hairline"
                style={{border: 0}}
              />
            )}
          </section>
        </div>
        <div className="min-w-0 lg:col-span-7">
          <ContactForm />
        </div>
      </div>

      <section className="mt-section grid items-start gap-5 border-t border-hairline pt-section lg:grid-cols-12 lg:gap-gutter">
        <h2 className="type-display-sm lg:col-span-5">Common questions</h2>
        <div className="divide-y divide-hairline lg:col-span-7">
          {FAQ.map(({q, a}) => (
            <details key={q} className="group">
              <summary className="type-body-strong flex min-h-14 list-none items-center justify-between gap-4 py-4 hover:text-ink-muted [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown
                  size={18}
                  aria-hidden
                  className="shrink-0 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
                />
              </summary>
              <p className="type-body max-w-prose pb-5 text-ink-muted motion-safe:animate-enter">
                {a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

function ContactForm() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state !== 'idle';
  const errors = actionData?.errors;
  // Both consent boxes must be ticked before the form can be submitted.
  const [consent, setConsent] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);

  if (actionData?.ok) {
    return (
      <div
        role="status"
        className="flex min-h-80 flex-col items-center justify-center rounded-lg bg-parchment p-8 text-center motion-safe:animate-enter"
      >
        <CheckCircle2 className="size-12 text-ink" strokeWidth={1.75} />
        <h2 className="type-display-sm mt-5 text-ink">Request received</h2>
        <p className="type-body mt-3 max-w-sm text-ink-muted">
          Thank you. Our team will contact you about your project.
        </p>
      </div>
    );
  }

  return (
    <Form
      method="post"
      replace
      aria-busy={submitting}
      className="border-t border-hairline pt-8 sm:rounded-lg sm:border-none sm:bg-parchment sm:p-8 lg:p-10"
    >
      <h2 className="type-display-sm text-ink">Request a free quote</h2>
      <p className="type-caption mt-1.5 text-ink-muted">
        Fields marked * and both consent boxes are required.
      </p>
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          name="name"
          label="Full name *"
          placeholder={HINT.name}
          error={errors?.name}
        />
        <Field
          name="email"
          type="email"
          label="Email *"
          placeholder={HINT.email}
          error={errors?.email}
        />
        <Field
          name="phone"
          type="tel"
          label="Phone"
          placeholder={HINT.phone}
          error={errors?.phone}
        />
        <div className="flex flex-col gap-2">
          <label htmlFor="c-type" className="type-caption-strong text-ink">
            Project type
          </label>
          <div className="relative">
            <select
              id="c-type"
              name="type"
              defaultValue={PROJECT_TYPES[0]}
              className="field-input appearance-none pr-9"
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <label htmlFor="c-msg" className="type-caption-strong text-ink">
          Project details *
        </label>
        <textarea
          id="c-msg"
          name="message"
          rows={4}
          required
          aria-describedby={errors?.message ? 'c-msg-error' : undefined}
          placeholder="Tell us about the space, scope, and timeline"
          aria-invalid={Boolean(errors?.message)}
          className="w-full rounded-sm border border-input bg-canvas px-3.5 py-2.5 type-body text-ink placeholder:text-ink-subtle aria-invalid:border-destructive"
        />
        {errors?.message ? (
          <p
            role="alert"
            id="c-msg-error"
            className="type-caption text-destructive"
          >
            {errors.message}
          </p>
        ) : null}
      </div>
      <label className="mt-5 flex min-h-11 items-start gap-3 type-caption text-ink-muted">
        <input
          type="checkbox"
          name="consent"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-ink"
        />
        <span>
          I agree to be contacted about my inquiry and accept the{' '}
          <Link
            to="/privacy-policy"
            className="text-primary underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {errors?.consent ? (
        <p className="mt-2 type-caption text-destructive">{errors.consent}</p>
      ) : null}
      <SmsConsent
        id="c-sms"
        className="mt-2"
        checked={smsConsent}
        onCheckedChange={setSmsConsent}
      />
      {actionData?.ok === false && !errors && !submitting && (
        <SendFailed className="mt-4" />
      )}
      <button
        type="submit"
        disabled={submitting || !consent || !smsConsent}
        className="button-primary mt-6 w-full sm:w-auto"
      >
        {submitting ? 'Sending…' : 'Send request'}
      </button>
    </Form>
  );
}

function Field({
  name,
  label,
  type = 'text',
  placeholder,
  error,
}: {
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`c-${name}`} className="type-caption-strong text-ink">
        {label}
      </label>
      <input
        id={`c-${name}`}
        name={name}
        type={type}
        required={name !== 'phone'}
        autoComplete={name === 'phone' ? 'tel' : name}
        aria-describedby={error ? `c-${name}-error` : undefined}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        className="field-input aria-invalid:border-destructive"
      />
      {error ? (
        <p
          role="alert"
          id={`c-${name}-error`}
          className="type-caption text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
