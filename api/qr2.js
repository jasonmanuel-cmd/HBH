import { apolloHost } from '../lib/apollo.js';
import { configuredQr2Store, QR2_DEFAULT, qr2Destination } from '../lib/qr2.js';

export default async function handler(req,res,env=process.env,store) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  if (!apolloHost(req.headers?.host,env)) { res.statusCode=404; return res.end(); }
  if (!['GET','HEAD'].includes(req.method)) {
    res.statusCode=405; res.setHeader('Allow','GET, HEAD'); return res.end();
  }
  let state;
  try { state = await (store ?? configuredQr2Store(env))?.read(); }
  catch { console.warn('[qr2] using Call Harbison homepage: settings store unavailable'); }
  res.statusCode=307;
  res.setHeader('Location',qr2Destination(state?.destination,env) ?? QR2_DEFAULT);
  return res.end();
}
