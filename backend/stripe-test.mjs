import {stripeAdapter} from './stripe.mjs';

export function stripeTestAdapter(env=process.env,{worker=false}={}) {
  return stripeAdapter(env,{worker,live:false});
}
