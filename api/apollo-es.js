import { apolloHost, approvedDestination } from '../lib/apollo.js';
import { configuredSpanishApolloStore, SPANISH_DEFAULT } from '../lib/apollo-es.js';

export default async function handler(req,res,env=process.env,store) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  if (!apolloHost(req.headers?.host,env)) { res.statusCode=404; return res.end(); }
  if (!['GET','HEAD'].includes(req.method)) {
    res.statusCode=405; res.setHeader('Allow','GET, HEAD'); return res.end();
  }
  let state;
  try { state = await (store ?? configuredSpanishApolloStore(env))?.read(); }
  catch { console.warn('[apollo-es] using original Spanish video: settings store unavailable'); }
  res.statusCode=307;
  res.setHeader('Location',approvedDestination(state?.destination,env) ?? SPANISH_DEFAULT);
  return res.end();
}
