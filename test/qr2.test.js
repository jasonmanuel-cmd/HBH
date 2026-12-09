import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import hq, { makeSession } from '../api/hq.js';
import qr2 from '../api/qr2.js';
import apollo from '../api/apollo.js';
import spanish from '../api/apollo-es.js';
import { qr2Store, QR2_DEFAULT, QR2_URL } from '../lib/qr2.js';
import { apolloStore } from '../lib/apollo.js';
import { spanishApolloStore } from '../lib/apollo-es.js';

test('three QR destinations stay independent; QR2 saves, resets and rejects unsafe writes', async () => {
  const db = new PGlite();
  try {
    for (const file of ['apollo.sql','apollo-spanish.sql','apollo-qr2.sql','apollo-qr2.sql']) {
      await db.exec(await readFile(new URL('../migrations/'+file,import.meta.url),'utf8'));
    }
    const query = async (s,p) => (await db.query(s,p)).rows;
    const stores = [apolloStore(query),spanishApolloStore(query),qr2Store(query)];
    const host = 'callharbison.com';
    const env = { HQ_PASSWORD:'fixture', SUPABASE_URL:'https://x.invalid', SUPABASE_SERVICE_ROLE_KEY:'fixture' };
    const headers = {host,cookie:'hq_session='+makeSession('QA',env),'x-hq':'1',origin:'https://'+host,'content-type':'application/json'};
    function response() {
      const r={statusCode:200,headers:{}};
      r.setHeader=(k,v)=>{r.headers[k]=v;};
      r.status=c=>(r.statusCode=c,r);
      r.json=r.end=b=>{r.body=b;};
      return r;
    }
    async function cmd(action,method,body,h=headers) {
      const r=response(); await hq({url:'/api/hq?action='+action,method,headers:h,body},r,env,undefined,...stores); return r;
    }
    async function scan(handler,s,method='GET',h=host) {
      const r=response(); await handler({method,headers:{host:h}},r,env,s); return r;
    }
    const here='https://callharbison.com/about';
    assert.equal((await scan(qr2,stores[2])).headers.Location,QR2_DEFAULT);
    assert.equal((await scan(qr2,{read(){throw Error('unavailable');}})).headers.Location,QR2_DEFAULT);
    assert.equal((await scan(qr2,stores[2],'POST')).statusCode,405);
    assert.equal((await scan(qr2,stores[2],'GET','www.harbisonstandard.com')).statusCode,404);
    assert.equal((await cmd('qr2','GET',undefined,{host})).statusCode,401);
    assert.equal((await cmd('qr2','GET')).body.qrUrl,QR2_URL);
    assert.equal((await cmd('qr2','PATCH',{revision:0,destination:here},{...headers,origin:'https://example.com'})).statusCode,403);
    for (const destination of [QR2_URL,'https://www.callharbison.com/go/apollo-es','http://callharbison.com/','https://callharbison.com@evil.example/','https://callharbison.com/?next=https://evil.example','https://evil.example/']) {
      assert.equal((await cmd('qr2','PATCH',{revision:0,destination})).statusCode,400,destination);
    }
    const originals = ['https://www.youtube.com/watch?v=GIW-yo2xMMc','https://www.youtube.com/watch?v=fYTyx7iuivE'];
    assert.equal((await cmd('apollo','PATCH',{revision:0,destination:originals[0],video:''})).statusCode,200);
    assert.equal((await cmd('apollo-es','PATCH',{revision:0,destination:originals[1]})).statusCode,200);
    const results=await Promise.all(Array.from({length:2},()=>cmd('qr2','PATCH',{revision:0,destination:here})));
    assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409]);
    const saved=await scan(qr2,qr2Store(query),'HEAD');
    assert.equal(saved.statusCode,307);
    assert.equal(saved.headers.Location,here);
    assert.equal(saved.headers['Cache-Control'],'no-store');
    assert.equal((await scan(apollo,stores[0])).headers.Location,originals[0]);
    assert.equal((await scan(spanish,stores[1])).headers.Location,originals[1]);
    assert.equal((await cmd('qr2','PATCH',{revision:1,destination:''})).statusCode,200);
    assert.equal((await scan(qr2,stores[2])).headers.Location,QR2_DEFAULT);
  } finally { await db.close(); }
});
