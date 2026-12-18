/* UNDERTONE
   The scene selects a spatial curve and palette. The frequency analysis
   responds to the actual audio mix, including the overlap between loops. */
(()=>{
  const $=id=>document.getElementById(id);
  const canvas=$('lights'),stage=canvas.parentElement,pause=$('pause'),sound=$('sound'),cycle=$('cycle');
  const tabs=[...document.querySelectorAll('.weather button')];
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const names=Undertone.names;
  const trace=Undertone.make(innerWidth<800);
  const state={bass:.12,mid:.26,high:.12,level:.45,hit:0};
  const weights=[1,0,0,0,0], target=[1,0,0,0,0],initial=[...weights];
  const accents=['#95ddff','#aff5ae','#ffcb84','#ffa38a','#e5b38e'];
  let mode=0, mixStart=-1, mixDuration=2.8, elapsed=0;
  let paused=media.matches,auto=!paused,visible=true,ready=false,render,stopped=false;
  let time=.45,now=0,last=0,raf,tx=0,ty=0,x=0,y=0;
  const clamp=v=>Math.min(1,Math.max(0,v));
  const curves=[new Float32Array(80),new Float32Array(80)];
  for(let i=0;i<80;i++){
    curves[0][i]=Math.sin(i/79*Math.PI*.5);
    curves[1][i]=Math.cos(i/79*Math.PI*.5);
  }
  // The compressed stereo waveforms load only on demand. The script format
  // also supports opening index.html directly from local disk.
  let ac,analyser,master,fft,signal,request,active,version=0,enabled=false;
  const buffers=new Map(),voices=new Set();
  function loadSounds(){
    if(window.UNDERTONE_AUDIO)return Promise.resolve();
    if(!request)request=new Promise((resolve,reject)=>{
      const js=document.createElement('script');js.src='assets/audio/scenes.js';
      js.onload=resolve;js.onerror=()=>{request=null;reject(Error('Audio unavailable'))};document.head.append(js);
    });
    return request;
  }
  function decode(key){
    if(!buffers.has(key)){
      let bytes=Uint8Array.from(atob(window.UNDERTONE_AUDIO[key]),c=>c.charCodeAt(0));
      buffers.set(key,ac.decodeAudioData(bytes.buffer).catch(err=>{buffers.delete(key);throw err}));
    }
    return buffers.get(key);
  }
  function retire(channel,seconds){
    if(!channel)return;
    const t=ac.currentTime,g=channel.gain.gain;
    const amount=clamp((t-channel.start)/channel.fade);
    g.cancelScheduledValues(0);
    g.setValueAtTime(Math.sin(amount*Math.PI*.5),t);
    if(amount>.999)g.setValueCurveAtTime(curves[1],t+.001,seconds);
    else g.linearRampToValueAtTime(0,t+seconds);
    channel.source.stop(t+seconds+.05);
  }
  function disableAudio(message){
    version++;enabled=false;retire(active,.26);active=null;
    // A mute during a transition must also silence the outgoing track.
    if(master)master.gain.setTargetAtTime(0,ac.currentTime,.055);
    for(const voice of voices)voice.stop(ac.currentTime+.32);
    sound.querySelector('span').textContent='Sound off';sound.setAttribute('aria-pressed','false');
    $('audio-status').textContent=message||'';
  }
  async function startAudio(next,fade){
    const token=++version;
    try{
      if(!ac){
        ac=new (window.AudioContext||window.webkitAudioContext)();
        analyser=ac.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.48;
        fft=new Float32Array(analyser.frequencyBinCount);signal=new Float32Array(analyser.fftSize);
        master=ac.createGain();master.gain.value=.91;analyser.connect(master).connect(ac.destination);
      }
      if(!active)sound.querySelector('span').textContent='Loading…';
      await Promise.all([ac.resume(),loadSounds()]);
      const buffer=await decode(names[next]);
      if(!enabled||token!==version)return;
      let source=ac.createBufferSource(),gain=ac.createGain();
      source.loop=true;source.buffer=buffer;source.connect(gain).connect(analyser);
      voices.add(source);
      source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect()};
      master.gain.setTargetAtTime(.91,ac.currentTime,.08);
      const t=ac.currentTime;
      gain.gain.setValueCurveAtTime(curves[0],t,fade);
      source.start(t);retire(active,fade);active={source,gain,start:t,fade};
      elapsed=0;
      sound.querySelector('span').textContent='Sound on';sound.setAttribute('aria-pressed','true');
      $('audio-status').textContent='';
    }catch(e){if(token===version)disableAudio('Sound could not start. Try again in a full browser.')}
  }
  sound.onclick=()=>{
    if(enabled){disableAudio();return}
    enabled=true;startAudio(mode,.8);
  };
  // Soft floors and upper limits derived from the quiet and loud passages
  // of the five stereo loops. Units are thousandths of linear amplitude.
  // Order within each pair is RMS, low, mid and high frequency energy.
  const ranges=[
    [[7,1.7,2,.55], [77,20,17,5.5]],
    [[13,1,3.4,1.6], [49,9,13,9.5]],
    [[8,.6,2.8,1.75], [104,35,12,3.5]],
    [[14,2.8,2.7,.9], [64,20,13,6.3]],
    [[13,2.3,3.5,.75], [62,14,17,5.1]]
  ];
  function normalize(value,band){
    let floor=0,top=0;
    for(let i=0;i<5;i++){
      floor+=weights[i]*ranges[i][0][band];
      top+=weights[i]*ranges[i][1][band];
    }
    return clamp((value*1000-floor)/(top-floor));
  }
  let slow=.018,air=.002,peakTime=-5,pulse=0;
  function readAudio(dt){
    let low=.24,mid=.29,high=.21,level=.42;
    if(enabled&&active){
      analyser.getFloatTimeDomainData(signal);
      let sum=0;
      for(let i=0;i<signal.length;i++)sum+=signal[i]*signal[i];
      const rms=Math.sqrt(sum/signal.length);
      analyser.getFloatFrequencyData(fft);
      const energy=(lo,hi)=>{
        let power=0;
        for(let i=Math.ceil(lo*analyser.fftSize/ac.sampleRate);i<Math.min(fft.length,hi*analyser.fftSize/ac.sampleRate);i++){
          power+=10**(fft[i]*.1);
        }
        return Math.sqrt(power);
      };
      const treble=energy(2100,9000);
      low=normalize(energy(28,210),1);
      mid=normalize(energy(210,2100),2);
      high=normalize(treble,3);
      level=normalize(rms,0);
      // Quiet, sharp bird calls and crackles can be lost in the total level.
      // Detect their onsets independently from the slower full-band envelope.
      const onset=Math.max(rms/(slow+.0015),treble/(air+.00035));
      if(now-peakTime>.54&&onset>1.4){
        pulse=clamp((onset-1.14)*1.27);peakTime=now;
      }
      slow+=(rms-slow)*(1-Math.exp(-dt*2.3));
      air+=(treble-air)*(1-Math.exp(-dt*3.8));
    }
    // Fast attacks, softer releases. All dampers run on time rather than frames.
    const ease=(a,b,hz)=>a+(b-a)*(1-Math.exp(-dt*hz*(b>a?1:.55)));
    state.level=ease(state.level,level,9);
    state.bass=ease(state.bass,low,6);
    state.mid=ease(state.mid,mid,8);
    state.high=ease(state.high,high,10);
    state.hit=ease(state.hit,pulse,28);
    pulse*=Math.exp(-dt*4.7);
  }
  function updateUI(){
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===mode)));
    $('sky').style.setProperty('--accent',accents[mode]);
    $('place').textContent=tabs[mode].title;
    cycle.setAttribute('aria-pressed',String(auto));
    cycle.title=auto?'Keep this soundscape':'Cycle through soundscapes';
    cycle.querySelector('span').textContent=auto?'Auto':'Hold';
    cycle.setAttribute('aria-label',auto?'Auto':'Hold');
    pause.title=paused?'Play motion':'Pause motion';pause.setAttribute('aria-label',pause.title);
    pause.classList.toggle('paused',paused);$('sky').classList.toggle('still',paused);
  }
  function select(i,automatic=false){
    elapsed=0;
    if(i===mode)return;
    mode=i;mixStart=now;mixDuration=automatic?3.3:1.65;
    for(let j=0;j<5;j++){initial[j]=weights[j];target[j]=+(i===j)}
    if(paused||!visible){weights.splice(0,5,...target);mixStart=-1}
    if(enabled)startAudio(i,mixDuration);
    updateUI();
    if(paused&&visible)paint();
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>select(i));
  cycle.onclick=()=>{auto=!auto;elapsed=0;updateUI()};
  // Canvas fallback uses the same sampled curves if WebGL is unavailable.
  function fallback(){
    let panel=document.createElement('canvas');panel.className='backup';
    stage.append(panel);
    const ctx=panel.getContext('2d');
    return ({data,lineEnd,count,segments})=>{
      if(panel.width!==canvas.width){panel.width=canvas.width;panel.height=canvas.height}
      const z=panel.width/1320;
      ctx.setTransform(z,0,0,z,panel.width/2,panel.height/2);
      ctx.globalCompositeOperation='source-over';ctx.fillStyle='#08080d';ctx.fillRect(-662,-348,1324,696);
      ctx.globalCompositeOperation='lighter';
      const col=(i,f)=>'rgb('+[3,4,5].map(j=>Math.floor(Math.min(255,data[6*i+j]*255*f))).join(',')+')';
      for(let i=0;i<lineEnd;i+=segments){
        ctx.lineWidth=1.1;
        for(let k=0;k<segments-1;k+=14){
          ctx.strokeStyle=col(i+k+7,1.45);ctx.beginPath();
          for(let j=i+k;j<=i+k+14;j++)ctx.lineTo(data[j*6],data[j*6+1]);
          ctx.stroke();
        }
      }
      for(let i=lineEnd;i<count;i+=i<count-1100?4:1){
        const x=data[i*6],y=data[i*6+1],r=data[i*6+2]*.46;
        if(r<5){ctx.fillStyle=col(i,.83);ctx.fillRect(x,y,r,r)}
        else{const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,col(i,1));grad.addColorStop(1,'transparent');ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r)}
      }
    };
  }
  let software=false;
  function paint(){
    if(!ready){
      render=Undertone.setupGL(canvas);
      if(!render){software=true;render=fallback()}
      ready=true;
    }
    render(trace(time,weights,state,x,y,gesture));
    if(!software)canvas.classList.add('on');
  }
  function fit(){
    canvas.width=Math.min(innerWidth<760?1080:1710,Math.max(495,Math.round(canvas.clientWidth*Math.min(1.75,window.devicePixelRatio||1))));
    canvas.height=Math.round(canvas.width*520/990);
    if(ready)paint();
  }
  function tick(ms){
    raf=0;
    if(stopped||document.hidden||(!visible&&!enabled))return;
    const seconds=(ms-last)/1000;
    if(seconds<(visible?(software?.039:.015):.12)){raf=requestAnimationFrame(tick);return}
    last=ms;
    const dt=Math.min(seconds,.16);now+=seconds;elapsed+=seconds;
    if(auto&&(!paused||enabled)&&elapsed>20)select((mode+1)%5,true);
    if(!paused&&visible){
      if(mixStart>=0){
        const s=clamp((now-mixStart)/mixDuration),f=s*s*(3-2*s);
        for(let i=0;i<5;i++)weights[i]=initial[i]*(1-f)+target[i]*f;
        if(s===1)mixStart=-1;
      }
      readAudio(dt);
      drift(dt);
      const speed=.46+weights[1]*.11+weights[2]*.31+weights[3]*.47-weights[4]*.19;
      time+=dt*speed*(.68+.47*state.level+.44*state.high+.14*state.mid+.48*state.hit+.23*gesture.drive);
      paint();
    }
    if((!paused&&visible)||enabled)raf=requestAnimationFrame(tick);
  }
  function run(){
    if(raf)cancelAnimationFrame(raf);
    last=performance.now();raf=requestAnimationFrame(tick);
  }
  pause.onclick=()=>{paused=!paused;if(paused)release();updateUI();run()};
  sound.addEventListener('click',run);
  // Sample the hand in drawing coordinates. No pointer capture or cancellation
  // of native gestures, so a swipe can still scroll the page.
  const sky=$('sky');
  const gesture={wake:Array.from({length:16},()=>({x:0,y:0})),strength:0,drive:0};
  let held=false,linger=0,idle=0,handX=0,handY=0;
  function drift(dt){
    linger=Math.max(0,linger-dt);
    idle+=dt;
    if(idle>1.8)held=false;
    const engaged=held||linger>0;
    const damp=1-Math.exp(-3.4*dt);
    x+=((engaged?tx:0)-x)*damp;y+=((engaged?ty:0)-y)*damp;
    gesture.strength+=((engaged?1:0)-gesture.strength)*(1-Math.exp(-dt*(engaged?17:4.8)));
    const tip=gesture.wake[0];
    const drive=clamp(Math.hypot(tip.x-handX,tip.y-handY)/48);
    gesture.drive+=((engaged?drive:0)-gesture.drive)*(1-Math.exp(-dt*8));
    // Keep a consistent delay between trail samples at different frame rates.
    const follow=dt/(dt+.026);
    let u=handX,v=handY;
    for(const p of gesture.wake){
      p.x+=(u-p.x)*follow;p.y+=(v-p.y)*follow;u=p.x;v=p.y;
    }
  }
  function release(){held=false;linger=0}
  function steer(e){
    if(paused||!visible||!e.isPrimary)return;
    if(e.target.closest('.transport')){release();return}
    const box=stage.getBoundingClientRect();
    if(!box.width||!box.height)return;
    tx=(e.clientX-box.left)/box.width*2-1;ty=(e.clientY-box.top)/box.height*2-1;
    if(Math.abs(tx)>1||Math.abs(ty)>1){release();return}
    handX=tx*660;handY=ty*346.667;
    if(!held&&gesture.strength<.08){
      for(const p of gesture.wake){p.x=handX;p.y=handY}
    }
    held=true;idle=0;
    if(e.type==='pointerdown'){gesture.drive=1;linger=.27}
  }
  sky.addEventListener('pointermove',steer,{passive:true});
  sky.addEventListener('pointerdown',steer,{passive:true});
  sky.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')held=false},{passive:true});
  sky.addEventListener('pointerleave',()=>{held=false},{passive:true});
  sky.addEventListener('pointercancel',release,{passive:true});
  addEventListener('blur',release);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stopped=true;canvas.classList.remove('on')});
  canvas.addEventListener('webglcontextrestored',()=>{stopped=ready=false;run()});
  if('IntersectionObserver' in window)new IntersectionObserver(([event])=>{visible=event.isIntersecting;if(!visible)release();if(visible&&paused&&ready)paint();run()}).observe(stage);
  if(media.addEventListener)media.addEventListener('change',e=>{paused=e.matches;if(paused)release();auto=!paused;updateUI();run()});
  addEventListener('resize',fit);
  addEventListener('pagehide',()=>{if(enabled)disableAudio()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&enabled)disableAudio();run()});
  fit();updateUI();if(!paused)paint();run();
})();
