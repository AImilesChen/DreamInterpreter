import {staffWorkspace} from './editorial.mjs';
import {createHash, randomBytes, randomUUID} from 'node:crypto';
import {addMonths, agreementVersion, allowanceWindow, assert, characterLimit, cleanText, day,
  emailAddress, key, minute, monthlyAllowance, plans, selectsPlan} from './policy.mjs';
import {sampleInterpretation} from './fixtures.mjs';

const digest = token => createHash('sha256').update(token).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const isLocalAddress = email => /@example\.(?:com|org|net|test)$/.test(email);

export function createService(db, options = {}) {
  const now = options.now || Date.now;
  const local = options.local === true;
  const model = options.model || (local ? sampleInterpretation : null);
  const staffEmails = new Set(options.staffEmails || []);
  const staffLocal = email => local && email === 'staff@example.test';

  function identify(visitorId, sessionToken) {
    const existing = /^[a-f0-9-]{36}$/.test(visitorId || '')
      && db.get('SELECT id FROM visitors WHERE id=?', visitorId);
    const visitor = existing?.id || randomUUID();
    if (!existing) db.run('INSERT INTO visitors VALUES (?,?)', visitor, now());
    const account = sessionToken && db.get(
      'SELECT a.id,a.email FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.digest=? AND s.visitor_id=? AND s.expires_at>?',
      digest(sessionToken), visitor, now());
    return {visitor, account: account ? {...account, staff: staffEmails.has(account.email) || staffLocal(account.email)} : null};
  }

  function accountId(identity) {
    assert(identity.account, 401, 'sign_in_required', 'Sign in to continue.');
    return identity.account.id;
  }

  async function requestLogin(identity, suppliedEmail) {
    const email = emailAddress(suppliedEmail);
    const localMail = local && !options.sendLogin;
    if (localMail) assert(isLocalAddress(email), 400, 'sample_email_required', 'Use an example.com or example.test address.');
    else assert(options.sendLogin, 503, 'email_unavailable', 'Sign-in email is currently unavailable.');
    const token = secret();
    const time = now();
    db.transaction(() => {
      const limit = db.get(`SELECT count(*) AS n FROM login_links
        WHERE created_at>? AND (email=? OR visitor_id=?)`, time - 15 * minute, email, identity.visitor);
      assert(limit.n < 5, 429, 'rate_limited', 'Too many sign-in requests. Try again later.');
      db.run('DELETE FROM login_links WHERE expires_at<?', time - day);
      db.run('INSERT INTO login_links VALUES (?,?,?,?,?,NULL)', digest(token), email, identity.visitor, time, time + 15 * minute);
    });
    if (!localMail) await options.sendLogin(email, token);
    return localMail ? {accepted: true, localToken: token} : {accepted: true};
  }

  function finishLogin(identity, token) {
    assert(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token), 400, 'invalid_login', 'This sign-in link is unavailable.');
    const time = now();
    return db.transaction(() => {
      const request = db.get('SELECT * FROM login_links WHERE digest=? AND visitor_id=? AND used_at IS NULL AND expires_at>?',
        digest(token), identity.visitor, time);
      assert(request, 400, 'invalid_login', 'This sign-in link expired or was already used.');
      db.run('UPDATE login_links SET used_at=? WHERE digest=?', time, request.digest);
      db.run('INSERT OR IGNORE INTO accounts VALUES (?,?,?)', randomUUID(), request.email, time);
      const account = db.get('SELECT id FROM accounts WHERE email=?', request.email).id;
      const session = secret();
      db.run('DELETE FROM sessions WHERE expires_at<=? OR visitor_id=?', time, identity.visitor);
      db.run('INSERT INTO sessions VALUES (?,?,?,?)', digest(session), account, identity.visitor, time + day * 7);
      db.run('UPDATE interpretations SET account_id=? WHERE visitor_id=? AND account_id IS NULL', account, identity.visitor);
      return session;
    });
  }

  function activePlan(id) {
    return id && db.get('SELECT * FROM subscriptions WHERE account_id=?', id);
  }

  function reclaim(time) {
    db.run(`UPDATE interpretations SET status='failed',dream='',output=NULL,expires_at=?
      WHERE status='processing' AND created_at<=?`, time, time - 2 * minute);
    db.run(`UPDATE interpretations SET dream='',output=NULL
      WHERE expires_at<=? AND (dream<>'' OR output IS NOT NULL)`, time);
  }

  function allowance(identity, time = now()) {
    const plan = activePlan(identity.account?.id);
    if (plan?.status === 'active' && plan.period_end > time) {
      const window = allowanceWindow(plan.anchor_at, time);
      const quotaKey = 'member:' + identity.account.id + ':' + window.start;
      const used = db.get("SELECT count(*) AS n FROM interpretations WHERE quota_key=? AND status IN ('processing','ready')", quotaKey).n;
      return {remaining: Math.max(0, monthlyAllowance - used), limit: monthlyAllowance, resetsAt: window.end, quotaKey};
    }
    const id = identity.account?.id || null;
    const used = db.get(`SELECT count(*) AS n FROM interpretations WHERE quota_key LIKE 'free:%'
      AND status IN ('processing','ready') AND (account_id=? OR visitor_id=?)`, id, identity.visitor).n;
    return {remaining: Math.max(0, 1 - used), limit: 1, resetsAt: null, quotaKey: 'free:' + (id || identity.visitor)};
  }

  function membership(identity) {
    const plan = activePlan(identity.account?.id);
    if (!plan) return null;
    return {plan: plan.plan, status: plan.period_end <= now() ? 'ended' : plan.status,
      renews: !!plan.renews, periodEnd: plan.period_end, provider: plan.provider};
  }

  function status(identity) {
    reclaim(now());
    const {quotaKey, ...visibleAllowance} = allowance(identity);
    return {mode: local ? 'local' : 'connected', account: identity.account, allowance: visibleAllowance,
      membership: membership(identity), characterLimit, currency: 'USD', plans, agreementVersion,
      services: {ai: Boolean(model), email: local || Boolean(options.sendLogin), stripe: Boolean(options.stripe)}};
  }

  function findInterpretation(identity, id) {
    const job = db.get(`SELECT * FROM interpretations WHERE id=?
      AND (account_id=? OR (account_id IS NULL AND visitor_id=?))`,
    id, identity.account?.id || null, identity.visitor);
    assert(job && (job.expires_at === null || job.expires_at > now()), 404, 'result_unavailable', 'This interpretation is unavailable.');
    return job;
  }

  function describe(job) {
    return {id: job.id, status: job.status, result: job.output ? JSON.parse(job.output) : null,
      savedId: job.saved_entry_id, model: job.model, canRetry: job.status === 'failed'};
  }

  async function interpret(identity, payload) {
    const input = cleanText(payload.dream, characterLimit, 'Enter a dream within the character limit.');
    const requestKey = key(payload.requestKey);
    const entryId = payload.entryId ? key(payload.entryId) : null;
    assert(model, 503, 'ai_unavailable', 'Dream interpretation is currently unavailable.');
    const time = now();
    const reservation = db.transaction(() => {
      reclaim(time);
      const previous = db.get('SELECT id FROM interpretations WHERE visitor_id=? AND client_key=?', identity.visitor, requestKey);
      if (previous) {
        const job = findInterpretation(identity, previous.id);
        assert(job.dream === input && job.source_entry_id === entryId, 409, 'idempotency_conflict', 'This request identifier has already been used.');
        return {job};
      }
      if (entryId) getEntry(identity, entryId);
      const rate = db.get('SELECT count(*) AS n FROM interpretations WHERE visitor_id=? AND created_at>?', identity.visitor, time - minute);
      assert(rate.n < 6, 429, 'rate_limited', 'Too many interpretation requests. Try again later.');
      const quota = allowance(identity, time);
      assert(quota.remaining > 0, 409, quota.limit === 1 ? 'free_used' : 'allowance_exhausted', 'No interpretations are available.');
      const id = randomUUID();
      db.run(`INSERT INTO interpretations(id,client_key,visitor_id,account_id,source_entry_id,quota_key,status,dream,created_at,expires_at)
        VALUES(?,?,?,?,?,?,'processing',?,?,?)`,
      id, requestKey, identity.visitor, identity.account?.id || null, entryId, quota.quotaKey, input, time, time + day);
      return {id};
    });
    if (reservation.job) return describe(reservation.job);
    try {
      const output = await model(input);
      const completion = db.transaction(() => {
        reclaim(now());
        const changed = db.run(`UPDATE interpretations SET status='ready',output=?,model=?,usage=? WHERE id=? AND status='processing'`,
          JSON.stringify(output.result), output.model, output.usage ? JSON.stringify(output.usage) : null, reservation.id);
        if (changed.changes && entryId) {
          const entry = db.get('SELECT id FROM journal WHERE id=? AND account_id=?', entryId, identity.account?.id);
          if (entry) db.run('UPDATE interpretations SET saved_entry_id=?,expires_at=NULL WHERE id=?', entryId, reservation.id);
        }
        const completed = db.get('SELECT * FROM interpretations WHERE id=?', reservation.id);
        assert(completed?.status === 'ready', 409, 'result_expired', 'This request expired. Try again.');
        return describe(completed);
      });
      return completion;
    } catch (error) {
      const lost = db.run("UPDATE interpretations SET status='failed' WHERE id=? AND status='processing'", reservation.id);
      if (lost.changes) return describe(findInterpretation(identity, reservation.id));
      throw error;
    }
  }

  function entryView(row) {
    const latest = db.get("SELECT id FROM interpretations WHERE saved_entry_id=? AND status='ready' ORDER BY created_at DESC LIMIT 1", row.id);
    return {id: row.id, title: row.title, date: row.dream_date, description: row.description, updatedAt: row.updated_at,
      latestInterpretationId: latest?.id || null,
      interpretations: db.get("SELECT count(*) AS n FROM interpretations WHERE saved_entry_id=? AND status='ready'", row.id).n};
  }
  function getEntry(identity, id) {
    const row = db.get('SELECT * FROM journal WHERE id=? AND account_id=?', id, accountId(identity));
    assert(row, 404, 'entry_unavailable', 'This dream is unavailable.');
    return entryView(row);
  }
  function entries(identity) {
    return db.all('SELECT * FROM journal WHERE account_id=? ORDER BY updated_at DESC', accountId(identity)).map(entryView);
  }
  function writeEntry(identity, id, input) {
    const account = accountId(identity);
    const title = cleanText(input.title ?? '', 120, 'Use a shorter title.', true);
    const description = cleanText(input.description, characterLimit, 'Enter a dream within the character limit.');
    const date = cleanText(input.date ?? '', 10, 'Use a valid date.', true);
    if (date) assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
      && new Date(date).toISOString().slice(0, 10) === date, 400, 'invalid_date', 'Use a valid date.');
    if (id) {
      getEntry(identity, id);
      db.run('UPDATE journal SET title=?,dream_date=?,description=?,updated_at=? WHERE id=? AND account_id=?',
        title, date, description, now(), id, account);
    } else {
      id = randomUUID();
      db.run('INSERT INTO journal VALUES (?,?,?,?,?,?)', id, account, title, date, description, now());
    }
    return getEntry(identity, id);
  }
  function deleteEntry(identity, id) {
    const account = accountId(identity);
    db.transaction(() => {
      getEntry(identity, id);
      db.run("UPDATE interpretations SET saved_entry_id=NULL,dream='',output=NULL,expires_at=? WHERE saved_entry_id=?", now(), id);
      db.run('DELETE FROM journal WHERE id=? AND account_id=?', id, account);
    });
  }
  function saveResult(identity, id) {
    const account = accountId(identity);
    return db.transaction(() => {
      const job = findInterpretation(identity, id);
      assert(job.status === 'ready' && job.output, 409, 'result_pending', 'The interpretation is still processing.');
      if (job.saved_entry_id) return getEntry(identity, job.saved_entry_id);
      const entry = writeEntry(identity, null, {description: job.dream});
      db.run('UPDATE interpretations SET account_id=?,saved_entry_id=?,expires_at=NULL WHERE id=?', account, entry.id, job.id);
      return entry;
    });
  }
  function clearSession(token) {
    if (token) db.run('DELETE FROM sessions WHERE digest=?', digest(token));
  }

  function support(identity, payload) {
    const type = payload.type;
    const choices = ['Account or billing', 'Privacy request', 'Something else', 'refund'];
    assert(choices.includes(type), 400, 'invalid_input', 'Choose a request type.');
    const email = identity.account?.email || emailAddress(payload.email);
    if (local) assert(isLocalAddress(email), 400, 'sample_email_required', 'Use an example.com or example.test address.');
    const message = cleanText(payload.message, 2000, 'Enter your message.');
    const time = now();
    return db.transaction(() => {
      const limit = db.get('SELECT count(*) AS n FROM support_requests WHERE visitor_id=? AND created_at>?', identity.visitor, time - 15 * minute);
      assert(limit.n < 5, 429, 'rate_limited', 'Try again later.');
      if (type === 'refund') {
        const account = accountId(identity);
        assert(db.get("SELECT id FROM orders WHERE id=? AND account_id=? AND status='paid'", message, account),
          404, 'order_unavailable', 'This order is unavailable.');
        const prior = db.get("SELECT id FROM support_requests WHERE account_id=? AND type='refund' AND message=?", account, message);
        if (prior) return {id: prior.id};
      }
      const id = randomUUID();
      db.run('INSERT INTO support_requests VALUES (?,?,?,?,?,?,?)', id, identity.account?.id || null, identity.visitor, type, email, message, time);
      return {id};
    });
  }

  function staffReview(identity, payload) {
    const account = accountId(identity);
    assert(identity.account.staff, 403, 'staff_required', 'This workspace requires staff access.');
    const scope = cleanText(payload.scope, 80, 'Invalid review scope.');
    const action = cleanText(payload.action, 80, 'Invalid review action.');
    assert(['moderation','lexicon','seo','members'].includes(scope) && ['review','confirm','draft'].includes(action),
      400, 'invalid_review', 'This action is unavailable.');
    db.run('INSERT INTO staff_actions VALUES (?,?,?,?,?)', randomUUID(), account, scope, action, now());
    return {recorded: true};
  }

  return {workspace:staffWorkspace({all:db.all,execute:db.run,now}),identify, requestLogin, finishLogin, accountId, status, interpret, saveResult,
    getResult(identity, id) { reclaim(now()); return describe(findInterpretation(identity, id)); },
    getRequestResult(identity, requestKey) {
      reclaim(now());
      const job = db.get('SELECT id FROM interpretations WHERE client_key=? AND visitor_id=?', key(requestKey), identity.visitor);
      assert(job, 404, 'result_unavailable', 'This interpretation is unavailable.');
      return describe(findInterpretation(identity, job.id));
    },
    entries, getEntry, writeEntry, deleteEntry, clearSession, support, staffReview, membership};
}
