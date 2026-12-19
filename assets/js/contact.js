// The form remains a normal Formspark POST if JavaScript is unavailable.
(() => {
  const form = document.getElementById('contact-form');
  const send = form.querySelector('[type="submit"]');
  const status = document.getElementById('status');
  const copy = document.getElementById('copy-note');
  const left = document.getElementById('remaining');
  const {message, link} = form.elements;

  function feedback(text, state = 'info') {
    status.dataset.state = state;
    status.textContent = text;
  }

  function remaining() {
    const n = message.maxLength - message.value.length;
    left.hidden = n > 350;
    left.textContent = n + ' left';
  }
  message.addEventListener('input', remaining);
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    if (status.dataset.state === 'sent') feedback('');
  });
  function values() {
    return Object.fromEntries(Array.from(new FormData(form), ([k,v]) => [k,v.trim()]));
  }
  copy.onclick = async () => {
    const note = values();
    try {
      await navigator.clipboard.writeText([note.subject, note.message, note.link, note.name, note.email].filter(Boolean).join('\n\n'));
      feedback('Copied. Your note is still here if you want to retry.');
    } catch {
      message.focus();
      message.select();
      feedback('Use Copy to save the selected message.', 'error');
    }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled) return;
    const data = values();
    if (data._honeypot) return;
    for (const key of ['name','email','message']) {
      if (!data[key]) {
        const field = form.elements[key];
        field.setCustomValidity(key === 'message' ? 'Please enter your message.' : 'Please enter your ' + key + '.');
        field.reportValidity();
        return;
      }
    }
    if (data.link) {
      try {
        const candidate = /^[a-z]+:/i.test(data.link) ? data.link : 'https://' + data.link;
        const url = new URL(candidate);
        if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw Error();
        data.link = url.href;
      } catch {
        link.setCustomValidity('Use a web address such as example.com or leave this blank.');
        link.reportValidity();
        return;
      }
    } else delete data.link;
    copy.hidden = true;
    send.disabled = true;
    form.setAttribute('aria-busy', 'true');
    const fields = Array.from(form.querySelectorAll('input,textarea'));
    for (const field of fields) field.readOnly = true;
    feedback('Sending…');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const reply = await fetch(form.action, {
        method: 'POST',
        headers: {'Content-Type':'application/json', Accept:'application/json'},
        body: JSON.stringify(data),
        signal: controller.signal
      });
      if (!reply.ok) throw Error('Delivery error');
      form.reset();
      remaining();
      feedback('Thanks for writing. Your message was sent.', 'sent');
    } catch {
      feedback('I couldn’t confirm delivery. Your note is still here. You can try again or save a copy.', 'error');
      copy.hidden = false;
    } finally {
      clearTimeout(timer);
      send.disabled = false;
      for (const field of fields) field.readOnly = false;
      form.removeAttribute('aria-busy');
    }
  };
})();
