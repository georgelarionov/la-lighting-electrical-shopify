/**
 * Validation + result types for the marketing forms. Pure, Web-standard
 * (FormData) — safe on the workerd runtime.
 *
 * - Request a Quote posts to the homepage `_index` action.
 * - Newsletter (global footer) and the referral offer post to the
 *   `/api/subscribe` resource route, so they work from any page.
 */

/** Placeholder hints shared by every lead form. */
export const HINT = {
  name: 'Your name',
  email: 'you@company.com',
  phone: 'Best number to reach you',
  company: 'Company name',
};

export const QUOTE_SERVICES = ['Fixtures', 'Lighting plan', 'Installation'];

export type QuoteErrors = Partial<
  Record<
    | 'name'
    | 'email'
    | 'phone'
    | 'message'
    | 'address'
    | 'consent'
    | 'scope'
    | 'space'
    | 'plans'
    | 'runLength'
    | 'smsConsent',
    string
  >
>;

export type HomeActionData = {
  intent: 'quote';
  ok: boolean;
  errors?: QuoteErrors;
};

export type SubscribeIntent = 'newsletter' | 'referral';
export type SubscribeResult = {
  ok: boolean;
  intent: SubscribeIntent;
  error?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function str(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

function validPlanLink(value: string) {
  try {
    return /^https?:\/\//i.test(value) && Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function validateQuote(formData: FormData): {
  ok: boolean;
  errors?: QuoteErrors;
  values: {
    name: string;
    email: string;
    phone: string;
    message: string;
    company: string;
    scope: string[];
    space: string;
    plans: string;
    /** City or ZIP on home, full job-site address on install requests. */
    address: string;
    // Optional lighting-plan preferences (design wishes, not Shopify variants).
    direction: string;
    dimming: string;
    shape: string;
    runLength: string;
    /** Set when the request came from a product page. */
    product?: {
      title: string;
      variant: string;
      quantity: string;
      path: string;
      kind: 'install' | 'pricing' | 'service';
      /** e.g. a configured layout's parts list and estimate. */
      details: string;
    };
  };
} {
  const name = str(formData.get('name'));
  const email = str(formData.get('email'));
  const phone = str(formData.get('phone'));
  const message = str(formData.get('message'));
  const address = str(formData.get('address'));
  const consent = formData.get('consent');
  // Only the homepage wizard asks these questions. Contact and product
  // requests use this same validator with their own, shorter field sets.
  const projectQuote = formData.get('projectQuote') === 'yes';
  const services = projectQuote ? formData.getAll('scope') : [];
  const scope = QUOTE_SERVICES.filter((service) => services.includes(service));
  const company = projectQuote
    ? str(formData.get('company')).slice(0, 100)
    : '';
  const space = projectQuote ? str(formData.get('space')).slice(0, 80) : '';
  const plans = projectQuote ? str(formData.get('plans')).slice(0, 600) : '';
  const productTitle = str(formData.get('productTitle'));
  const product = productTitle
    ? {
        title: productTitle,
        variant: str(formData.get('productVariant')),
        quantity: str(formData.get('productQuantity')) || '1',
        path: str(formData.get('productPath')),
        // Client-built summary; capped so a crafted post can't flood the CRM.
        details: str(formData.get('productDetails')).slice(0, 2000),
        kind:
          formData.get('kind') === 'pricing'
            ? ('pricing' as const)
            : formData.get('kind') === 'service'
              ? ('service' as const)
              : ('install' as const),
      }
    : undefined;
  const direction = str(formData.get('direction'));
  const dimming = str(formData.get('dimming'));
  const shape = str(formData.get('shape'));
  const runLength = str(formData.get('runLength'));

  const errors: QuoteErrors = {};
  if (!name) errors.name = 'Please enter your name.';
  if (!email) errors.email = 'Please enter your email.';
  else if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid email.';
  // An install request already names the fixture, so free text is optional
  // there; a bare project enquiry tells us nothing without it. The job-site
  // address trades places with it — we cannot price an install without one.
  if (product && product.kind !== 'pricing') {
    if (!address) errors.address = 'Where is the job? Street, city and ZIP.';
  } else if (!product && !message) {
    errors.message = 'Tell us a little about the project.';
  }
  if (!consent)
    errors.consent = 'Please accept the Privacy Policy to continue.';
  if (projectQuote) {
    if (!scope.length) errors.scope = 'Select at least one service.';
    if (!space) errors.space = 'Choose a space type or select Other.';
    if (!address) errors.address = 'Enter the project city or ZIP code.';
    if (
      runLength &&
      (!/^(?:\d+\.?\d*|\.\d+)$/.test(runLength) || Number(runLength) < 0.1)
    ) {
      errors.runLength = 'Enter a length of at least 0.1 ft or leave it blank.';
    }
    if (plans && !validPlanLink(plans)) {
      errors.plans =
        'Enter a full link starting with https:// or leave it blank.';
    }
    if (formData.get('smsConsent') !== 'yes') {
      errors.smsConsent = 'Please confirm SMS consent to continue.';
    }
  }

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors: ok ? undefined : errors,
    values: {
      name,
      email,
      phone,
      message,
      company,
      scope,
      space,
      plans,
      address,
      direction,
      dimming,
      shape,
      runLength,
      product,
    },
  };
}

/**
 * Compose a Zoho Lead description from a validated quote submission — the
 * message plus any optional lighting preferences and consent flags.
 */
export function describeQuoteLead(
  values: ReturnType<typeof validateQuote>['values'],
  opts: {smsConsent: boolean; projectType?: string},
): string {
  const lines: string[] = [];
  // Lead with the fixture: an install request is worthless to sales if they
  // have to guess what is being installed.
  if (values.product) {
    const {title, variant, quantity, path, kind} = values.product;
    lines.push(
      kind === 'service'
        ? `Service request — ${title}`
        : `${kind === 'pricing' ? 'Pricing request' : 'Install request'} — ${title}${variant ? ` (${variant})` : ''} × ${quantity}`,
    );
    if (path) lines.push(`${kind === 'service' ? 'Page' : 'Product'}: ${path}`);
    if (values.product.details) lines.push(values.product.details);
  }
  if (values.scope.length) lines.push(`Services: ${values.scope.join(', ')}`);
  if (values.space) lines.push(`Space: ${values.space}`);
  if (values.address) lines.push(`Job site: ${values.address}`);
  if (values.message) lines.push(values.message);
  if (values.plans) lines.push(`Plans: ${values.plans}`);
  if (opts.projectType) lines.push(`Project type: ${opts.projectType}`);
  const prefs = [
    values.direction && `Direction: ${values.direction}`,
    values.dimming && `Dimming: ${values.dimming}`,
    values.shape && `Geometry: ${values.shape}`,
    values.runLength && `Run length: ${values.runLength} ft`,
  ].filter(Boolean);
  if (prefs.length) lines.push(`Lighting preferences — ${prefs.join(', ')}`);
  lines.push(`SMS consent: ${opts.smsConsent ? 'yes' : 'no'}`);
  return lines.join('\n');
}

/** Single-field email validation, shared by newsletter + referral. */
export function validateEmail(formData: FormData): {
  ok: boolean;
  email: string;
  error?: string;
} {
  const email = str(formData.get('email'));
  if (!email) return {ok: false, email, error: 'Please enter your email.'};
  if (!EMAIL_RE.test(email))
    return {ok: false, email, error: 'Please enter a valid email.'};
  return {ok: true, email};
}
