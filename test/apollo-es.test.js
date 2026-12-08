import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import hq, { makeSession } from '../api/hq.js';
import apollo from '../api/apollo.js';
import spanishApollo from '../api/apollo-es.js';
import { apolloStore } from '../lib/apollo.js';
import { spanishApolloStore, SPANISH_DEFAULT, SPANISH_QR_URL } from '../lib/apollo-es.js';

const env = { HQ_PASSWORD: 'test', SUPABASE_URL: 'https://x.invalid', SUPABASE_SERVICE_ROLE_KEY: 'test' };
const host = 'www.callharbison.com';
const testAlternate = 'https://youtu.be/mgLO8ixekgU';
const testEnglish = 'https://youtu.be/GIW-yo2xMMc';
function response() {
  const r = { statusCode: 200, headers: {} };
  r.status = c => (r.statusCode = c, r);
  r.setHeader = (k,v) => { r.headers[k]=v; };
  r.json = r.end = v => { r.body=v; };
  return r;
}
test('Spanish QR is separate, durable, validated, and non-permanently redirected', async () => {
  const db = new PGlite();
  try {
    for (const file of ['apollo.sql','apollo-spanish.sql','apollo-spanish.sql']) {
      await db.exec(await readFile(new URL('../migrations/'+file,import.meta.url),'utf8'));
    }
    const query = async (sql, params) => (await db.query(sql,params)).rows;
    const englishStore = apolloStore(query);
    const spanishStore = spanishApolloStore(query);
    const cookie = 'hq_session='+makeSession('Apollo test',env);
    const validHeaders = {host,cookie,'x-hq':'1',origin:'https://'+host,'content-type':'application/json'};
    async function command(action,method,body,headers=validHeaders) {
      const r=response();
      await hq({url:'/api/hq?action='+action,method,headers,body},r,env,undefined,englishStore,spanishStore);
      return r;
    }
    async function scan(handler,store,method='GET',hostname=host) {
      const r=response();
      await handler({method,headers:{host:hostname}},r,env,store);
      return r;
    }
    assert.equal((await command('apollo-es','GET')).body.qrUrl,SPANISH_QR_URL);
    assert.equal((await scan(spanishApollo,spanishStore)).headers.Location,SPANISH_DEFAULT);
    assert.equal((await scan(spanishApollo,{read(){throw Error('unavailable');}})).headers.Location,SPANISH_DEFAULT);
    assert.equal((await scan(spanishApollo,spanishStore,'GET','www.harbisonstandard.com')).statusCode,404);
    assert.equal((await scan(spanishApollo,spanishStore,'POST')).statusCode,405);
    assert.equal((await command('apollo-es','GET',undefined,{host})).statusCode,401);
    const body = {revision:0,destination:testAlternate};
    assert.equal((await command('apollo-es','PATCH',body,{...validHeaders,origin:'https://another.example'})).statusCode,403);
    assert.equal((await command('apollo-es','PATCH',body,{...validHeaders,'x-hq':undefined})).statusCode,403);
    assert.equal((await command('apollo-es','PATCH',{...body,destination:SPANISH_QR_URL})).statusCode,400);
    assert.equal((await command('apollo','PATCH',{revision:0,destination:testEnglish,video:''})).statusCode,200);
    const writes=await Promise.all([command('apollo-es','PATCH',body),command('apollo-es','PATCH',body)]);
    assert.deepEqual(writes.map(r=>r.statusCode).sort(),[200,409]);
    const spanish = await scan(spanishApollo,spanishApolloStore(query),'HEAD','callharbison.com');
    assert.equal(spanish.statusCode,307);
    assert.equal(spanish.headers.Location,'https://www.youtube.com/watch?v=mgLO8ixekgU');
    assert.equal(spanish.headers['Cache-Control'],'no-store');
    assert.equal(spanish.headers['X-Robots-Tag'],'noindex, nofollow');
    assert.equal((await scan(apollo,englishStore)).headers.Location,'https://www.youtube.com/watch?v=GIW-yo2xMMc');
    assert.equal((await command('apollo-es','PATCH',{revision:1,destination:''})).statusCode,200);
    assert.equal((await scan(spanishApollo,spanishStore)).headers.Location,SPANISH_DEFAULT);
    assert.equal((await command('apollo','GET')).body.state.revision,1);
    assert.deepEqual(await query('select revision,actor_label from apollo.spanish_revisions order by revision',[]),
      [1,2].map(revision=>({revision,actor_label:'Apollo test'})));
  } finally { await db.close(); }
});
