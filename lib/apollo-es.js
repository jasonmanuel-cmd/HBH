import { neon } from '@neondatabase/serverless';
import { apolloHost, approvedDestination } from './apollo.js';

export const SPANISH_QR_URL = 'https://callharbison.com/go/apollo-es';
export const SPANISH_DEFAULT = 'https://www.youtube.com/watch?v=fYTyx7iuivE';

export function spanishApolloStore(query) {
  return {
    async read() {
      const rows = await query('select revision,destination from apollo.spanish_revisions order by revision desc limit 1', []);
      return rows[0] ?? { revision: 0, destination: SPANISH_DEFAULT };
    },
    async save({ revision, destination, actor }) {
      const rows = await query(`insert into apollo.spanish_revisions (revision,destination,actor_label)
        select $1::integer+1,$2,$3
        where $1::integer=coalesce((select max(revision) from apollo.spanish_revisions),0)
        on conflict (revision) do nothing returning revision,destination`, [revision,destination,actor]);
      return rows[0] ?? null;
    },
  };
}
export function configuredSpanishApolloStore(env) {
  if (!env.APOLLO_DATABASE_URL) return null;
  const sql = neon(env.APOLLO_DATABASE_URL);
  return spanishApolloStore((query,params) => sql.query(query, params, { fetchOptions: { signal: AbortSignal.timeout(2000) } }));
}
export async function spanishApolloHq({req,res,env,body,session,store}) {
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
    store ??= configuredSpanishApolloStore(env);
    if (!store) return error(503,'Spanish Apollo storage is not configured. The QR uses the original Spanish video.');
    if (req.method === 'GET') return reply(200,{ok:true,qrUrl:SPANISH_QR_URL,state:await store.read()});
    const { revision, destination } = body;
    if (Object.keys(body).length !== 2 || !Number.isInteger(revision) || revision < 0 || revision > 2147483646 ||
        typeof destination !== 'string') return error(400,'Invalid Spanish Apollo settings.');
    const target = destination === '' ? SPANISH_DEFAULT : approvedDestination(destination,env);
    if (!target) return error(400,'Enter an approved HTTPS destination or an exact YouTube video link.');
    const state = await store.save({revision,destination:target,actor:String(session.n).slice(0,40)});
    if (!state) return error(409,'Someone updated Spanish Apollo. Reload the settings and try again.');
    return reply(200,{ok:true,qrUrl:SPANISH_QR_URL,state});
  } catch {
    console.warn('[apollo-es] settings store unavailable');
    return error(503,'Spanish Apollo settings are temporarily unavailable. Reload to check whether your change was saved.');
  }
}
