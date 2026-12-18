/* Undertone / kinetic drawing
   Each spine is a spatial curve. Its local frame carries strands, dust and light.
   Curves share a phase domain so a transition can bend one orbit into the next. */
(function(scope){
  const {sin,cos,PI,sqrt,max,min,abs}=Math, tau=2*PI, N=224;
  const palette=[
    ['7453ff','476cff','34c4ff','94fff7','3e99ff','996bff'],
    ['0d788b','14aa89','88ed82','edffb0','57e396','40bfcd'],
    ['5752bc','ada3ff','ff9142','ffe5a3','ffb54e','8d6ff5'],
    ['b01b4d','f21f30','ff6025','ffbb76','ff4931','f01f42'],
    ['885042','c8855b','f4b67e','ffeeaf','d0886c','937063']
  ].map(row=>row.map(s=>s.match(/../g).map(h=>parseInt(h,16)/255)));
  const names=['water','canopy','storm','ember','earth'];
  function make(small){
    const S=small?46:76, D=small?6100:13200;
    let seed=74513;
    const rand=()=>{seed=Math.imul(seed,16807)>>>0;return seed/4294967296};
    const bell=()=>rand()+rand()+rand()-1.5;
    const knots=Array.from({length:N+1},()=>new Float32Array(11));
    const strands=Array.from({length:S},()=>[bell()*.94,3+Math.floor(rand()*6),rand()*tau,.035+rand()**5*.15,.08+rand()**2*.5]);
    const dust=Array.from({length:D},()=>[rand(),bell()*.95,rand()**5*139+5,bell(),bell(),.014+rand()*.033,rand()**29,rand(),rand()]);
    const stars=Array.from({length:small?310:850},()=>[bell()*670,bell()*340,rand()*6,rand(),rand()]);
    // Packed x, y, diameter and premultiplied linear light for additive blending.
    const data=new Float32Array(6*((N+1)*S+D*2+stars.length+900));
    const colors=Array.from({length:6},()=>[0,0,0]);
    const plot=(u,v,s,alpha,r,g,b)=>{
      data[used++]=u;data[used++]=v;data[used++]=s;
      data[used++]=alpha*r;data[used++]=alpha*g;data[used++]=alpha*b;
    };
    let used=0;
    function draw(t,weights,input,px,py,gesture){
      used=0;
      const {bass,mid=.3,high,level,hit}=input;
      const touch=gesture?.strength||0, wake=gesture?.wake;
      const [water,tree,storm,fire,earth]=weights;
      const spin=sin(.56*t)*.38+px*.38, tilt=cos(.39*t)*.29+py*.42;
      const sx=sin(spin),cx=cos(spin),sy=sin(tilt),cy=cos(tilt);
      const rush=storm*(.76*hit+.24*bass)+fire*.78*hit;
      const lum=(.74+level*.53+high*.45+hit*.23)*(1-.28*bass*earth);
      // Tilt the blended colors around the gray axis. Keep each scene recognizable
      // while opening the palette as the music brightens or fingers pass through it.
      const hueShift=.23*sin(.35*t)+.1*sin(.77*t)+.42*(high-bass)+.23*px*touch;
      for(let j=0;j<6;j++){
        const rgb=colors[j];
        for(let k=0;k<3;k++){
          let v=0;
          for(let n=0;n<5;n++)v+=weights[n]*palette[n][j][k];
          rgb[k]=v*(1-.36*rush)+[1,.62,.09][k]*rush*.58+high*.058;
        }
        const angle=(hueShift+.16*sin(.52*t+j*.93))*(1-.52*fire-.48*earth-.38*storm);
        const c=cos(angle),s=sin(angle)/sqrt(3);
        const [r,g,b]=rgb,gray=(r+g+b)/3*(1-c);
        rgb[0]=max(0,c*r+gray+s*(b-g));
        rgb[1]=max(0,c*g+gray+s*(r-b));
        rgb[2]=max(0,c*b+gray+s*(g-r));
      }
      for(let i=0;i<=N;i++){
        const a=i/N*tau,p=knots[i];
        let x=0,y=0,z=0;
        if(water>.0001){
          x+=water*(407*cos(a+.25*sin(.37*t))+86*sin(2*a+t*.72));
          y+=water*((125+24*bass)*sin(2*a+.76*t)+57*cos(3*a-.43*t)+(33+20*mid)*sin(a+.51*t));
          z+=water*(165*sin(a)+85*cos(3*a+t));
        }
        if(tree>.0001){
          const r=265+112*cos(3*a+.68*t)+high*37*cos(6*a+t);
          x+=tree*(1.18*r*cos(a)+69*cos(2*a-.48*t));
          y+=tree*(.58*r*sin(a)+42*sin(4*a+.53*t));
          z+=tree*(145*sin(3*a+t*.7));
        }
        if(storm>.0001){
          x+=storm*(348*cos(2*a+.72*t)+112*cos(3*a-.26*t));
          y+=storm*(136*sin(3*a-.35*t)+64*cos(2*a+.62*t)+rush*29*sin(13*a+t*1.2));
          z+=storm*(140*sin(2*a+.72*t)+bass*73*cos(a+t));
        }
        if(fire>.0001){
          x+=fire*(350*cos(a)+90*sin(3*a+.52*t)+27*cos(7*a+t));
          y+=fire*(108*sin(3*a+t*.7)+61*cos(4*a-t*.75)+29*sin(7*a+t)+rush*28*sin(11*a-t*3));
          z+=fire*154*sin(a+t*.52);
        }
        if(earth>.0001){
          let r=327+(86+28*bass)*cos(3*a+t*.36)+(27+20*mid)*cos(5*a-t*.31);
          x+=earth*(r*cos(a)+75*cos(2*a-t*.3));
          y+=earth*(.46*r*sin(a)+37*sin(4*a+t*.6));
          z+=earth*(170*cos(2*a+t*.28));
        }
        const xx=cx*x+sx*z, dep=cx*z-sx*x, yy=cy*y+sy*dep, zz=cy*dep-sy*y;
        const zoom=1300/(1300-.59*zz);
        p[0]=xx*zoom;p[1]=yy*zoom;p[2]=zz;
        // The cursor stirs the nearby knots, then leaves a reverse eddy in its wake.
        // Dust, highlights and all strands inherit the displacement from the same spine.
        let pull=0;
        if(touch>.001){
          const dx=wake[0].x-p[0],dy=wake[0].y-p[1];
          const lx=wake[8].x-p[0],ly=wake[8].y-p[1];
          pull=touch*Math.exp(-(dx*dx+dy*dy)/35600);
          const eddy=touch*Math.exp(-(lx*lx+ly*ly)/28800);
          const swirl=.18+.26*gesture.drive+.12*sin(1.65*t+3*a);
          p[0]+=pull*(.54*dx-swirl*dy)-eddy*(.12*lx-.12*ly);
          p[1]+=pull*(.54*dy+swirl*dx)-eddy*(.12*ly+.12*lx);
        }
        const w=zoom*(.87+.33*sin(3*a-.5*t)+.31*bass+.13*mid+.1*level+.36*pull);
        p[3]=w*(46*cos(2*a+.34*t)+38*sin(3*a-t*.48));
        p[4]=w*(54*sin(2*a-t*.41)+26*cos(4*a+.35*t));
        p[5]=27*sin(a+t*.61)*w;p[6]=23*cos(3*a-t*.45)*w;
        const hue=max(.001,min(4.999,2.4+xx/259+yy/220+.6*sin(a-t*.7)+.82*high-.41*bass+.34*mid*cos(4*a+t)+.77*pull));
        const k=hue|0,f=hue-k;
        for(let j=0;j<3;j++)p[7+j]=colors[k][j]*(1-f)+colors[k+1][j]*f;
        p[10]=lum*(.84+.001*zz+.33*cos(3*a-.83*t)**6+.42*pull+.32*hit*cos(5*a+2*t)**4);
      }
      const strength=small?1.36:1;
      for(const line of strands){
        const u=line[0],v=line[1],ph=line[2]+t*.55;
        for(let i=0;i<=N;i++){
          const p=knots[i],a=i/N*tau;
          const offset=u+line[4]*sin(v*a+ph)+.05*sin(2*a+t);
          const bow=1-offset*offset*.78;
          const x=p[0]+p[3]*offset+p[5]*bow,y=p[1]+p[4]*offset+p[6]*bow;
          plot(x,y,.9,line[3]*p[10]*strength,p[7],p[8],p[9]);
        }
      }
      const lineEnd=used/6;
      for(const d of dust){
        const j=(d[0]+t*d[5])%1*N,k=j|0,p=knots[k],q=knots[k+1],v=j-k;
        const f=d[1],b=1-f*f*.78,noise=d[2]*(.75+high*.26+hit*.31);
        const x=p[0]+(q[0]-p[0])*v+p[3]*f+p[5]*b+noise*d[3];
        const y=p[1]+(q[1]-p[1])*v+p[4]*f+p[6]*b+noise*d[4];
        const a=(.19+d[8]**2*.9)*p[10],size=1.25+d[7]*1.6+d[6]*4.4;
        plot(x,y,size,a,p[7],p[8],p[9]);
        if(d[6]>.78)plot(x,y,size*4,.12*a,p[7],p[8],p[9]);
      }
      for(let n=0;n<96;n++){
        const point=knots[Math.floor(n*N/96)];
        plot(point[0],point[1],158+55*high,.038*point[10],point[7],point[8],point[9]);
      }
      for(let n=0;n<7;n++){
        const a=((t*(.037+n*.003)+n*.618)%1)*N;
        const i=a|0,p=knots[i],q=knots[i+1],f=a-i;
        const x=p[0]*(1-f)+q[0]*f,y=p[1]*(1-f)+q[1]*f,s=.67+.21*sin(t+n)+level*.19;
        for(const [r,b] of [[156,.16],[72,.24],[28,.55],[13,1.8],[5,5]])plot(x,y,r*s,b*p[10],p[7],p[8],p[9]);
      }
      for(const v of stars){
        const a=.26+sin(v[2]+t*.47)*.14;
        plot(v[0]+12*cos(t*.2+v[2]),v[1]+12*sin(t*.3+v[2]),1+2*v[3],a*v[4],.81,.88,1);
      }
      if(touch>.001){
        // Three fingertip filaments taper behind the hand. Resample by distance
        // so fast strokes stay connected and a stationary pointer stays dim.
        const head=wake[0];
        const [r,g,b]=colors[3];
        const flicker=touch*(.35+.65*gesture.drive);
        plot(head.x,head.y,102,.13*flicker,r,g,b);
        plot(head.x,head.y,33,.33*flicker,r,g,b);
        plot(head.x,head.y,8,1.46*flicker,r,g,b);
        for(let i=1;i<wake.length;i++){
          const p=wake[i-1],q=wake[i],dx=q.x-p.x,dy=q.y-p.y;
          const length=sqrt(dx*dx+dy*dy);
          if(length<.22)continue;
          const samples=min(12,Math.ceil(length/2.4)),ux=-dy/length,uy=dx/length;
          for(let j=0;j<samples;j++){
            const f=j/samples,u=(i-1+f)/(wake.length-1),taper=1-u;
            const x=p.x+f*dx,y=p.y+f*dy;
            const spread=sin(PI*u)*(7+6*cos(7*u-t*2.3));
            const a=flicker*taper*min(1,length/2);
            plot(x,y,5*taper+1,.57*a,r,g,b);
            for(let side=-1;side<=1;side+=2){
              const c=colors[side>0?1:4];
              plot(x+ux*side*spread,y+uy*side*spread,3*taper+1,.55*a,c[0],c[1],c[2]);
            }
          }
        }
      }
      return {data,used,lineEnd,count:used/6,segments:N+1};
    }
    return draw;
  }
  function setupGL(canvas){
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:false,powerPreference:'low-power'});
    if(!gl)return null;
    const program=gl.createProgram();
    for(const [type,body] of [[gl.VERTEX_SHADER,`
       attribute vec3 point, shade;
       uniform float scale;
       varying vec3 color;
       void main(){
         gl_Position=vec4(point.x/660.,-point.y/346.667,0.,1.);
         gl_PointSize=max(1.,point.z*scale);
         color=shade;
       }`],[gl.FRAGMENT_SHADER,`
       precision mediump float;
       varying vec3 color;
       uniform bool cloud;
       void main(){
         float alpha=1.;
         if(cloud){
           vec2 uv=2.*gl_PointCoord-1.;
           alpha=max(0.,1.-dot(uv,uv));
           alpha*=alpha;
         }
         gl_FragColor=vec4(alpha*color,1.);
       }`]]){
      const sh=gl.createShader(type);gl.shaderSource(sh,body);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))return null;
      gl.attachShader(program,sh);
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
    gl.useProgram(program);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    for(const [attr,off] of [['point',0],['shade',12]]){
      const j=gl.getAttribLocation(program,attr);gl.enableVertexAttribArray(j);
      gl.vertexAttribPointer(j,3,gl.FLOAT,false,24,off);
    }
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(8/255,8/255,13/255,1);
    const cloud=gl.getUniformLocation(program,'cloud'),scale=gl.getUniformLocation(program,'scale');
    return ({data,used,lineEnd,count,segments})=>{
      gl.viewport(0,0,canvas.width,canvas.height);gl.uniform1f(scale,canvas.width/1320);
      gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,used),gl.DYNAMIC_DRAW);
      gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1i(cloud,0);
      for(let i=0;i<lineEnd;i+=segments)gl.drawArrays(gl.LINE_STRIP,i,segments);
      gl.uniform1i(cloud,1);gl.drawArrays(gl.POINTS,lineEnd,count-lineEnd);
    };
  }
  scope.Undertone={make,setupGL,names};
})(typeof window==='undefined'?module.exports:window);
