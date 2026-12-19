(() => {
'use strict';
/* A radial score for a line of text. All coordinates are in print units.
   No font, network requests, entropy or assumptions about the alphabet. */
function score(phrase) {
  const chars = Array.from(String(phrase).normalize('NFC')).slice(0,120);
  const codes = (chars.length ? chars : [' ']).map(c => c.codePointAt(0));
  const n = codes.length;
  const hash = codes.reduce((a,c) => Math.imul(a ^ c,16777619) >>> 0,2166136261);
  // Fold character values into the petal count, so words of equal length
  // can have different silhouettes. The original line retains its ten petals.
  const count = 6 + (n + hash) % 7;
  const pitch = 360 / count;
  const tau = 2 * Math.PI;
  const { sin, cos } = Math;
  const round = v => Math.round(10*v)/10;
  const pt = (x,y) => round(x)+','+round(y);
  const polar = (r,a) => pt(r*cos(a),r*sin(a));
  const code = i => codes[i%n];
  const palette = ['ffd077','fd856f','ed7eb7','b296fa','88ccff','61e2e5','95e7c2','ffedaa','ffbe6f']
    .map(col=>col.match(/../g).map(v=>parseInt(v,16)));
  function ink(t) {
    t = (t%1+1)%1*palette.length;
    const k = Math.floor(t);
    const rgb = palette[k].map((c,i)=> Math.round(c+(palette[(k+1)%palette.length][i]-c)*(t-k)));
    return 'rgb('+rgb.join(',')+')';
  }
  const marks = ['<rect width="900" height="900" fill="#090a18"/>',
    '<g transform="translate(450 450)" fill="none" stroke-linecap="round">'];
  const group = a => marks.push('<g transform="rotate('+round(a)+')">');
  const end = ()=>marks.push('</g>');
  const line = (d,c,w,o) => marks.push('<path stroke="'+c+'" stroke-width="'+w+'" stroke-opacity="'+o+'" d="'+d+'"/>');
  const bead = (r,a,size,c,o=1) => marks.push('<circle fill="'+c+'" fill-opacity="'+o+'" cx="'+round(r*cos(a))+'" cy="'+round(r*sin(a))+'" r="'+size+'"/>');
  const ring = (r,c,o) => marks.push('<circle stroke="'+c+'" stroke-opacity="'+o+'" r="'+r+'"/>');
  const wash = ((hash>>>16)%360)/360;
  const tilt = hash%3600/10;
  // Each outer marker records one code point, clockwise from the top.
  ring(365, '#a4bafb', .19);
  ring(373, '#c7cdff', .22);
  for (let i=0; i<360; i++) {
    const a=tau*i/360;
    const accent = i%15===0;
    line('M'+polar(368,a)+'L'+polar(accent?377:370,a),ink(i/360+.3),accent?1.25:.85,accent ? .72 : .45);
  }
  for (let i=0; i<n; ++i) {
    const c = code(i), a = tau*i/n - tau/4;
    const col = ink((c%41)/41), r=380+(c%17);
    line('M'+polar(375,a)+'L'+polar(r,a),col,1,.65);
    bead(r,a, i===0?3:1.55, col);
  }
  // Interpolated curves fan from a common axis, like veins in a petal.
  const phase = (hash%103)*tau/103;
  const sweep = .78 + ((hash>>>7)%39)/100;
  const reach = 1.01 - Math.max(0, 10-count)*.029;
  for (let i=0; i<count; ++i) {
    group(tilt+i*pitch);
    const u = i/count;
    const c = code(i);
    const len = (296+12*cos(tau*3*u+phase)+c%20) * reach;
    const offset = 1 + .16*sin(tau*2*u+phase);
    const width = 10/count;
    for (let j=0; j<=60; j++) {
      const t=j/60, s=sin(t*Math.PI);
      const tip = len*(1-.42*t*t);
      const drift = (-63+143*t)*width*sweep;
      const col=ink(wash+u+.2*t);
      const d='M'+pt(50,-12)+
        'C'+pt(112,-143*width*offset*sweep)+ ' '+pt(tip+54,-174*width+99*t)+' '+pt(tip,drift)+
        'C'+pt(tip-34,36*width+drift+60*s)+' '+pt(74,123*width-166*t)+' '+pt(50,-12);
      line(d,col,1,j===0 ? .9 : .50);
    }
    end();
  }
  for (let i=0;i<count;++i) {
    group(tilt+i*pitch+pitch*.18);
    const col=ink(wash+i/count+.53);
    const len=181+code(i+count)%30;
    for (let j=0;j<=30;j++) {
      const t=j/30;
      const d='M36,0C'+pt(155,72+t*45)+' '+pt(len+34,-62+113*t)+' '+pt(len*(1-.39*t),-43+50*t)+
        'Q'+pt(99,-53-43*t)+' 36,0';
      line(d,ink(wash+i/count+.48+.15*t),1,.53);
    }
    bead(len,-.20,1.7,col);
    end();
  }
  group(tilt);
  for (let i=0; i<count*2; ++i) {
    group(i*pitch/2);
    const col=ink(i/(2*count)+.05);
    for(let j=0;j<=18;j++){
      const t=j/18;
      line('M14,0C'+pt(68,-52+52*t)+' '+pt(136,-19+38*t)+' '+pt(97,12-5*t)+'Q'+pt(43,57-36*t)+' 14,0',col,.82,.62);
    }
    end();
  }
  end();
  ring(16,'#ffecc5',.9);
  ring(11,'#ffecc5',.54);
  bead(0,0,3,'#ffebbb');
  end();
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" width="18in" height="18in">' +
    '<title>From thought to threshold</title>' + marks.join('') + '</svg>';
}

// Generate only while the print room is open. The image and download share
// one local vector file. The user's text never appears in SVG markup.
const original = 'From thought to threshold';
const samples = ['Sound', 'Motion', 'Code', 'Flow', 'Light'];
let dialog, trigger, activeURL, rendered, timer;

function buildDialog() {
  dialog = document.createElement('dialog');
  dialog.id = 'threshold-dialog';
  dialog.setAttribute('aria-labelledby', 'threshold-title');
  dialog.innerHTML = `
    <button type="button" class="print-close" aria-label="Close print" autofocus>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>
    </button>
    <div class="print-image"><img alt="" width="900" height="900"></div>
    <header>
      <span class="label">Generative print</span>
      <h2 id="threshold-title">From Thought to Threshold</h2>
    </header>
    <div class="print-editor">
      <label for="print-phrase">Type a word or phrase</label>
      <div class="print-line">
        <input id="print-phrase" type="text" maxlength="120" placeholder="Your text" autocomplete="off"
          autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
        <button type="button" class="print-reset" title="Restore the original" aria-label="Restore the original">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6"/></svg>
        </button>
      </div>
      <div class="print-samples" role="group" aria-label="Try a word"></div>
    </div>
    <div class="print-save">
      <a download="from-thought-to-threshold.svg">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
        Download SVG
      </a>
      <span>18 × 18 in</span>
    </div>`;
  document.body.append(dialog);

  const find = selector => dialog.querySelector(selector);
  const input = find('input'), preview = find('img'), save = find('a');
  const words = find('.print-samples');
  function update() {
    clearTimeout(timer);
    const phrase = input.value || original;
    if (phrase === rendered) return;
    const oldURL = activeURL;
    activeURL = URL.createObjectURL(new Blob([score(phrase)], {type:'image/svg+xml'}));
    preview.src = save.href = activeURL;
    if (oldURL) URL.revokeObjectURL(oldURL);
    preview.alt = 'A circular print drawn from “' + phrase + '”. Each dot around the rim marks a character.';
    const slug = phrase.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0,50).replace(/^-|-$/g, '');
    save.download = (slug || 'threshold') + '.svg';
    for (const b of words.children) b.setAttribute('aria-pressed', String(phrase === b.textContent));
    rendered = phrase;
  }

  for (const word of samples) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = word;
    b.onclick = () => { input.value = word; update(); };
    words.append(b);
  }
  input.value = original;
  input.addEventListener('focus', () => {
    if (input.value === original || samples.includes(input.value)) input.select();
  });
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(update, 65);
  });
  // Even a download made immediately after typing uses the latest text.
  save.addEventListener('click', update);
  find('.print-reset').onclick = () => { input.value = original; update(); };
  find('.print-close').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing && e.target === input) input.blur();
  });
  const outside = e => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let outsideStart = false;
  dialog.addEventListener('pointerdown', e => { outsideStart = outside(e); });
  dialog.addEventListener('click', e => {
    if (e.target === dialog && outsideStart && outside(e)) dialog.close();
  });

  // Keep the print in view above a phone's on-screen keyboard.
  const viewport = window.visualViewport;
  function fit() {
    if (!viewport || viewport.scale !== 1) return;
    dialog.style.setProperty('--print-height', viewport.height + 'px');
    dialog.style.setProperty('--print-top', viewport.offsetTop + 'px');
  }
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    viewport?.removeEventListener('resize', fit);
    viewport?.removeEventListener('scroll', fit);
    clearTimeout(timer);
    URL.revokeObjectURL(activeURL);
    preview.removeAttribute('src');
    save.removeAttribute('href');
    activeURL = rendered = null;
    trigger?.focus({preventScroll:true});
  });
  return () => {
    fit();
    update();
    dialog.showModal();
    dialog.scrollTop = 0;
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
  };
}

let show;
window.openThreshold = element => {
  if (dialog?.open) return;
  trigger = element || document.activeElement;
  if (!show) show = buildDialog();
  show();
};
})();
