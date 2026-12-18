const recipient = 'sales6@openex.com.cn';
const types = {pdf:'application/pdf',txt:'text/plain',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',
  webp:'image/webp',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
const oneLine = v => String(v).replace(/[\r\n]+/g,' ').trim();

async function notify(env,row) {
  const fields = JSON.parse(row.payload);
  const lines = ['OPENEX AOI | '+row.reference,new Date(row.created_at).toISOString(),''];
  for (const [key,value] of Object.entries(fields)) {
    const label = key.replace(/[A-Z]/g, c=>' '+c.toLowerCase());
    lines.push(label[0].toUpperCase()+label.slice(1)+': '+String(value).replace(/\r?\n/g,'\n    '));
  }
  const attachments = [];
  const files = JSON.parse(row.files);
  if (files.length) lines.push('','Customer uploads (untrusted). Links expire 7 days after submission.');
  for (const [i,file] of files.entries()) {
    const ext = file.name.split('.').pop().toLowerCase();
    const link = env.SITE_URL+'/api/rfq-file?key='+row.download_key+'&file='+i;
    lines.push(file.field+' | '+file.name+' ('+file.size+' bytes)',link);
    // CAD files stay in private storage. On later retries avoid mail gateway attachment limits.
    if (types[ext] && row.attempts<2) {
      const object = await env.FILES.get(file.key);
      if (!object) throw new Error('Missing upload');
      attachments.push({filename:file.name,content:await object.arrayBuffer(),type:types[ext],disposition:'attachment'});
    }
  }
  const result = await env.EMAIL.send({
    from:env.MAIL_FROM,to:recipient,replyTo:fields.email,
    subject:'[OPENEX AOI] '+fields.mode+' | '+oneLine(fields.company).slice(0,80)+' | '+row.reference,
    text:lines.join('\n'),...(attachments.length ? {attachments} : {})
  });
  if (!result?.messageId) throw new Error('No provider message ID');
  return result.messageId;
}

export async function drain(env) {
  const now = Date.now();
  const {results} = await env.DB.prepare(
    "SELECT * FROM rfqs WHERE status IN ('pending','sending') AND due<=? ORDER BY due LIMIT 5"
  ).bind(now).all();
  for (const row of results) {
    // Lease prevents two cron invocations claiming the same pending row.
    const claim = await env.DB.prepare(
      "UPDATE rfqs SET status='sending',due=?,attempts=attempts+1 WHERE request_id=? AND attempts=? AND status IN ('pending','sending') AND due<=?"
    ).bind(Date.now()+900000,row.request_id,row.attempts,now).run();
    if (!claim.meta.changes) continue;
    let message;
    try { message = await notify(env,row); }
    catch (e) {
      const delay = [1,5,15,60,180,360,720][row.attempts];
      const code = /^E_[A-Z_]+$/.test(e.code) ? e.code : 'SEND_ERROR';
      await env.DB.prepare('UPDATE rfqs SET status=?,due=?,last_error=? WHERE request_id=? AND attempts=?')
        .bind(delay ? 'pending':'failed',Date.now()+(delay || 0)*60000,code,row.request_id,row.attempts+1).run();
      console.error('RFQ notification',row.reference,code);
      continue;
    }
    await env.DB.prepare("UPDATE rfqs SET status='accepted',message_id=?,last_error=NULL WHERE request_id=? AND attempts=?")
      .bind(message,row.request_id,row.attempts+1).run();
  }
}
export default {async scheduled(event,env) { await drain(env); }};
