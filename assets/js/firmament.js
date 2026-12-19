/* A seeded disc of hot gas and dust. Resizing keeps the same orbital phase.
   Undertone owns its own canvas, interaction handlers and audio context. */
(function () {
  const {min,max,PI,sin,cos,exp,abs,pow,sqrt,floor}=Math;
  const tau=2*PI, clamp=x=>max(0,min(1,x));
  function random(seed) {
    return ()=>{seed=seed*16807%2147483647;return seed/2147483647};
  }

  // One reusable texture for the gas. Density comes from warped value noise.
  function makeGas(c) {
    const side=c.width,ctx=c.getContext('2d');
    const rand=random(384),grid=Float32Array.from({length:65536},()=>rand());
    function noise(x,y) {
      const i=floor(x),j=floor(y);
      let u=x-i,v=y-j; u*=u*(3-2*u);v*=v*(3-2*v);
      const k=(i+j*256)&65535;
      return (1-v)*((1-u)*grid[k]+u*grid[(k+1)&65535])+
             v*((1-u)*grid[(k+256)&65535]+u*grid[(k+257)&65535]);
    }
    function fog(x,y){
      let n=0,amp=.48;
      for(let i=0;i<7;i++){
        n+=amp*(noise(x,y)-.5);
        const xx=1.65*x+1.22*y+3.7;
        y=1.65*y-1.22*x+3.1;x=xx;amp*=.61;
      }
      return n;
    }
    const img=ctx.createImageData(side,side),data=img.data;
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const u=(x+.5)*2/side-1,v=(y+.5)*2/side-1;
      const d=sqrt(u*u+v*v);
      if(d>1)continue;
      const r=sqrt(u*u+v*v*3.3);
      const twist=2.22*exp(-2.7*r);
      const ax=(u*cos(twist)-v*1.8*sin(twist))*4;
      const ay=(u*sin(twist)+v*1.8*cos(twist))*4;
      const a=noise(ax,ay+8)-.5;
      const f=fog(ax+1.8*a+8,ay-.65*a-3);
      const g=fog(ax*1.72-.4*f,ay*1.9+f*2.2+11);
      const fade=clamp((1-d)*2.6)**2;
      const wisps=pow(clamp(.46+1.2*f+.5*g),2.15);
      const cloud=wisps*exp(-1.95*r)*fade;
      const disc=exp(-abs(v+u*u*.06+f*.08)*11.5-2.55*abs(u))*fade;
      const glow=exp(-r*4.5)*(.46+wisps)*fade;
      const soot=clamp(.35+g*2+f);
      const lit=disc*(.14+wisps)*(.18+soot);
      const k=4*(x+y*side);
      // Leave room for the hot material to add light at the center.
      const falloff=.5+.5*clamp(r*3.8);
      data[k]=cloud*105+lit*205+glow*84;
      data[k+1]=cloud*137+lit*134+glow*63;
      data[k+2]=cloud*152+lit*74+glow*51;
      // Convert additive light into a transparent texture without black borders.
      const alpha=max(data[k],data[k+1],data[k+2]);
      if(alpha){
        for(let j=k;j<k+3;j++)data[j]=255*data[j]/alpha;
        data[k+3]=alpha*falloff;
      }
    }
    ctx.putImageData(img,0,0);
    return c;
  }
  const particles = (function(){
    const rand=random(4807),bell=()=>rand()+rand()+rand()-1.5;
    return Array.from({length:2220},(_,i)=>({
      phase:rand(),arm:i%3*tau/3+bell()*(i%3===0?2.6:.69),speed:.81+rand()*.39,
      tilt:bell(),dz:bell(),size:.42+rand()**4*1.09,alpha:.26+.74*rand()
    }));
  })();
  // A small gradient table avoids sharp colour changes across orbital bands.
  const palette = (function(){
    const stops=[[255,242,189],[255,178,94],[255,115,53],[255,171,104],
                 [242,198,147],[226,211,184],[198,220,228]];
    return Array.from({length:96},(_,n)=>{
      const f=n/16,i=floor(f);
      const rgb=stops[i].map((k,j)=>Math.round(k+(stops[i+1][j]-k)*(f-i)));
      return 'rgb('+rgb.join(',')+')';
    });
  })();
  function halo(ctx,r,alpha){
    const color=ctx.createRadialGradient(0,0,0,0,0,r);
    color.addColorStop(0,'#fffbee');color.addColorStop(.066,'#fff2dbe6');
    color.addColorStop(.22,'#ffbd71a6');color.addColorStop(.5,'#ff69302e');
    color.addColorStop(1,'#da3d1100');ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.fillRect(-r,-r,r*2,r*2);
  }
  function cloud(ctx,gas,x,y,R,angle,strength){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=.55*strength;
    ctx.drawImage(gas,-R,-R,R*2,R*2);
    ctx.rotate(1.05);ctx.scale(-1,.8);
    ctx.globalAlpha=.42*strength;
    ctx.drawImage(gas,-1.25*R,-.78*R,1.8*R,1.64*R);
    ctx.restore();
  }
  // Rarefied gas has no compact core. Most of this layer can be painted once.
  function wisps(ctx,x,y,R,angle,t,strength,count,seed){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#c5deeb';
    for(let i=0;i<count;i++){
      const p=particles[i];
      const r=1-(p.phase+t*.011*p.speed+seed)%1;
      const a=p.arm+seed+t*.033+.8/(r+.25);
      const dx=R*(cos(a)*r+p.tilt*.31);
      const dy=R*(sin(a)*r*.49+p.dz*(.18+.24*r));
      const size=p.size*(.92-.11*r);
      ctx.globalAlpha=strength*p.alpha*clamp((1-r)*3)*clamp(r*7);
      ctx.fillRect(dx,dy,size,size);
    }
    ctx.restore();
  }
  function disk(ctx,gas,x,y,R,angle,t,close,count){
    const orbit=angle+.032*sin(.18*t),c=cos(orbit),s=sin(orbit);
    // White sparks heat the inner disk. Two slower, irregular waves of infall
    // change its brightness without abrupt flashes or a looping pulse.
    const tilt=.376+.024*sin(t*.14);
    const surge=(.5+.5*sin(1.69*t+sin(.85*t)))*(.62+.38*sin(2.19*t+.46));
    const glow=.74+.25*surge, scale=min(1,R/190+.39);
    ctx.save();ctx.translate(x,y);ctx.rotate(orbit);
    ctx.globalCompositeOperation='lighter';
    ctx.save();ctx.scale(1,tilt*2.3+.24);
    ctx.globalAlpha=close?.8:.59;
    ctx.drawImage(gas,-R,-R,R*2,R*2);
    ctx.rotate(.34+.073*sin(t*.22));
    ctx.globalAlpha=close?.36:.29;
    ctx.drawImage(gas,-.86*R,-.86*R,1.72*R,1.72*R);
    ctx.restore();
    ctx.save();ctx.scale(1,tilt*.8);halo(ctx,R*.59,glow*.57);ctx.restore();
    // Radius shrinks with age. The integrated Kepler-like angular speed
    // scales as (r + softening)^-1.5. Fade both ends of each orbit.
    const drift=t*.19;
    // Project the disc explicitly so the common path needs only axis-aligned fills.
    ctx.save();ctx.rotate(-orbit);
    for(let i=0;i<count;i++) {
      const p=particles[i];
      const r=1-(p.phase+t*.036*p.speed)%1;
      const inner=1/sqrt(r+.035),heat=clamp((.43-r)*2.85);
      const a=p.arm+drift+(2.66+p.speed*.71)*(inner-.98);
      const v=sin(a),u=cos(a);
      const dx=(u+.11*p.tilt)*r,dy=v*r*tilt+p.dz*(.048+.36*r)*r;
      const sx=(dx*c-dy*s)*R,sy=(dy*c+dx*s)*R;
      const fade=clamp((1-r)*4)*clamp(r*25);
      const bright=.46+.25*(1-r)+.16*v+heat*(.32+.27*surge);
      const alpha=fade*p.alpha*bright;
      ctx.fillStyle=palette[min(95,floor(r*(184-18*surge)))];
      const size=scale*p.size*(1.09-.25*r);
      ctx.globalAlpha=min(1,alpha);
      if(size>1.3){ctx.beginPath();ctx.arc(sx+size*.5,sy+size*.5,size*.51,0,tau);ctx.fill()}
      else ctx.fillRect(sx,sy,size,size);
      // Arclets trace only the fastest grains, an approximation of motion blur.
      if(r<.32 && p.size>.86){
        const length=R*r*(.178+.06*p.speed*inner*inner*inner)*.071;
        const dx=length*(v*c+u*tilt*s),dy=length*(v*s-u*tilt*c);
        ctx.globalAlpha=alpha*.39*heat;
        ctx.fillRect(sx+dx*.41,sy+dy*.41,size,size);
        ctx.globalAlpha=alpha*.17*heat;
        ctx.fillRect(sx+dx*.82,sy+dy*.82,size,size);
      }
    }
    ctx.restore();
    // Hot knots orbit just above the dust. Two narrow jets shed material
    // perpendicular to the rotating disk, falling off before the field edge.
    for(let i=0;i<3;i++){
      const a=t*(1.7+i*.42)+i*1.86;
      const r=R*(.23-i*.053+.012*sin(t+i));
      ctx.save();ctx.translate(r*cos(a),r*tilt*sin(a));ctx.scale(1,.58);
      halo(ctx,.083*R,.21+.21*sin(a+.5));ctx.restore();
    }
    for(let i=0;i<(close?174:84);i++){
      const p=particles[i],dir=i%2?1:-1;
      const q=(p.phase+t*.49*p.speed)%1;
      const z=q*(.42+.14*p.alpha);
      const dx=z*(.105*p.tilt+.036*sin(q*8-t*1.3));
      ctx.globalAlpha=p.alpha*.87*(1-q)*(1-q)*clamp(q*9);
      ctx.fillStyle=i%3===0?'#bedfff':'#ffe3b8';
      const size=scale*p.size*.98;
      ctx.fillRect(R*dx,R*z*dir,size,size);
    }
    ctx.save();ctx.scale(.086,1);halo(ctx,R*.54,.4*glow);ctx.restore();
    halo(ctx,.175*R,.53*glow);
    halo(ctx,.084*R,glow);
    ctx.save();ctx.scale(1,.083);halo(ctx,.45*R,.68*glow);ctx.restore();
    ctx.globalAlpha=1;ctx.fillStyle='#fffbec';
    ctx.beginPath();ctx.arc(0,0,R*(.012+.005*surge),0,tau);ctx.fill();
    ctx.restore();
  }
  function makeField(ctx,gas,kind,w,h,backdrop){
    if(kind==='close')return t=>disk(ctx,gas,w*.5,h*.52,min(w*.52,h*.8),-.37,t,true,w>260?2210:755);
    const hub=kind==='links',compact=w<770,rand=random(9062);
    const stars=Array.from({length:min(1400,floor(w*h/1150))},
      ()=>[rand()*w,rand()*h,.3+rand()**4*1.1,rand()*.44+.11]);
    const r=min(h*.48,w*.34);
    const left=[w*(compact?.018:hub?.117:.046),h*.289,r*1.16,-.53];
    const right=[w*(compact?.982:hub?.894:.955),h*.774,r*1.64,-.91];
    function paintSky(g) {
      g.fillStyle='#ccdae3';
      for(const p of stars){g.globalAlpha=p[3];g.fillRect(p[0],p[1],p[2],p[2])}
      g.globalAlpha=1;
      cloud(g,gas,...left,hub?.4:.27);
      cloud(g,gas,...right,hub?.37:.25);
    }
    if(backdrop)paintSky(backdrop);
    return t=>{
      if(!backdrop)paintSky(ctx);
      const opacity=hub?.42:.33;
      wisps(ctx,...left,t,opacity,compact?155:410,.4);
      wisps(ctx,...right,t,opacity,compact?220:560,.1);
      if(hub)disk(ctx,gas,w*(compact?.858:.84),min(h*.1,compact?68:135),
                  min(w*.317,h*.358,346),-.48,t,false,compact?595:1290);
    };
  }
  if(typeof document==='undefined'){module.exports={makeGas,makeField};return}
  const night=document.querySelector('.night canvas');
  if(!night)return;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const sky=document.getElementById('sky');
  const layer=document.createElement('canvas');
  layer.width=layer.height=window.innerWidth<770?214:288;
  let age=0,last=0,request=0,gas;
  const views=[];
  const stopped=()=>reduced.matches||document.hidden||sky?.classList.contains('still');
  function paint(v){
    if(!v.visible||!v.render)return;
    v.ctx.clearRect(0,0,v.w,v.h);v.render(age);
  }
  function size(v){
    const w=v.node.clientWidth,h=v.node.clientHeight;
    if(w===v.w&&h===v.h&&v.render)return;
    v.w=w;v.h=h;
    if(!v.w||!v.h){v.render=null;return}
    const dpi=min(window.devicePixelRatio||1,v.kind==='close'?2:1.45,2080/max(v.w,v.h));
    for(const ctx of [v.ctx,v.backdrop]){
      if(!ctx)continue;
      ctx.canvas.width=Math.round(v.w*dpi);ctx.canvas.height=Math.round(v.h*dpi);
      ctx.setTransform(ctx.canvas.width/v.w,0,0,ctx.canvas.height/v.h,0,0);
    }
    v.render=makeField(v.ctx,gas,v.kind,v.w,v.h,v.backdrop);paint(v);
  }
  function tick(now){
    request=0;if(stopped())return;
    age+=min(.06,max(0,now-last)/1000);last=now;
    for(const v of views)if(v.visible&&now>=v.next-1){
      paint(v);
      // Keep cadence through fractional refresh intervals. Skip missed frames.
      v.next=max(v.next+v.interval,now+v.interval*.5);
    }
    if(views.some(v=>v.visible))request=requestAnimationFrame(tick);
  }
  function resume(){
    if(request)cancelAnimationFrame(request);
    last=performance.now();for(const v of views)v.next=last;
    request=stopped()?0:requestAnimationFrame(tick);
  }
  function mount(node,kind){
    const ctx=node?.getContext('2d');if(!ctx)return;
    let backdrop;
    if(node===night){
      const plate=document.createElement('canvas');
      backdrop=plate.getContext('2d');if(backdrop)night.before(plate);
    }
    const v={node,ctx,kind,backdrop,visible:true,next:0,interval:1000/(kind==='sky'?24:60)};
    views.push(v);size(v);
    if('ResizeObserver' in window)new ResizeObserver(()=>size(v)).observe(node);
    else addEventListener('resize',()=>size(v));
    if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{
      v.visible=e.isIntersecting;if(v.visible)paint(v);resume();
    }).observe(node);
  }
  function setup(){
    gas=makeGas(layer);
    mount(night,sky?'sky':'links');
    mount(document.getElementById('tracer'),'close');
    reduced.addEventListener?.('change',resume);
    document.addEventListener('visibilitychange',resume);
    if(sky)new MutationObserver(resume).observe(sky,{attributes:true,attributeFilter:['class']});
    resume();
  }
  if('requestIdleCallback' in window)window.requestIdleCallback(setup,{timeout:650});
  else setTimeout(setup,40);
})();
