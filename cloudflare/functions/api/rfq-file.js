// Random bearer link, never included in the public receipt. No public R2 endpoint.
export async function onRequestGet({env,request}) {
  const url = new URL(request.url);
  const key = url.searchParams.get('key');
  const n = url.searchParams.get('file');
  const headers = {'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
  const missing = () => new Response('Unavailable or expired',{status:404,headers});
  if (url.origin!==env.SITE_URL || !/^[a-f0-9]{64}$/.test(key) || !/^[0-4]$/.test(n)) return missing();
  const row = await env.DB.prepare('SELECT files FROM rfqs WHERE download_key=? AND created_at>?')
    .bind(key,Date.now()-7*86400000).first();
  const file = row && JSON.parse(row.files)[Number(n)];
  if (!file) return missing();
  const object = await env.FILES.get(file.key);
  if (!object) return missing();
  headers['Content-Type']='application/octet-stream';
  headers['Content-Disposition']="attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/'/g,'%27');
  return new Response(object.body,{headers});
}
