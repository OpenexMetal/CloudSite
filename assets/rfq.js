(() => {
const words={"Choose files": ["Dateien auswählen", "Choisir des fichiers", "Elegir archivos", "Escolher ficheiros"], "No files selected": ["Keine Dateien ausgewählt", "Aucun fichier sélectionné", "Ningún archivo seleccionado", "Nenhum ficheiro selecionado"], "We will contact you to arrange the NDA.": ["Wir melden uns wegen der Geheimhaltungsvereinbarung.", "Nous vous contacterons pour convenir d'un accord de confidentialité.", "Le contactaremos para tramitar el acuerdo de confidencialidad.", "Entraremos em contacto para tratar do acordo de confidencialidade."], "Specification selected. Your company name and email are enough to submit.": ["Datei ausgewählt. Firmenname und E-Mail genügen.", "Fichier sélectionné. Le nom de votre entreprise et votre adresse e-mail suffisent.", "Archivo seleccionado. Basta con la empresa y el correo electrónico.", "Ficheiro selecionado. Basta indicar a empresa e o e-mail."], "Enter one dimension or describe the approximate part size.": ["Bitte ein Maß oder die ungefähre Teilegröße angeben.", "Indiquez une cote ou la taille approximative de la pièce.", "Indique una medida o el tamaño aproximado de la pieza.", "Indique uma medida ou o tamanho aproximado da peça."], "Choose up to 5 files with a combined size of 10 MB or less.": ["Maximal 5 Dateien mit insgesamt höchstens 10 MB.", "5 fichiers maximum, 10 Mo au total.", "Hasta 5 archivos con un máximo de 10 MB en total.", "Até 5 ficheiros com um máximo de 10 MB no total."], "Sending…": ["Wird gesendet…", "Envoi en cours…", "Enviando…", "A enviar…"], "Send RFQ": ["Anfrage senden", "Envoyer la demande", "Enviar solicitud", "Enviar pedido"], "Please retry or email us.": ["Bitte erneut versuchen oder uns per E-Mail kontaktieren.", "Veuillez réessayer ou nous écrire par e-mail.", "Vuelva a intentarlo o escríbanos por correo electrónico.", "Tente novamente ou contacte-nos por e-mail."], "Please use a drawing, PDF, office document, text file or supported image.": ["Bitte Zeichnung, PDF, Office-Dokument, Textdatei oder unterstütztes Bild wählen.", "Joignez un plan, un PDF, un document bureautique, un fichier texte ou une image compatible.", "Adjunte un plano, PDF, documento de Office, texto o imagen compatible.", "Anexe um desenho, PDF, documento do Office, texto ou imagem compatível."]};
const local=s=>words[s]?.[['de','fr','es','pt'].indexOf(document.documentElement.lang)] || s;
  const form = document.querySelector('#rfq-form');
  const fields = form.elements;
  const project = document.querySelector('#rfq-project');
  const ordinary = document.querySelector('#ordinary-fields');
  const optional = document.querySelector('#optional-fields');
  const errorBox = document.querySelector('#form-error');
  const submit = form.querySelector('[type=submit]');
  const requestId = crypto.randomUUID();
  // Keep the native picker and FormData, with localized labels in every browser.
  for (const input of form.querySelectorAll('input[type=file]')) {
    const picker = document.createElement('button');
    picker.type = 'button';
    picker.className = 'choose-files';
    picker.textContent = local('Choose files');
    picker.setAttribute('aria-label', local('Choose files') + ': ' + input.labels[0].textContent);
    const status = document.createElement('span');
    status.className = 'file-status';
    status.setAttribute('role', 'status');
    status.id = input.id + '-status';
    picker.setAttribute('aria-describedby', status.id);
    picker.addEventListener('click', () => input.click());
    input.hidden = true;
    input.after(picker, status);
  }
  function enable(section, active) {
    section.hidden = !active;
    section.querySelectorAll('input,select,textarea').forEach(input => { input.disabled = !active; });
  }
  function refresh() {
    for (const input of form.querySelectorAll('input[type=file]')) {
      const names = Array.from(input.files, file => file.name);
      document.getElementById(input.id + '-status').textContent = names.join(', ') || local('No files selected');
    }
    const nda = fields.nda.checked;
    const spec = !nda && fields.spec.files.length > 0;
    enable(project, !nda);
    enable(ordinary, !nda && !spec);
    ordinary.querySelectorAll('[name=name],[name=part],[name=installation]').forEach(input => { input.required = !nda && !spec; });
    optional.querySelectorAll('[data-group]').forEach(box => {
      enable(document.getElementById(box.dataset.group + '-detail'), !nda && box.checked);
    });
    optional.querySelectorAll('[data-other]').forEach(box => {
      enable(fields[box.dataset.other].parentElement, !nda && !box.disabled && box.checked);
    });
    document.querySelector('#route-hint').textContent = nda ? local('We will contact you to arrange the NDA.') : spec ? local('Specification selected. Your company name and email are enough to submit.') : '';
    errorBox.hidden = true;
  }
  fields.nda.checked = new URLSearchParams(location.search).get('mode') === 'nda';
  form.addEventListener('change', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
  function attribution(data) {
    try {
      const entry = JSON.parse(sessionStorage.getItem('openex.entry') || '{}');
      data.set('channel', entry.channel || 'Unknown');
      data.set('campaign', entry.campaign || '');
      data.set('landing', entry.landing || '/rfq/');
      data.set('inquiryPage', sessionStorage.getItem('openex.previous') || '/rfq/');
    } catch { data.set('channel', 'Unknown'); }
  }
  const verifyBox = document.createElement('div');
  errorBox.before(verifyBox);
  const contact = 'sales6@openex.com.cn';
  const unavailable = 'Please retry or email us.';
  const fileError = 'Please use a drawing, PDF, office document, text file or supported image.';
  const verifyError = 'Verification failed. Please retry or email us.';
  words[verifyError] = ['Verifizierung fehlgeschlagen. Bitte erneut versuchen oder uns per E-Mail kontaktieren.',
    'Échec de la vérification. Veuillez réessayer ou nous écrire par e-mail.',
    'La verificación ha fallado. Vuelva a intentarlo o escríbanos.',
    'A verificação falhou. Tente novamente ou contacte-nos por e-mail.'];
  let widget;
  async function verify() {
    const config = await fetch('/api/rfq', {cache:'no-store',signal:AbortSignal.timeout(12000)});
    if (!config.ok) throw new Error(unavailable);
    const {sitekey} = await config.json();
    if (!sitekey) throw new Error(unavailable);
    if (!window.turnstile) await new Promise((resolve,reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => reject(new Error(verifyError)),15000);
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => { clearTimeout(timer); resolve(); };
      script.onerror = () => { clearTimeout(timer); reject(new Error(verifyError)); };
      document.head.append(script);
    });
    return new Promise((resolve,reject) => {
      const failed = () => { clearTimeout(timer); reject(new Error(verifyError)); };
      const timer = setTimeout(failed,180000);
      widget = window.turnstile.render(verifyBox,{
        sitekey,action:'rfq',appearance:'interaction-only',size:'flexible',language:document.documentElement.lang,
        'response-field':false,retry:'never',callback:token=>{ clearTimeout(timer); resolve(token); },
        'error-callback':failed,'timeout-callback':failed,'expired-callback':failed
      });
    });
  }
  function fail(message, target) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    if (target) target.focus();
    else errorBox.scrollIntoView({block:'nearest'});
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!ordinary.hidden && !['length','width','height','diameter','sizeDescription'].some(key => fields.namedItem(key).value.trim())) {
      fail(local('Enter one dimension or describe the approximate part size.'), fields.namedItem('length'));
      return;
    }
    const files = [...form.querySelectorAll('input[type=file]:enabled')].flatMap(input => [...input.files]);
    if (files.length > 5 || files.reduce((sum, file) => sum + file.size, 0) > 10000000) {
      fail(local('Choose up to 5 files with a combined size of 10 MB or less.')); return;
    }
    if (files.some(f=>!f.size || !/\.(pdf|docx|xlsx|csv|txt|step|stp|dxf|dwg|jpe?g|png|webp)$/i.test(f.name))) {
      fail(local(fileError)); return;
    }
    if (location.protocol==='file:') { fail(local(unavailable)+' '+contact); return; }
    const data = new FormData(form);
    data.set('requestId', requestId);
    attribution(data);
    errorBox.hidden = true;
    submit.disabled = true;
    submit.textContent = local('Sending…');
    try {
      data.set('cf-turnstile-response',await verify());
      const result = await fetch('/api/rfq', {method:'POST', body:data, signal:AbortSignal.timeout(90000), headers:{Accept:'application/json'}});
      if (!(result.headers.get('content-type') || '').includes('application/json')) throw new Error('The form is temporarily unavailable. Please try again or email us.');
      const info = await result.json();
      if (!result.ok || !info.reference) throw new Error(info.error || 'Please try again or email us directly.');
      document.querySelector('#ref-text').textContent = info.reference;
      const subject = info.subject || '[OPENEX AOI] RFQ | ' + info.reference;
      const body = 'Reference: ' + info.reference + '\n' + (info.mailBody || '');
      // Keep very long technical notes in the stored RFQ; the reference identifies the full record.
      const mailBody = body.length > 1900 ? body.slice(0,1800) + '\nFull details are in the website RFQ.' : body;
      document.querySelector('#receipt-email').href = 'mailto:sales6@openex.com.cn?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(mailBody);
      form.hidden = true;
      const receipt = document.querySelector('#rfq-receipt');
      receipt.hidden = false;
      receipt.focus();
    } catch (error) {
      fail(local(Object.hasOwn(words,error.message) ? error.message : unavailable)+' '+contact);
      submit.disabled = false;
      submit.textContent = local('Send RFQ');
    } finally {
      if (widget != null) window.turnstile.remove(widget);
      widget = undefined;
    }
  });
})();
