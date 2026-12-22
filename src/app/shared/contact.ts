/* Phone + email helpers used by the booking form and admin view. */

/** US numbers only: '860-555-0123' → '+18605550123'. Returns null if it isn't a valid US number. */
export function toE164(input: string): string | null {
  let d = input.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (d.length !== 10) return null;
  // Area code and exchange can't start with 0 or 1.
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null;
  return '+1' + d;
}

/** '+18605550123' → '(860) 555-0123'. Anything else is returned unchanged. */
export function formatPhone(p: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : p;
}

const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** A reason the email looks wrong, or null if it looks fine (or is empty). */
export function emailProblem(raw: string): string | null {
  const e = raw.trim();
  if (!e) return null;
  if (/\s/.test(e)) return 'Email addresses can’t contain spaces.';
  if ((e.match(/@/g) ?? []).length !== 1) return 'An email needs exactly one “@”.';
  const [local, domain] = e.split('@');
  if (!local) return 'Something is missing before the “@”.';
  if (!domain.includes('.')) return 'The part after “@” looks incomplete (e.g. gmail.com).';
  if (/\.\./.test(e) || local.startsWith('.') || local.endsWith('.') || domain.startsWith('.'))
    return 'The email has a misplaced dot.';
  if (!EMAIL_RE.test(e)) return 'Please check the email for typos.';
  return null;
}

const COMMON_DOMAINS = [
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com',
  'live.com', 'msn.com', 'me.com', 'mac.com', 'ymail.com', 'comcast.net', 'att.net',
  'sbcglobal.net', 'verizon.net', 'cox.net', 'charter.net', 'optonline.net',
  'protonmail.com', 'proton.me', 'googlemail.com',
];

const TLD_FIXES: Record<string, string> = {
  con: 'com', cmo: 'com', ocm: 'com', vom: 'com', xom: 'com', comm: 'com', coom: 'com',
  cpm: 'com', clm: 'com', om: 'com', cm: 'com',
  nte: 'net', ner: 'net', nett: 'net', ent: 'net',
  ogr: 'org', orh: 'org',
};

/** Typo-tolerant edit distance (adjacent swaps count as one edit). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Suggest a corrected address for common typos (gmial.com → gmail.com, .con → .com), or null. */
export function emailSuggestion(raw: string): string | null {
  const e = raw.trim().toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 1) return null;
  const local = e.slice(0, at);
  let domain = e.slice(at + 1).replace(/[.,]+$/, '');
  if (!domain) return null;

  // Missing dot: "gmailcom" → "gmail.com"
  const noDot = COMMON_DOMAINS.find((d) => d.replace('.', '') === domain);
  if (noDot) return `${local}@${noDot}`;

  // Fix the ending (.con → .com)
  const parts = domain.split('.');
  const tld = parts[parts.length - 1];
  if (parts.length > 1 && TLD_FIXES[tld]) {
    parts[parts.length - 1] = TLD_FIXES[tld];
    domain = parts.join('.');
  }

  if (COMMON_DOMAINS.includes(domain)) {
    const fixed = `${local}@${domain}`;
    return fixed === e ? null : fixed;
  }

  // Closest well-known provider within 2 edits (gmial.com, yaho.com, hotmal.com …)
  let best: string | null = null;
  let bestD = 3;
  for (const d of COMMON_DOMAINS) {
    const dist = distance(domain, d);
    if (dist < bestD) {
      best = d;
      bestD = dist;
    }
  }
  if (best && bestD <= (domain.length > 6 ? 2 : 1)) return `${local}@${best}`;

  const fixed = `${local}@${domain}`;
  return fixed === e ? null : fixed;
}
