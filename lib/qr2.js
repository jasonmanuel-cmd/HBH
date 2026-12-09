import { neon } from '@neondatabase/serverless';
import { apolloHost, approvedDestination } from './apollo.js';

export const QR2_URL = 'https://callharbison.com/go/qr2';
export const QR2_DEFAULT = 'https://callharbison.com/';

// For QR2 permit public pages on the Call Harbison site, plus the
// reviewed external destinations already supported by the Apollo controls.
export function qr2Destination(value, env) {
  const home = QR2_DEFAULT;
  const current = typeof value === 'string' && /^https:\/\/(?:www\.)?callharbison\.com(?:\/|$)/i.test(value)
    ? ((env.APOLLO_APPROVED_URLS || '') + ' ' + value) : env.APOLLO_APPROVED_URLS;
  return approvedDestination(value === home.slice(0,-1) ? home : value, { ...env, APOLLO_APPROVED_URLS: current });
}

export function qr2Store(query) {
  return {
    async read() {
      const rows = await query('select revision,destination from apollo.qr2_revisions order by revision desc limit 1', []);
      return rows[0] ?? { revision: 0, destination: QR2_DEFAULT };
    },
    async save({ revision, destination, actor }) {
      const rows = await query(`insert into apollo.qr2_revisions (revision,destination,actor_label)
        select $1::integer+1,$2,$3
        where $1::integer=coalesce((select max(revision) from apollo.qr2_revisions),0)
        on conflict (revision) do nothing returning revision,destination`, [revision,destination,actor]);
      return rows[0] ?? null;
    },
  };
}
export function configuredQr2Store(env) {
  if (!env.APOLLO_DATABASE_URL) return null;
  const sql = neon(env.APOLLO_DATABASE_URL);
  return qr2Store((query,params) => sql.query(query, params, { fetchOptions: { signal: AbortSignal.timeout(2000) } }));
}
export async function qr2Hq({req,res,env,body,session,store}) {
  const reply = (code,obj) => res.status(code).json(obj);
  const error = (code,message) => reply(code,{ok:false,error:message});
  const host = req.headers?.host;
  if (!apolloHost(host,env)) return error(403,'Use Apollo settings on Call Harbison HQ.');
  if (!['GET','PATCH'].includes(req.method)) {
    res.setHeader('Allow','GET, PATCH');
    return error(405,'Method not allowed.');
  }
  if (req.method === 'PATCH') {
    const scheme = env.APOLLO_LOCAL_DEV === '1' && /^(localhost|127\.0\.0\.1):/.test(host) ? 'http' : 'https';
    if (req.headers?.origin !== scheme+'://'+host || !/^application\/json(?:;|$)/i.test(req.headers?.['content-type'] || '')) return error(403,'Forbidden.');
  }
  try {
    store ??= configuredQr2Store(env);
    if (!store) return error(503,'QR2 storage is not configured. The QR uses the Call Harbison homepage.');
    if (req.method === 'GET') return reply(200,{ok:true,qrUrl:QR2_URL,state:await store.read()});
    const { revision, destination } = body;
    if (Object.keys(body).length !== 2 || !Number.isInteger(revision) || revision < 0 || revision > 2147483646 ||
        typeof destination !== 'string') return error(400,'Invalid QR2 settings.');
    const target = destination === '' ? QR2_DEFAULT : qr2Destination(destination,env);
    if (!target) return error(400,'Enter an approved HTTPS destination or an exact YouTube video link.');
    const state = await store.save({revision,destination:target,actor:String(session.n).slice(0,40)});
    if (!state) return error(409,'Someone updated QR2. Reload the settings and try again.');
    return reply(200,{ok:true,qrUrl:QR2_URL,state});
  } catch {
    console.warn('[qr2] settings store unavailable');
    return error(503,'QR2 settings are temporarily unavailable. Reload to check whether your change was saved.');
  }
}
