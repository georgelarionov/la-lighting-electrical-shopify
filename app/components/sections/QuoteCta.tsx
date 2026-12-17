import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Link, useFetcher, useLocation} from 'react-router';
import {
  ChevronDown,
  CircleCheck,
  DraftingCompass,
  LampCeiling,
  Wrench,
} from 'lucide-react';
import russAvatar from '~/assets/russ-avatar.jpg?url';
import {SMS_CONSENT_TEXT} from '~/components/SmsConsent';
import {
  QUOTE_SERVICES,
  validateQuote,
  type HomeActionData,
  type QuoteErrors,
} from '~/lib/home-forms';
import {COMPANY_NAME_SHORT, CONTACT} from '~/lib/site';
import {HINT} from '~/lib/home-forms';

const STEPS = ['Project', 'Contact', 'Review'];
const SERVICE_ICONS = [LampCeiling, DraftingCompass, Wrench];
const QUESTIONS = [
  'What do you need?',
  'Who should we contact?',
  'Review your request',
];
const SPACES = [
  'Office',
  'Retail store',
  'Restaurant or café',
  'Hotel',
  'Warehouse',
  'Multifamily building',
  'Home',
  'Other',
];
const CONTROL =
  'type-body block w-full min-w-0 min-h-12 rounded-md border border-input bg-canvas px-3 py-2 placeholder:text-ink-subtle hover:border-ink-subtle focus:border-ink aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-tile';

export function QuoteCta() {
  const [request, setRequest] = useState(0);
  return (
    <section
      id="quote"
      aria-labelledby="quote-title"
      className="bg-canvas text-ink"
    >
      <div className="container-page grid items-start gap-6 py-9 lg:grid-cols-[2fr_3fr] lg:gap-x-8 xl:grid-cols-2 xl:gap-x-16 xl:py-12">
        <div className="min-w-0">
          <h2 id="quote-title" className="type-display">
            Get a project quote
          </h2>
          <p className="type-body mt-3 max-w-md text-ink-muted sm:mt-4 sm:text-lead">
            Tell us about your space and request a free lighting plan with your
            quote.
          </p>
          <div className="mt-8 hidden items-center gap-4 lg:flex">
            <img
              src={russAvatar}
              alt=""
              loading="lazy"
              width={64}
              height={64}
              className="size-16 rounded-lg outline -outline-offset-1 outline-black/10"
            />
            <div>
              <p className="type-body-strong">Russ Oshkin</p>
              <p className="type-caption mt-1 text-ink-subtle">
                Owner, {COMPANY_NAME_SHORT}
              </p>
            </div>
          </div>
          <div className="mt-2 hidden flex-wrap gap-x-6 lg:flex">
            <a href={CONTACT.phoneHref} className="link-line">
              {CONTACT.phoneDisplay}
            </a>
            <a
              href={`mailto:${CONTACT.emailSales}`}
              className="link-line min-w-0 wrap-anywhere"
            >
              {CONTACT.emailSales}
            </a>
          </div>
        </div>
        <QuoteForm
          key={request}
          restarted={request > 0}
          restart={() => setRequest(request + 1)}
        />
      </div>
    </section>
  );
}

function QuoteForm({
  restarted,
  restart,
}: {
  restarted: boolean;
  restart: () => void;
}) {
  const fetcher = useFetcher<HomeActionData>();
  const location = useLocation();
  const service = new URLSearchParams(location.search).get('service');
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef<'heading' | 'error' | null>(
    restarted ? 'heading' : null,
  );
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<QuoteErrors>({});
  const [scopes, setScopes] = useState<string[]>([]);
  const [review, setReview] = useState<string[]>([]);
  const [copy, setCopy] = useState<'ready' | 'copied' | 'manual'>('ready');
  const submitting = fetcher.state !== 'idle';
  const sent = fetcher.data?.ok;
  const failed = !submitting && sent === false && !fetcher.data?.errors;
  const showSpecs = scopes.includes('Fixtures');

  // A service CTA can add to an in-progress project without losing any fields.
  useEffect(() => {
    if (service && QUOTE_SERVICES.includes(service)) {
      setScopes((selected) =>
        selected.includes(service) ? selected : [...selected, service],
      );
      setStep(0);
      setErrors({});
    }
  }, [location.key, service]);

  useEffect(() => {
    if (fetcher.data?.errors) showErrors(fetcher.data.errors);
  }, [fetcher.data]);

  // Focus only after the requested step is visible. Typing in a field should
  // clear its error without moving focus to another field.
  useEffect(() => {
    if (!sent && !focusNext.current) return;
    const field =
      focusNext.current === 'error'
        ? heading.current
            ?.closest('form')
            ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        : null;
    focusNext.current = null;
    const specs = field?.closest('details');
    if (specs) specs.open = true;
    const target = field ?? heading.current;
    target?.focus({preventScroll: true});
    if (field) field.scrollIntoView({block: 'center'});
    else target?.parentElement?.scrollIntoView({block: 'nearest'});
  }, [errors, sent, step]);

  function goTo(next: number) {
    focusNext.current = 'heading';
    setStep(next);
    setErrors({});
    setCopy('ready');
  }

  function showErrors(invalid: QuoteErrors) {
    focusNext.current = 'error';
    setStep(hasProjectError(invalid) ? 0 : 1);
    setErrors(invalid);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const {
      ok,
      errors: invalid = {},
      values,
    } = validateQuote(new FormData(form));
    // Only the reviewed request reaches the homepage action.
    if (step === 2 && ok && !submitting) return;
    event.preventDefault();
    if (submitting) return;
    if (hasProjectError(invalid) || (step > 0 && !ok)) {
      showErrors(invalid);
      return;
    }
    if (step === 0) {
      goTo(1);
      return;
    }
    const {
      scope,
      space,
      address,
      direction,
      dimming,
      shape,
      runLength,
      message,
      plans,
      name,
      company,
      email,
      phone,
    } = values;
    const specs = [
      direction,
      dimming === 'None' ? 'No dimming' : dimming,
      shape,
      runLength && `${runLength} ft`,
    ].filter(Boolean);
    setReview([
      [
        scope.join(', '),
        `${space} in ${address}`,
        specs.join(', '),
        message,
        plans,
      ]
        .filter(Boolean)
        .join('\n'),
      [name, company, email, phone].filter(Boolean).join('\n'),
    ]);
    goTo(2);
  }

  async function copyRequest() {
    const text = review.join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopy('copied');
    } catch {
      setCopy('manual');
    }
  }

  if (sent) {
    return (
      <div role="status" className="min-w-0 motion-safe:animate-enter">
        <CircleCheck size={36} strokeWidth={1.5} className="mb-4" aria-hidden />
        <h3
          ref={heading}
          tabIndex={-1}
          className="type-display-sm focus:outline-none"
        >
          Quote request received
        </h3>
        <p className="type-body mt-4 text-ink-muted">
          Thanks for sharing your plans. Our team will follow up about your
          project.
        </p>
        <button
          type="button"
          className="button-secondary mt-6"
          onClick={restart}
        >
          Start another request
        </button>
      </div>
    );
  }

  return (
    <fetcher.Form
      method="post"
      action="/?index"
      aria-labelledby="quote-title"
      aria-busy={submitting}
      className="min-w-0"
      noValidate
      preventScrollReset
      onSubmit={submit}
      onChange={(event) => {
        const {name} = event.target as HTMLInputElement;
        if (name in errors) setErrors({...errors, [name]: undefined});
      }}
    >
      <input type="hidden" name="intent" value="quote" />
      <input type="hidden" name="projectQuote" value="yes" />
      <ol
        aria-label="Quote progress"
        className="type-caption mb-4 grid grid-cols-3 gap-2 tabular-nums sm:mb-6"
      >
        {STEPS.map((title, index) => (
          <li
            key={title}
            aria-current={index === step ? 'step' : undefined}
            className={`relative pt-3 aria-[current=step]:font-medium ${index > step ? 'text-ink-subtle' : ''}`}
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-0.5 bg-hairline"
            >
              <span
                className={`block size-full origin-left bg-ink motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out ${index > step ? 'scale-x-0' : 'scale-x-100'}`}
              />
            </span>
            {index + 1}. {title}
          </li>
        ))}
      </ol>
      <h3
        key={step}
        ref={heading}
        tabIndex={-1}
        className="type-display-sm scroll-mt-12 focus:outline-none motion-safe:animate-enter"
      >
        {QUESTIONS[step]}
      </h3>

      {/* Retain both groups in the form for editing and the final POST. */}
      <fieldset
        hidden={step !== 0}
        className="min-w-0 motion-safe:animate-enter"
      >
        <legend className="type-caption pt-2 text-ink-muted">
          Select all that apply.
        </legend>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
          {QUOTE_SERVICES.map((scope, index) => {
            const Icon = SERVICE_ICONS[index];
            return (
              <label
                key={scope}
                className="press type-caption-strong relative flex min-w-0 cursor-pointer flex-col gap-3 rounded-lg border border-input p-2.5 hover:border-ink has-checked:border-ink has-checked:bg-tile has-checked:ring-1 has-checked:ring-inset has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-aria-invalid:border-destructive max-[360px]:px-1.5 sm:p-4"
              >
                <Icon className="size-6" strokeWidth={1.5} aria-hidden />
                <input
                  type="checkbox"
                  name="scope"
                  value={scope}
                  checked={scopes.includes(scope)}
                  onChange={(event) =>
                    setScopes(
                      event.target.checked
                        ? [...scopes, scope]
                        : scopes.filter((s) => s !== scope),
                    )
                  }
                  className="absolute top-2.5 right-2.5 size-4 accent-ink focus-visible:outline-none sm:top-4 sm:right-4"
                  {...errorProps('scope', errors.scope)}
                />
                {scope}
              </label>
            );
          })}
        </div>
        <ErrorText name="scope" error={errors.scope} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
          <Field
            name="space"
            label="Space type"
            options={SPACES}
            placeholder="Select type"
            error={errors.space}
            required
          />
          <Field
            name="address"
            label="Project location"
            placeholder="City or ZIP code"
            autoComplete="off"
            maxLength={80}
            error={errors.address}
            required
          />
          <Field
            name="message"
            label="Project details"
            placeholder="24 pendants for a 3,000 sq ft office"
            maxLength={1200}
            error={errors.message}
            required
            wide
          />
        </div>
        <details hidden={!showSpecs} className="mt-2">
          <summary className="type-caption min-h-11 cursor-pointer py-3 underline-offset-4 hover:underline">
            Linear lighting specs (optional)
          </summary>
          <fieldset
            disabled={!showSpecs}
            className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <legend className="sr-only">Linear lighting specs</legend>
            <Field
              name="direction"
              label="Direction"
              options={['Down', 'Up/down']}
            />
            <Field name="dimming" label="Dimming" options={['0–10V', 'None']} />
            <Field
              name="shape"
              label="Layout"
              options={['Straight', 'L-shape', 'Rectangle', 'Grid', 'Custom']}
            />
            <Field
              name="runLength"
              label="Length (ft)"
              placeholder="e.g. 24"
              inputMode="decimal"
              maxLength={12}
              error={errors.runLength}
            />
          </fieldset>
        </details>
      </fieldset>

      <fieldset
        hidden={step !== 1}
        className="min-w-0 motion-safe:animate-enter"
      >
        <legend className="sr-only">Contact details</legend>
        <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field
            name="name"
            label="Full name"
            placeholder={HINT.name}
            autoComplete="name"
            maxLength={80}
            error={errors.name}
            required
          />
          <Field
            name="email"
            label="Email"
            type="email"
            placeholder={HINT.email}
            autoComplete="email"
            maxLength={120}
            error={errors.email}
            required
          />
          <Field
            name="company"
            label="Company (optional)"
            placeholder={HINT.company}
            autoComplete="organization"
            maxLength={100}
          />
          <Field
            name="phone"
            label="Phone (optional)"
            type="tel"
            placeholder={HINT.phone}
            autoComplete="tel"
            maxLength={35}
            error={errors.phone}
          />
          <Field
            name="plans"
            label="Link to plans or specs (optional)"
            type="url"
            placeholder="https://"
            maxLength={600}
            error={errors.plans}
            wide
          />
        </div>
        <label className="type-caption mt-3 flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="consent"
            required
            className="size-5 accent-ink"
            {...errorProps('consent', errors.consent)}
          />
          <span>
            I agree to the{' '}
            <Link
              to="/privacy-policy"
              target="_blank"
              rel="noopener"
              className="link-line"
            >
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        <ErrorText name="consent" error={errors.consent} />
        <label className="type-fine mt-2 flex min-h-11 cursor-pointer items-start gap-3 text-ink-muted">
          <input
            type="checkbox"
            name="smsConsent"
            value="yes"
            required
            className="size-5 shrink-0 accent-ink"
            {...errorProps('smsConsent', errors.smsConsent)}
          />
          {SMS_CONSENT_TEXT}
        </label>
        <ErrorText name="smsConsent" error={errors.smsConsent} />
      </fieldset>

      {step === 2 && (
        <div className="mt-2 divide-y divide-hairline motion-safe:animate-enter">
          {review.map((text, index) => (
            <div className="py-2" key={STEPS[index]}>
              <div className="flex items-center justify-between gap-4">
                <h4 className="type-body-strong">{STEPS[index]}</h4>
                <button
                  type="button"
                  disabled={submitting}
                  className="link-line min-w-11 justify-end disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => goTo(index)}
                  aria-label={`Edit ${STEPS[index].toLowerCase()}`}
                >
                  Edit
                </button>
              </div>
              <p className="type-body wrap-anywhere whitespace-pre-line text-ink-muted">
                {text}
              </p>
            </div>
          ))}
          {failed && <SendFailed className="pt-4" />}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button
          type="submit"
          disabled={submitting}
          aria-live="polite"
          className="button-primary min-w-40 max-sm:w-full"
        >
          {submitting
            ? 'Sending…'
            : [
                'Continue',
                'Review request',
                failed ? 'Try again' : 'Request a quote',
              ][step]}
        </button>
        {step === 1 && (
          <button type="button" className="link-line" onClick={() => goTo(0)}>
            Back to project
          </button>
        )}
        {step === 2 && (
          <button
            type="button"
            className="link-line"
            aria-live="polite"
            onClick={() => void copyRequest()}
          >
            {copy === 'copied' ? 'Copied' : 'Copy request'}
          </button>
        )}
      </div>
      {step === 2 && copy === 'manual' && (
        <label className="type-caption mt-4 block">
          Select and copy your request below.
          <textarea
            readOnly
            rows={5}
            className={CONTROL}
            onFocus={(event) => event.target.select()}
            value={review.join('\n\n')}
          />
        </label>
      )}
    </fetcher.Form>
  );
}

function hasProjectError(errors: QuoteErrors) {
  return (
    errors.scope ||
    errors.space ||
    errors.address ||
    errors.message ||
    errors.runLength
  );
}

function errorProps(name: string, error?: string) {
  return {
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `quote-error-${name}` : undefined,
  };
}

function ErrorText({name, error}: {name: string; error?: string}) {
  return error ? (
    <p
      className="type-caption mt-2 text-destructive"
      id={`quote-error-${name}`}
      role="alert"
    >
      {error}
    </p>
  ) : null;
}

function Field({
  name,
  label,
  options,
  wide,
  error,
  type,
  ...props
}: {
  name: string;
  label: string;
  options?: string[];
  wide?: boolean;
  error?: string;
  type?: string;
  placeholder?: string;
  maxLength?: number;
  autoComplete?: string;
  inputMode?: 'decimal';
  required?: boolean;
}) {
  const control = {
    id: `quote-${name}`,
    name,
    className: CONTROL,
    ...errorProps(name, error),
  };
  return (
    <div className={wide ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
      <label htmlFor={control.id} className="type-caption-strong mb-2 block">
        {label}
      </label>
      {options ? (
        <div className="relative">
          <select
            {...control}
            className={`${CONTROL} appearance-none pr-8`}
            required={props.required}
          >
            <option value="">{props.placeholder ?? 'Any'}</option>
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
          />
        </div>
      ) : name === 'message' ? (
        <textarea rows={2} {...control} {...props} />
      ) : (
        <input type={type} {...control} {...props} />
      )}
      <ErrorText name={name} error={error} />
    </div>
  );
}

/** The lead didn't reach the CRM: the form keeps its answers, offer a retry and a direct line. */
export function SendFailed({className}: {className?: string}) {
  return (
    <div className={`type-caption ${className ?? ''}`} role="alert">
      <p className="text-destructive">
        We couldn’t send your request. Try again or copy your details and email
        us.
      </p>
      <a
        className="link-line max-w-full wrap-anywhere"
        href={`mailto:${CONTACT.emailSales}`}
      >
        {CONTACT.emailSales}
      </a>
    </div>
  );
}
