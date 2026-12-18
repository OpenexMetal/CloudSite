const lengths = {
  company:140, email:200, name:120, part:160, length:50, width:50, height:50,
  diameter:50, unit:10, sizeDescription:300, installation:30, variants:180, material:180,
  measurementOther:350, measurementDetail:500, defectsOther:350, defectsDetail:500,
  verificationOther:350, verificationDetail:500, automationDetail:500, otherDetail:500,
  rate:60, rateUnit:30, supplyOther:350, loadingOther:350, outputOther:350,
  sampleAvailability:10, phone:80, notes:3500, language:5, channel:256,
  campaign:1024, landing:4096, inquiryPage:4096
};
const groups = ['tasks','measurement','defects','verification','supply','loading','output'];
const json = (data,status=200) => Response.json(data,{status, headers:{'Cache-Control':'no-store'}});
const bad = (status=400) => json({error:'Please retry or email us.'},status);
const uuid = () => crypto.randomUUID().replaceAll('-','');
const unsafe = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
function parse(data) {
  const id = data.get('requestId');
  if (data.get('website_check') || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)) return;
  const values = {};
  for (const [key,max] of Object.entries(lengths)) {
    const v = data.get(key) ?? '';
    if (typeof v !== 'string' || v.length > max || unsafe.test(v)) return;
    if (v.trim()) values[key] = v.trim();
  }
  for (const key of groups) {
    const list = data.getAll(key);
    if (list.length > 15 || list.some(v=>typeof v !== 'string' || v.length>120 || unsafe.test(v))) return;
    if (list.length) values[key] = list;
  }
  if (!values.company || !/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(values.email || '') ||
      !['en','de','es','fr','pt'].includes(values.language)) return;
  const files = [];
  let total = 0;
  for (const [field,f] of data) {
    if (typeof f === 'string' || (!f.name && !f.size)) continue;
    if (!['spec','support'].includes(field) || !f.size || f.name.length>200 || unsafe.test(f.name) ||
        !/\.(pdf|docx|xlsx|csv|txt|step|stp|dxf|dwg|jpe?g|png|webp)$/i.test(f.name)) return;
    total += f.size;
    if (total > 10000000 || files.length >= 5) return;
    files.push({field,f,name:f.name.replace(/[\\/\r\n"]/g,'_')});
  }
  values.mode = data.get('nda')==='yes' ? 'NDA' : files.some(x=>x.field==='spec') ? 'Specification' : 'RFQ';
  if (values.mode==='NDA' && files.length) return;
  if (values.mode==='RFQ' && (!values.name || !values.part ||
      !['Inline','Offline','Not yet decided'].includes(values.installation) ||
      !['length','width','height','diameter','sizeDescription'].some(k=>values[k]))) return;
  return {id,values,files};
}

export function onRequestGet({env,request}) {
  return env.SITE_URL===new URL(request.url).origin && env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET
    ? json({sitekey:env.TURNSTILE_SITE_KEY}) : bad(503);
}

export async function onRequestPost({request,env}) {
  const url = new URL(request.url);
  if (!env.DB || !env.FILES || !env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY) return bad(503);
  if (url.origin!==env.SITE_URL || request.headers.get('origin')!==url.origin) return bad(403);
  if (!/^multipart\/form-data;/i.test(request.headers.get('content-type') || '')) return bad(415);
  const size = Number(request.headers.get('content-length'));
  if (!size || size>10500000) return bad(413);
  let data;
  try { data = await request.formData(); } catch { return bad(); }
  const input = parse(data);
  const token = data.get('cf-turnstile-response');
  if (!input || typeof token!=='string' || !token || token.length>2048) return bad();
  const {id,values,files} = input;
  try {
    const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token}),
      signal:AbortSignal.timeout(10000)
    });
    const proof = await check.json();
    if (!check.ok || !proof.success || proof.hostname!==url.hostname || proof.action!=='rfq') return bad(403);

    const find = () => env.DB.prepare('SELECT reference FROM rfqs WHERE request_id=?').bind(id).first();
    const receipt = reference => json({reference,subject:'[OPENEX AOI] RFQ | '+reference,
      mailBody:[values.company,values.part,values.notes].filter(Boolean).join('\n')});
    const existing = await find();
    if (existing) return receipt(existing.reference);
    const now = Date.now();
    const ref = 'RFQ-'+new Date(now).toISOString().slice(0,10).replaceAll('-','')+'-'+uuid().slice(0,12).toUpperCase();
    const stored = [];
    // Each attempt owns a separate prefix. Never delete another attempt's objects.
    const cleanup = async () => { if (stored.length) await env.FILES.delete(stored.map(x=>x.key)); };
    try {
      for (const {name,field,f} of files) {
        const key = 'rfq/'+ref+'/'+uuid();
        await env.FILES.put(key,await f.arrayBuffer(),{httpMetadata:{contentType:'application/octet-stream'}});
        stored.push({name,field,key,size:f.size});
      }
    } catch (error) { await cleanup(); throw error; }
    const result = await env.DB.prepare(
      'INSERT INTO rfqs(request_id,reference,created_at,payload,files,download_key,due) VALUES(?,?,?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING'
    ).bind(id,ref,now,JSON.stringify(values),JSON.stringify(stored),uuid()+uuid(),now).run();
    if (!result.meta.changes) {
      await cleanup();
      return receipt((await find()).reference);
    }
    return receipt(ref);
  } catch {
    console.error('RFQ submission unavailable');
    return bad(503);
  }
}
