(() => {
  try {
    const url = new URL(location.href);
    const campaign = url.searchParams.get('utm_source');
    const ref = document.referrer ? new URL(document.referrer) : null;
    // Keep only campaign labels and page paths; omit referrer query strings.
    if (campaign || (ref && ref.origin !== url.origin) || !sessionStorage.getItem('openex.entry')) {
      const entry = {
        channel: campaign || (ref && ref.origin !== url.origin ? ref.hostname : 'Unknown'),
        campaign: url.searchParams.get('utm_campaign') || '',
        landing: url.pathname
      };
      sessionStorage.setItem('openex.entry', JSON.stringify(entry));
    }
    if (!url.pathname.endsWith('/rfq/')) {
      sessionStorage.setItem('openex.previous', url.pathname);
      document.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (link && new URL(link.href).pathname.endsWith('/rfq/')) {
          const section = link.closest('article[id], section[id]');
          sessionStorage.setItem('openex.previous', url.pathname + (section ? '#' + section.id : ''));
        }
      });
    }
  } catch { /* The form also works with browser storage disabled. */ }
})();

document.querySelectorAll('.locale a').forEach(link=>{
  const url=new URL(link.href);
  if(new URLSearchParams(location.search).get('mode')==='nda')url.searchParams.set('mode','nda');
  function update(){url.hash=location.hash;link.href=url.href}
  update();window.addEventListener('hashchange',update);
});
document.addEventListener('click',e=>{if(!e.target.closest('.locale'))document.querySelector('.locale')?.removeAttribute('open')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.locale')?.removeAttribute('open')});

(()=>{
 const mast=document.querySelector('.mast'), nav=mast.querySelector('nav'), button=mast.querySelector('.nav-toggle'), locale=mast.querySelector('.locale');
 if(!button)return;
 const close=()=>{nav.classList.remove('is-open');button.setAttribute('aria-expanded','false')};
 button.onclick=()=>{locale.open=false;button.setAttribute('aria-expanded',String(nav.classList.toggle('is-open')))};
 document.addEventListener('click',e=>{if(!button.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){close();button.focus()}});
 mast.addEventListener('focusout',e=>{if(!mast.contains(e.relatedTarget))close()});
 document.documentElement.classList.add('nav-ready');
 const links=[...nav.querySelectorAll('[data-section]')];
 const sections=links.map(a=>document.getElementById(a.dataset.section));
 let last,scheduled=false;
 function sync(){
   scheduled=false;
   if(!sections[1])return;
   const y=mast.offsetHeight+Math.min(100,innerHeight*.13);
   let key='home';
   for(const s of sections)if(s&&s.getBoundingClientRect().top<=y)key=s.id;
   if(document.querySelector('#contact')?.getBoundingClientRect().top<=y)key='';
   if(key===last)return;
   last=key;
   for(const a of links)if(a.dataset.section===key)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 }
 function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(sync)}}
 function resize(){document.documentElement.style.setProperty('--mast-height',mast.offsetHeight+'px');queue()}
 resize();
 if(window.ResizeObserver){new ResizeObserver(resize).observe(mast);new ResizeObserver(queue).observe(document.body)}
 window.addEventListener('scroll',queue,{passive:true});
 window.addEventListener('resize',resize);
 window.addEventListener('pageshow',queue);
})();
