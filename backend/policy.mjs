export const characterLimit = 2000;
export const monthlyImageAllowance = 30;
export const plans = Object.freeze({
  monthly: {amount: 499, months: 1, interval: 'month', unlimitedReadings: true},
  annual: {amount: 3999, months: 12, interval: 'year', unlimitedReadings: true},
});
export const agreementVersion = 'membership-unlimited-annual-trial-v3';
export const annualTrialDays = 7;
export const trialAgreement = 'membership-unlimited-annual-trial-v3-7d';
export const minute = 60_000;
export const day = 24 * 60 * minute;

export function addMonths(timestamp, increment) {
  const date = new Date(timestamp);
  const dayOfMonth = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + increment);
  const endOfMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(dayOfMonth, endOfMonth));
  return +date;
}

// A trial uses the first scheduled charge as its anchor. Keep that same key
// through the first paid month so the charge does not replenish image credits.
export function allowanceWindow(anchor, now) {
  if (now < anchor) return {start: anchor, end: addMonths(anchor, 1)};
  const start = new Date(anchor);
  const current = new Date(now);
  let index = Math.max(0, (current.getUTCFullYear() - start.getUTCFullYear()) * 12
    + current.getUTCMonth() - start.getUTCMonth());
  if (index > 0 && addMonths(anchor, index) > now) index--;
  return {start: addMonths(anchor, index), end: addMonths(anchor, index + 1)};
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function assert(condition, status, code, message) {
  if (!condition) throw new ApiError(status, code, message);
}
export function cleanText(value, max, label, optional = false) {
  assert(typeof value === 'string' && value.length <= max && (optional || value.trim()), 400, 'invalid_input', label);
  return value.trim();
}
export function emailAddress(value) {
  const email = cleanText(value, 254, 'Enter a valid email address.').toLowerCase();
  assert(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email), 400, 'invalid_email', 'Enter a valid email address.');
  return email;
}
export function key(value) {
  assert(typeof value === 'string' && /^[a-z0-9-]{16,80}$/i.test(value), 400, 'invalid_key', 'The request identifier is invalid.');
  return value;
}
export const selectsPlan = name => typeof name === 'string' && Object.hasOwn(plans, name);
