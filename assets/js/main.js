(()=>{
 const id=s=>document.getElementById(s);
 const {pieces}=window.STUDIO;
 const sections=p=>(p.sections||[p.section]).map(x=>x==='projects'?'lab':x);
 const tags=p=>p.tags||[];
 const names={all:'All',lab:'Lab',art:'Art',scribbles:'Scribbles'};
 const tabs=id('kinds'),work=id('work'),pane=id('filters'),trigger=id('filter');
 const el=(tag,text,cls)=>{
   const e=document.createElement(tag);if(text)e.textContent=text;
   if(cls)e.className=cls;return e;
 };
 const link=(label,url,cls)=>{
    const a=el('a',label,cls);a.href=url;
    if(!url.startsWith('#')){a.target='_blank';a.rel='noopener noreferrer'}
    return a;
 };
 function editionButton(label,cls){
    const b=el('button',label,cls);
    b.type='button';b.setAttribute('aria-haspopup','dialog');
    b.onclick=()=>window.openThreshold(b);
    return b;
 }
 const menu=id('menu');
 function showMenu(open){menu.setAttribute('aria-expanded',String(open));id('main-nav').classList.toggle('show',open);menu.textContent=open?'Close':'Menu'}
 menu.onclick=()=>showMenu(menu.getAttribute('aria-expanded')!=='true');
 id('main-nav').addEventListener('click',()=>showMenu(false));
 document.addEventListener('keydown',e=>{
   if(e.key!=='Escape')return;
   if(menu.getAttribute('aria-expanded')==='true'){showMenu(false);menu.focus()}
   else if(!pane.hidden){openFilters(false);trigger.focus()}
 });
 document.addEventListener('click',e=>{if(!e.target.closest('.mast'))showMenu(false)});
 const available=Object.keys(names).filter(k=>k==='all'||pieces.some(p=>sections(p).includes(k)));
 document.querySelectorAll('[data-nav]').forEach(a=>{a.hidden=!available.includes(a.dataset.nav)});
 if(!pieces.length)id('index').hidden=true;
 for(const k of available){
   const a=link('', '#'+k);
   a.innerHTML='<svg aria-hidden="true"><use href="#'+k+'-icon"/></svg>';
   a.append(names[k]);tabs.append(a);
 }
 let current='all',selected=null,chosen=new Set();
 function openFilters(open){
   pane.hidden=!open;
   trigger.setAttribute('aria-expanded',String(open));
 }
 trigger.onclick=()=>openFilters(pane.hidden);
 const results=()=>pieces.filter(p=>current==='all'||sections(p).includes(current));
 function pick(tag,scroll){
    if(chosen.has(tag))chosen.delete(tag);else chosen.add(tag);
    openFilters(true);display();
    if(scroll)id('index').scrollIntoView({block:'start'});
    const focus=[...id('facets').children].find(b=>b.textContent===tag);
    if(focus)focus.focus({preventScroll:true});
 }
 function chip(tag,scroll=false){
   let button=el('button',tag,'tag');
   button.type='button';button.setAttribute('aria-pressed',String(chosen.has(tag)));
   button.onclick=()=>pick(tag,scroll);return button;
 }
 function reset(){chosen.clear();display()}
 id('reset').onclick=reset;
 function display(){
   const entries=results();
   const terms=[...new Set(entries.flatMap(tags))].sort();
   work.replaceChildren();
   work.classList.toggle('reader',Boolean(selected));
   for(const a of tabs.children){
     if(a.hash==='#'+current)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
   }
   trigger.hidden=!!selected||!terms.length;
   if(trigger.hidden)openFilters(false);
   trigger.querySelector('span').textContent=chosen.size?'Filter ('+chosen.size+')':'Filter';
   trigger.classList.toggle('active',chosen.size>0);
   id('facets').replaceChildren(...terms.map(tag=>chip(tag)));
   id('reset').disabled=!chosen.size;
   const shown=selected?[selected]:entries.filter(p=>[...chosen].every(tag=>tags(p).includes(tag)));
   id('result').textContent=shown.length+' '+(shown.length===1?'entry':'entries');
   if(!shown.length){
     const box=el('div',null,'not-found');
     const clear=el('button','Clear filters','underline');clear.onclick=reset;
     box.append(el('p','No work matches that combination.'),clear);work.append(box);
   }
   for(const piece of shown){
     const article=el('article',null,'entry');
     article.dataset.piece=piece.id;
     if(piece.image&&!selected){
       const dest=piece.url||piece.github||(piece.body?'#read/'+piece.id:null);
       const isPrint=piece.interactive==='threshold';
       const fig=isPrint?editionButton('','plate'):dest?link('',dest,'plate'):el('div',null,'plate');
       if(dest||isPrint)fig.setAttribute('aria-label',piece.name+(piece.privateRepo?' · Private repository':''));
       if(dest||isPrint)fig.tabIndex=-1;
       if(piece.download)fig.download=piece.download;
       const image=el('img');image.src=piece.image;image.alt=piece.alt||'';image.loading='lazy';
       if(piece.fit==='contain'||piece.kind==='Generative print')fig.classList.add('fit');
       fig.append(image);article.append(fig);
     }else article.classList.add('text');
     const body=el('div',null,'body');
     body.append(el('span',piece.kind,'label'),el('h2',piece.name));
     const actions=el('div',null,'actions');
     if(piece.description)body.append(el('p',piece.description));
     if(!selected&&tags(piece).length){
        const terms=el('div',null,'tags');terms.append(...tags(piece).map(t=>chip(t,true)));body.append(terms);
     }
     if(piece.body){
       if(selected){
          article.classList.add('reading');
          for(const p of piece.body.trim().split(/\n\n+/))body.append(el('p',p,piece.verse?'poem':'prose'));
          body.append(link('All '+names[current].toLowerCase(),'#'+current,'underline'));
       }else actions.append(link('Read','#read/'+piece.id,'underline'));
     }
     if(piece.audio||piece.video){
        const player=el(piece.audio?'audio':'video');player.controls=true;player.preload='none';
        player.src=piece.audio||piece.video;if(piece.video){player.playsInline=true;if(piece.image)player.poster=piece.image}
        player.addEventListener('play',()=>{if(id('sound').getAttribute('aria-pressed')==='true')id('sound').click()});
        body.append(player);
     }
     if(piece.interactive==='threshold'){
       const b=editionButton(piece.action||'Open print','edition-action');
       b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="3.6"/></svg>');
       actions.append(b);
     }
     if(piece.url){
       const a=link(piece.action||'Open',piece.url,'underline');
       if(piece.download)a.download=piece.download;
       if(piece.url.startsWith('https:')){a.classList.add('external');a.setAttribute('aria-label',piece.name+' · '+(piece.action||'Open'))}
       actions.append(a);
     }
     if(piece.github){
        const a=link('',piece.github,'repo');
        a.innerHTML='<svg aria-hidden="true"><use href="#git"/></svg>';a.append('GitHub');
        actions.append(a);
        if(piece.privateRepo)actions.append(el('span','Private repository','private'));
     }
     if(actions.children.length)body.append(actions);
     article.append(body);work.append(article);
   }
 }
 function route(){
   const hash=location.hash==='#projects'?'lab':location.hash.slice(1);
   const piece=hash.startsWith('read/')&&pieces.find(p=>p.id===hash.slice(5)&&p.body);
   if(available.includes(hash)||piece||hash==='index'){
     current=piece?sections(piece)[0]:hash==='index'?'all':hash;
     selected=piece||null;chosen.clear();openFilters(false);display();
     id('index').scrollIntoView({block:'start'});
     if(piece){const heading=work.querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true})}
   }else if(!work.children.length)display();
   document.title=piece?piece.name+' · Dylan Michael Todd':'Dylan Michael Todd';
 }
 addEventListener('hashchange',route);
 document.addEventListener('click',e=>{
   const a=e.target.closest('a');
   if(a && a.getAttribute('href')===location.hash && available.includes(location.hash.slice(1))){e.preventDefault();route()}
 });
 route();
})();
