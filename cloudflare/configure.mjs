import {createInterface} from 'node:readline/promises';
import {writeFile} from 'node:fs/promises';
const rl = createInterface({input:process.stdin,output:process.stdout});
const ask = async (prompt,pattern) => {
  const s=(await rl.question(prompt+' ')).trim();
  if (!pattern.test(s)) throw Error('Invalid value: '+prompt);
  return s;
};
try {
  const name=await ask('Pages project name:',/^[a-z0-9][a-z0-9-]{0,47}$/);
  const SITE_URL=(await ask('Production URL (https://...):',/^https:\/\/[a-z0-9.-]+\/?$/)).replace(/\/$/,'');
  const database_name=await ask('D1 database name:',/^[\w-]+$/);
  const database_id=await ask('D1 database UUID:',/^[a-f0-9-]{36}$/i);
  const bucket_name=await ask('Private R2 bucket name:',/^[a-z0-9-]+$/);
  const TURNSTILE_SITE_KEY=await ask('Public Turnstile site key (NOT the secret):',/^[\w-]{10,100}$/);
  const MAIL_FROM=await ask('Verified sender email:',/^[\w.+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i);
  const shared={compatibility_date:'2026-06-01',d1_databases:[{binding:'DB',database_name,database_id}],
    r2_buckets:[{binding:'FILES',bucket_name}]};
  await writeFile('wrangler.jsonc',JSON.stringify({name,...shared,pages_build_output_dir:'./public',vars:{SITE_URL,TURNSTILE_SITE_KEY}},null,2));
  await writeFile('mailer/wrangler.jsonc',JSON.stringify({name:name+'-rfq-mailer',...shared,main:'index.js',
    workers_dev:false,preview_urls:false,triggers:{crons:['* * * * *']},vars:{SITE_URL,MAIL_FROM},
    send_email:[{name:'EMAIL',allowed_destination_addresses:['sales6@openex.com.cn']}]},null,2));
  console.log('Configuration written. Set TURNSTILE_SECRET separately in Pages.');
} finally {rl.close();}
