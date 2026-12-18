// The form's action is the single source of truth, with or without JavaScript.
(()=>{
  const form=document.getElementById('contact-form');
  const button=form.querySelector('button[type="submit"]'),status=document.getElementById('status');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    const data=Object.fromEntries(new FormData(form));
    if(data._honeypot)return;
    for(const k of ['name','email','subject','message'])data[k]=data[k].trim();
    if(!data.name||!data.message||!data.email){status.textContent='Please enter your name, email and a message.';return}
    button.disabled=true;
    status.textContent='Sending…';
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(form.action,{
        method:'POST',
        headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify(data),signal:controller.signal
      });
      if(!response.ok)throw Error('Delivery error');
      form.reset();
      status.textContent='Thanks for writing. Your message was sent.';
    }catch{
      status.textContent='I couldn’t confirm delivery. Your note is still here. Please try again later.';
    }finally{clearTimeout(timer);button.disabled=false}
  };
})();
