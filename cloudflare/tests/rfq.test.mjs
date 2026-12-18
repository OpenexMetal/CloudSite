import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {drain} from '../mailer/index.js';

const site='https://rfq.example.org';
test('Pages → local D1/R2 → mail outbox (no external traffic)', async t=>{
  const mf=new Miniflare(convertV4MiniflareOptions({
    modules:true,scriptPath:'.wrangler/check/index.js',compatibilityDate:'2026-06-01',
    d1Databases:['DB'],r2Buckets:['FILES'],
    bindings:{SITE_URL:site,TURNSTILE_SITE_KEY:'test',TURNSTILE_SECRET:'fake'},
    outboundService:async req=>{
      assert.equal(req.url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
      const p=new URLSearchParams(await req.text());
      return Response.json({success:p.get('response')==='valid',action:'rfq',hostname:'rfq.example.org'});
    }
  }));
  t.after(()=>mf.dispose());
  const DB=await mf.getD1Database('DB'), FILES=await mf.getR2Bucket('FILES');
  await DB.exec((await readFile('schema.sql','utf8')).replace(/\s+/g,' '));
  const query=()=>DB.prepare('SELECT * FROM rfqs ORDER BY created_at').all().then(r=>r.results);
  const send=async (params={},files=[],origin=site)=>{
    const data=new FormData();
    for (const [k,v] of Object.entries({requestId:crypto.randomUUID(),company:'Test Co',language:'en',email:'test@example.org',
      'cf-turnstile-response':'valid',...params})) data.set(k,v);
    for(const f of files) data.append('spec',f);
    const req=new Request(site+'/api/rfq',{method:'POST',body:data});
    const body=await req.arrayBuffer();
    return mf.dispatchFetch(req.url,{method:'POST',headers:{origin,'content-type':req.headers.get('content-type')},body});
  };
  assert.equal((await mf.dispatchFetch(site+'/api/rfq')).status,200);
  const nda={nda:'yes'};
  for(const invalid of [{},{...nda,website_check:'spam'},{...nda,email:'a@b.org\nbcc:x@example.org'},
    {...nda,'cf-turnstile-response':'bad'},{name:'a',part:'b',installation:'Inline'}]) {
    assert.ok([400,403].includes((await send(invalid)).status));
  }
  assert.equal((await send(nda,[],'https://other.example.org')).status,403);
  const txt=new File(['sample'],'part.txt'), cad=new File(['CAD'],'drawing.step');
  for (const list of [[new File(['test'],'test.exe')],Array(6).fill(txt),[new File([new Uint8Array(10000001)],'x.pdf')]]) {
    assert.equal((await send({},list)).status,400);
  }
  assert.equal((await query()).length,0);
  const ordinary={requestId:crypto.randomUUID(),name:'Buyer',part:'clip',length:'5',installation:'Inline',campaign:'QA',language:'de'};
  const a=await (await send(ordinary)).json();
  assert.match(a.reference,/^RFQ-/);
  assert.equal((await (await send(ordinary)).json()).reference,a.reference);
  assert.equal((await send(nda)).status,200);
  const upload={requestId:crypto.randomUUID()};
  const receipts=await Promise.all([1,2].map(async()=> (await send(upload,[txt,cad])).json()));
  assert.equal(receipts[0].reference,receipts[1].reference);
  const rows=await query();
  assert.equal(rows.length,3);
  assert.equal(JSON.parse(rows[0].payload).campaign,'QA');
  assert.equal(JSON.parse(rows[1].payload).mode,'NDA');
  assert.equal(JSON.parse(rows[2].payload).mode,'Specification');
  assert.equal((await FILES.list()).objects.length,2);
  assert.ok(!JSON.stringify(receipts).includes(rows[2].download_key));
  const messages=[];
  const env={DB,FILES,SITE_URL:site,MAIL_FROM:'rfq@example.org',EMAIL:{async send(m){
    if(m.subject.includes('NDA')) throw Error('mock outage');
    messages.push(m);return {messageId:'mock-id'};
  }}};
  await Promise.all([drain(env),drain(env)]);
  assert.equal(messages.length,2);
  for(const m of messages){assert.equal(m.to,'sales6@openex.com.cn');assert.equal(m.replyTo,'test@example.org');}
  const sent=messages.find(m=>m.attachments);
  assert.equal(sent.attachments.length,1);
  assert.equal(sent.attachments[0].filename,'part.txt');
  assert.equal(new TextDecoder().decode(sent.attachments[0].content),'sample');
  const link=sent.text.split('\n').find(s=>s.endsWith('&file=1'));
  assert.equal(await (await mf.dispatchFetch(link)).text(),'CAD');
  assert.equal((await mf.dispatchFetch(link.replace(rows[2].download_key,'0'.repeat(64)))).status,404);
  assert.equal((await query())[1].status,'pending');
  await DB.prepare("UPDATE rfqs SET due=0,created_at=0").run();
  env.EMAIL.send=async()=>({messageId:'retry-ok'});
  await drain(env);
  assert.equal((await query())[1].message_id,'retry-ok');
  assert.ok((await query()).every(row=>row.status==='accepted'));
  assert.equal((await mf.dispatchFetch(link)).status,404);
  const limitFiles = Array.from({length:5},(_,i)=>new File([new Uint8Array(2000000)],'drawing'+i+'.stp'));
  assert.equal((await send({},limitFiles)).status,200);
  assert.equal((await FILES.list()).objects.length,7);
  assert.equal((await query()).length,4);
});
