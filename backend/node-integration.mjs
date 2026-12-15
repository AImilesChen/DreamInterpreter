import {databaseForProcess} from './db.mjs';
import {createService} from './service.mjs';
import {createBilling} from './billing.mjs';
import {makeHandler} from './http.mjs';
import {smtpSender} from './email.mjs';
import {stripeTestAdapter} from './stripe-test.mjs';

export function createNodeIntegration(origin) {
  const db = databaseForProcess();
  const options = {local:true,stripe:stripeTestAdapter(),sendLogin:smtpSender(process.env,origin)};
  const staffEmails=(process.env.DREAM_STAFF_TEST_EMAILS||'').split(',').map(email=>email.trim()).filter(Boolean);
  return makeHandler({origin,local:true,secure:origin.startsWith('https:'),
    service:createService(db,{...options,staffEmails}),billing:createBilling(db,options)});
}
