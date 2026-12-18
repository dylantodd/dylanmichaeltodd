/* Draw a persistent star field once per size. Move the layer with CSS.
   Only the small contact drawing needs a frame loop. */
(()=>{
 const {cos,sin,PI,pow,abs,min,max}=Math, tau=2*PI;
 const sky=document.querySelector('.night canvas'),media=matchMedia('(prefers-reduced-motion:reduce)');
 const field=sky.getContext('2d'); if(!field)return;
 function star(ctx,x,y,size,light,strength,flare=0){
   ctx.globalAlpha=strength;
   const fill=ctx.createRadialGradient(x,y,0,x,y,size);
   fill.addColorStop(0,'#fff');fill.addColorStop(.09,light+'ee');fill.addColorStop(.27,light+'5a');fill.addColorStop(1,light+'00');
   ctx.fillStyle=fill;ctx.fillRect(x-size,y-size,size*2,size*2);
   if(flare){
      ctx.fillStyle=light;ctx.beginPath();
      ctx.moveTo(x-size,y);ctx.quadraticCurveTo(x,y,x,y-1.42*size);ctx.quadraticCurveTo(x,y,x+size,y);
      ctx.quadraticCurveTo(x,y,x,y+size*1.42);ctx.quadraticCurveTo(x,y,x-size,y);ctx.fill();
   }
 }
 function size(node,ctx){
   const w=node.clientWidth,h=node.clientHeight,d=min(1.75,window.devicePixelRatio||1,2480/max(w,h));
   node.width=Math.round(w*d);node.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);return [w,h];
 }
 function night(){
   const [w,h]=size(sky,field),ctx=field;
   let seed=1237;
   const r=()=>{seed=seed*16807%2147483647;return seed/2147483647};
   const colors=['#99ddfb','#d0bfff','#ffd19a','#91ede3','#768de6'];
   ctx.globalCompositeOperation='lighter';
   const capacity=min(5500,Math.round(w*h/312));
   for(let j=0;j<capacity;j++){
     let x=r()*w,y=r()*h;
     if(j%2===0)x=w*(.51+.49*cos(3.3*y/h+.54)+.16*(r()+r()+r()-1.5));
     const col=colors[j%5],intensity=.15+.54*abs(2*x/w-1);
     const a=pow(r(),5),s=.3+1.02*a;
     if(j%143===0)star(ctx,x,y,3+r()*7,col,intensity,j%3===0);
     else{ctx.globalAlpha=(.14+a*.8)*intensity;ctx.fillStyle=col;ctx.fillRect(x,y,s,s)}
   }
   // Shallow chart arcs around the periphery.
   ctx.lineWidth=.64;
   for(const [fx,fy,angle] of [[-.14,.1,.45],[1.13,.82,-.34]]){
     ctx.save();ctx.translate(w*fx,h*fy);ctx.rotate(angle);
     const rad=min(w,h);
     for(let i=0;i<5;i++){
       let rw=rad*(.32+i*.049),rh=rad*(.64+i*.076);
       ctx.beginPath();ctx.ellipse(0,0,rw,rh,0,0,tau);
       ctx.setLineDash(i%2?[1.5,6]:[]);ctx.strokeStyle=colors[i];ctx.globalAlpha=i===2?.23:.108;ctx.stroke();
       for(let k=0;k<4;k++){
         const a=r()*tau;
         star(ctx,rw*cos(a),rh*sin(a),3+r()*6,colors[i],.7,k===0);
       }
     }
     ctx.restore();
   }
 }
 night();
 if('ResizeObserver' in window)new ResizeObserver(night).observe(sky);else addEventListener('resize',night);
 const node=document.getElementById('tracer');if(!node)return;
 const ctx=node.getContext('2d');if(!ctx)return;
 let w=0,h=0,time=.1,active=true,id=0,last=0;
 const paused=()=>media.matches||document.querySelector('.sky.still')||document.hidden;
 const inks=['#9fafff','#8effee','#f798cc','#ffc280','#95baff'];
 function trace(t){
   if(!w||!h)return;
   ctx.clearRect(0,0,w,h);ctx.save();ctx.globalCompositeOperation='lighter';
   ctx.translate(w*.5,h*.49);const s=min(w*.495,h*.53);
   ctx.rotate(-.45+.15*sin(t*.32));
   // Five fingertips drawing overlapping loops, long exposure.
   const xy=(a,n)=>{
     const q=a*2+.28*t+n*.24;
     const r=.66+.12*cos(q)+.04*n;
     return [s*(r*cos(a)+.105*sin(4*a+t*.42+n*.2)),s*(.61*r*sin(a)+.3*cos(3*a-t*.63+n*.31))];
   };
   for(let n=0;n<5;n++){
     const a=.65*t+n*.115;
     for(let k=0;k<4;k++){
       const offset=(k-1.5)*.015;
       ctx.lineWidth=k===2?1.25:.63;
       ctx.strokeStyle=inks[n];
       for(let j=0;j<36;j++){
          const u=j/36;
          ctx.globalAlpha=(.165+.58*u*u)*(k===2?1:.44);
          ctx.beginPath();
          for(let l=0;l<=6;l++)ctx.lineTo(...xy(a+tau*(u+l/216-1)+offset,n+k*.18));
          ctx.stroke();
       }
     }
     const [x,y]=xy(a,n+.36);
     star(ctx,x,y,s*.076,inks[n],.91,1);
     star(ctx,x,y,s*.245,inks[n],.32);
     for(let k=0;k<77;k++){
       const q=k/77,[x,y]=xy(a-q*3.17,n);
       const size=.62+.65*cos(k*q+t);
       ctx.fillStyle=inks[n];ctx.globalAlpha=.67*(1-q*.82);
       ctx.fillRect(x+q*s*.16*sin(k*35.6+n),y+q*s*.15*cos(k*21.7+n),size,size);
     }
   }
   ctx.restore();
 }
 function tick(stamp){
   id=0;if(!active||paused())return;
   if(stamp-last>32){time+=min(.08,(stamp-last)*.001);last=stamp;trace(time)}
   id=requestAnimationFrame(tick);
 }
 function run(){if(id)cancelAnimationFrame(id);last=performance.now();trace(time);if(active&&!paused())id=requestAnimationFrame(tick)}
 function fit(){[w,h]=size(node,ctx);run()}
 fit();
 if('ResizeObserver' in window)new ResizeObserver(fit).observe(node);else addEventListener('resize',fit);
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{active=e.isIntersecting;run()}).observe(node);
 media.addEventListener?.('change',run);document.addEventListener('visibilitychange',run);
 document.getElementById('pause')?.addEventListener('click',run);
})();
