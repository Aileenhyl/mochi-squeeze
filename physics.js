'use strict';
// Positions in the solver are in pouch coordinates. The surface is sampled
// backwards, so a drag to the right samples material to the left.
const cap=(v,l=0,h=1)=>v<l?l:v>h?h:v;
const G=51, GN=G*G;
const speedCurve=(x,r)=>Math.tanh(x/r)*r;
// Compliance, drag and rebound describe the film. The food beneath it still
// determines the base stiffness, damping, memory and travelling jelly waves.
const filmFeel = {
 skin:    {depth:1.00,width:1.08,reach:1.04,stretch:1.03,grip:1.23,travel:210,rim:26,carry:.91,
           press:1.20,lift:.94,damp:.84,memory:.15,decay:5.8,fold:0,gloss:39,band:6,grain:2.2},
 pe:      {depth:1.46,width:.87,reach:.92,stretch:1.13,grip:.89,travel:166,rim:25,carry:.72,
           press:2.10,lift:1.92,damp:.68,memory:0,decay:9,fold:5,gloss:67,band:13,grain:0},
 glitter: {depth:.60,width:.72,reach:.76,stretch:.72,grip:.61,travel:139,rim:32,carry:.58,
           press:2.30,lift:2.60,damp:.50,memory:0,decay:9,fold:7,gloss:90,band:20,grain:0},
 baby:    {depth:1.23,width:1.30,reach:1.27,stretch:1.19,grip:1.47,travel:306,rim:18,carry:1,
           press:1.12,lift:.64,damp:.94,memory:.33,decay:3.3,fold:0,gloss:54,band:4.5,grain:0},
 opp:     {depth:.85,width:.83,reach:1.13,stretch:.68,grip:.80,travel:148,rim:39,carry:.64,
           press:2.38,lift:2.05,damp:.42,memory:0,decay:9,fold:23,gloss:110,band:26,grain:0}
};
const foodFeel=[
 // softness, reach, grip, depth, damping
 [.84,185,.72,1,.76], [1.35,211,.94,1.11,.79], [.98,182,.83,.97,.625],
 [1.11,203,.82,1.14,.235], [.94,141,.66,1.22,.875]
];
// Edge anchoring and microscopic surface variation stay fixed in film space.
const skinGrid=(()=>{
 const edge=new Float32Array(GN),mx=new Float32Array(GN),my=new Float32Array(GN),grain=new Float32Array(GN);
 let r=8473;
 for(let j=0,z=0;j<G;j++)for(let i=0;i<G;i++,z++){
  const x=Math.min(i,G-1-i)*20,y=Math.min(j,G-1-j)*20;
  edge[z]=cap((Math.min(x,y)-10)/260);
  mx[z]=Math.sin(cap(x/440)*Math.PI*.5);my[z]=Math.sin(cap(y/440)*Math.PI*.5);
  r=(Math.imul(1664525,r)+1013904223)>>>0;
  grain[z]=r/2147483648-1;
 }
 return {edge,mx,my,grain}
})();
class Skin {
 constructor(item){
  this.item=item;
  for(let k of ['u','v','h','du','dv','dh','plastic','shine'])this[k]=new Float32Array(GN);
  this.rebound=[];this.contacts=[];
  this.setBag('skin')
 }
 setBag(id){
  // Keep positions, velocities, retained dents and waves across a bag change.
  this.bag=Object.prototype.hasOwnProperty.call(filmFeel,id)?id:'skin';
  this.profile=filmFeel[this.bag]
 }
 drop(p){
  if(this.item.group===3)this.rebound.push({x:p.x,y:p.y,t:0,s:p.force*1.45*this.profile.depth});
  if(this.rebound.length>7)this.rebound.shift()
 }
 tick(list,dt){
  const {u,v,h,du,dv,dh,plastic,shine,item:{group:g,spring},rebound,contacts,profile:f,bag}=this;
  const {edge,mx,my,grain}=skinGrid;
  for(const q of rebound)q.t+=dt;
  while(rebound.length&&rebound[0].t>.95)rebound.shift();
  const [softness,reach,dragScale,pressure,damping]=foodFeel[g];
  const invReach=.5/(reach*f.reach)**2,invPull=1/(33100*f.width*f.width);
  const flatten=Math.min(.734,.62*f.stretch*softness);
  const retained=Math.max(f.memory,(g===4?.905:g===1?.46:0)*f.carry)*95*f.depth;
  const fade=Math.exp(-dt*(g===4?1.24*spring/(.43*f.carry):g===1?Math.min(f.decay,3.9/f.carry):f.decay));
  // Closed-form damped spring transition. Coefficients are shared by all
  // vertices and remain stable on a slow frame and during rapid bag changes.
  const freq=Math.min(57,Math.max(15,24*spring)*(list.length?f.press:f.lift));
  const zeta=cap(f.damp+(damping-.76)*.75,.245,.975);
  const alpha=freq*zeta,beta=freq*Math.sqrt(1-zeta*zeta),loss=Math.exp(-dt*alpha);
  const C=loss*Math.cos(beta*dt),B=loss*Math.sin(beta*dt)/beta;
  const A=C+alpha*B,D=C-alpha*B,E=-freq*freq*B;
  const opp=bag==='opp',glitter=bag==='glitter';
  for(let i=0;i<list.length;i++){
   const p=list[i],q=contacts[i]||(contacts[i]={});
   const len=Math.hypot(p.sx-p.x,p.sy-p.y)||1,force=cap(p.force);
   // A taut OPP film buckles at a critical load. PE yields on first contact.
   // Only the local contact changes, leaving the food rupture input untouched.
   const bend=cap((force-.645)/.066);
   const F=opp?force*.35+.65*bend*bend*(3-2*bend):
    bag==='pe'?1-(1-force)**2:glitter?force*force:bag==='baby'?force*(1.53-.53*force):force;
   const sc=speedCurve(len,f.travel)*f.grip*dragScale/len;
   p.ax=(p.sx-p.x)*sc;p.ay=(p.sy-p.y)*sc;
   q.x=p.x;q.y=p.y;q.ax=p.ax;q.ay=p.ay;q.F=F;
   // Nearby fingers share the same film. Avoid summing their displacements
   // into a single inverted patch when a pinch brings them together.
   let overlap=0;
   for(const other of list)if(other!==p){
    const d2=(p.x-other.x)**2+(p.y-other.y)**2;
    overlap+=Math.exp(-d2*invReach*.39)*cap(other.force*2)
   }
   q.weight=1/(1+overlap);
   q.grip=cap(1.65*F)*q.weight;q.dip=1/((9300+5300*F)*f.width*f.width);
   const angle=.27+p.ax*.0012+p.ay*.0006;
   q.cos=Math.cos(angle);q.sin=Math.sin(angle)
  }
  let live=0;
  for(let j=0,idx=0;j<G;j++)for(let i=0;i<G;i++,idx++){
   let x=i*20,y=j*20,tu=0,tv=0,th=0;
   let old=plastic[idx]*fade;
   for(let m=0;m<list.length;m++){
    const p=contacts[m],a=x-p.x,b=y-p.y,ds=a*a+b*b,F=p.F;
    const fall=Math.exp(-ds*invReach),n=ds*p.dip,dip=Math.exp(-n*.79);
    const factor=(.137*fall*f.stretch-flatten*Math.exp(-ds*invPull))*F*p.weight;
    const grip=Math.exp(-((a-.13*p.ax)**2+(b-.13*p.ay)**2)*invReach)*p.grip;
    tu+=a*factor+p.ax*grip;tv+=b*factor+p.ay*grip;
    const rim=Math.exp(-.45*(n-2.65)**2);
    th+=(-95*dip+f.rim*rim-9*fall)*F*pressure*f.depth;
    if(f.fold&&n<8){
     // Radial folds ride the shoulder of the indentation, sharpening the
     // highlights on stiffer films as the direction of the pull changes.
     const l=Math.abs(a*p.cos+b*p.sin),r=Math.abs(b*p.cos-a*p.sin);
     const dist=Math.min(l,r,.707*Math.abs(l-r));
     th+=f.fold*F*(Math.exp(-dist*dist*.004)-.33)*rim
    }
    if(retained)old=Math.min(old,-dip*F*retained)
   }
   for(const q of rebound){
    const a=x-q.x,b=y-q.y,d=Math.sqrt(a*a+b*b)-q.t*506;
    const wave=Math.exp(-d*d/19100-q.t*3.6)*q.s;
    th+=Math.sin(d*.028)*wave*22;
    tu+=a*wave*.094;tv+=b*wave*.094
   }
   plastic[idx]=old;
   if(th>old)th=old+Math.max(0,th);
   if(list.length||rebound.length){
    tu=speedCurve(tu,190)*mx[idx];tv=speedCurve(tv,190)*my[idx]
   }
   th=speedCurve(th,130)*edge[idx];
   const a=u[idx]-tu,b=v[idx]-tv,z=h[idx]-th;
   const da=du[idx],db=dv[idx],dz=dh[idx];
   u[idx]=tu+A*a+B*da;v[idx]=tv+A*b+B*db;h[idx]=th+A*z+B*dz;
   du[idx]=E*a+D*da;dv[idx]=E*b+D*db;dh[idx]=E*z+D*dz;
   live=Math.max(live,Math.abs(u[idx]),Math.abs(v[idx]),Math.abs(h[idx]),
    Math.abs(du[idx])/freq,Math.abs(dv[idx])/freq,Math.abs(dh[idx])/freq)
  }
  for(let z=0;z<GN;z++){
   const gx=((h[z+1]||0)-(h[z-1]||0))*.025,gy=((h[z+G]||0)-(h[z-G]||0))*.025;
   const slope=gx*.58+gy*.81,off=gx*.81-gy*.58;
   const motion=cap(Math.abs(slope)*2+Math.abs(h[z])*.025);
   if(motion<.0001){shine[z]=0;continue}
   const sun=Math.exp(-((slope-.87)**2*f.band+off*off*1.52));
   const crease=Math.exp(-((slope+.87)**2*f.band*1.5+off*off*1.7));
   const glint=glitter&&grain[z]>.81?88*Math.exp(-((slope-.62*grain[z])**2*18)):0;
   const light=slope*32+h[z]*.51+motion*(f.gloss*(sun+.36*crease)+glint+f.grain*grain[z]);
   shine[z]=cap(light,-119,155)
  }
  return live>.39||rebound.length>0
 }
 // The same inverse elastic map transports the material, the printed label and the
 // reflection pass. Using a CPU texture sampler also works on WebGL-disabled devices.
 render(ctx,src,n){
  const S=src.canvas.width, scale=S/1000,F=S/n, du=G-1;
  const buf=src.getImageData(0,0,S,S).data;
  if(this.out?.width!==n)this.out=ctx.createImageData(n,n);
  const out=this.out.data,{u,v,shine}=this;
  let t=0;
  for(let y=0;y<n;y++){
   const g=y*du/n,row=Math.floor(g),fy=g-row,cy=y*F;
   for(let col=0,x=0;col<du;col++){
    const ul=row*G+col,ll=ul+G,end=Math.ceil((col+1)*n/du),unit=du/n;
    let l=(u[ul]+(u[ll]-u[ul])*fy)*scale,r=(u[ul+1]+(u[ll+1]-u[ul+1])*fy)*scale,
      a=(v[ul]+(v[ll]-v[ul])*fy)*scale,b=(v[ul+1]+(v[ll+1]-v[ul+1])*fy)*scale,
      q=shine[ul]+(shine[ll]-shine[ul])*fy,e=shine[ul+1]+(shine[ll+1]-shine[ul+1])*fy;
    const incu=F+(r-l)*unit,incv=(b-a)*unit,incq=(e-q)*unit,fx=x*unit-col;
    let px=x*F+l+(r-l)*fx,py=cy+a+(b-a)*fx,light=q+(e-q)*fx;
    for(;x<end;x++,t+=4,px+=incu,py+=incv,light+=incq){
     if(px<0||py<0||px>S-1||py>S-1){out[t+3]=0;continue}
     let bx=px|0,by=py|0,srcIndex=(by*S+bx)*4,ox=px-bx,oy=py-by;
     const c0=(1-ox)*(1-oy),c1=ox*(1-oy),c2=(1-ox)*oy,c3=ox*oy;
     let p=srcIndex,m=p+4,o=p+4*S,f=o+4;
     for(let z=0;z<3;z++,p++,m++,o++,f++){
      let color=buf[p]*c0+buf[m]*c1+buf[o]*c2+buf[f]*c3;
      out[t+z]=light>0?color+light*(1.28-color*.0032):color*(1+light*.0051)
     }
     let alpha=buf[p]*c0+buf[m]*c1+buf[o]*c2+buf[f]*c3;
     out[t+3]=alpha+Math.max(0,light)*(1-alpha/255);
    }
   }
  }
  ctx.putImageData(this.out,0,0)
 }
}
// Each stroke thickens a persistent liquid field. Shading uses the free surface
// normal, so separate drops flow into a single meniscus when they touch.
class Filling{
 constructor(item,image){
  this.item=item;this.N=256;
  let n=this.N,model=canvas2d(n),core=item.color,g=item.group;
  this.sx=new Float32Array(n*n);this.sy=new Float32Array(n*n);this.level=new Float32Array(n*n);this.dest=canvas2d(n);this.out=this.dest.createImageData(n,n);
  let tex=item.egg?0:core[0]<145&&core[1]<80?2:g===2||core[0]>195&&core[1]<120&&core[2]>45?3:1;
  const look=(n,idx)=>{
   model.drawImage(image,6+idx%2*540,6+Math.floor(idx/2)*540,528,528,0,0,n,n);
   return model.getImageData(0,0,n,n).data
  };
  this.cream=look(n,1);this.pic=look(n,tex);this.tex=tex;
  let ref=[[226,118,24],[232,224,212],[126,52,28],[187,20,31]][tex];
  for(let j=0;j<this.pic.length;j+=4){
   let L=this.pic[j]*.26+this.pic[j+1]*.59+this.pic[j+2]*.15,base=ref[0]*.26+ref[1]*.59+ref[2]*.15,res=L-base;
   for(let k=0;k<3;k++){
    let high=cap(res/(263-base)),low=cap(-res/(base+20));
    let rgb=core[k]*(1-low*.84)+(255-core[k])*high*.9;
    this.pic[j+k]=item.egg?this.pic[j+k]:rgb*.88+this.pic[j+k]*.12
   }
  }
 }
 // Transport texture coordinates along finger strokes. The free surface retains
 // a little of each fold, even after the skin has sprung back into place.
 pull(x,y,dx,dy){
  const n=this.N,a=x*n*.001,b=y*n*.001,u=this.sx,v=this.sy,h=this.level;
  for(let j=Math.max(1,Math.floor(b-58));j<Math.min(n-1,b+58);j++)for(let i=Math.max(1,Math.floor(a-58));i<Math.min(n-1,a+58);i++){
   let z=j*n+i,ds=((i-a)**2+(j-b)**2)/3364;
   if(ds>=1||h[z]<.045)continue;
   let k=(1-ds)**2*.128;
   u[z]=cap(u[z]*(1-.004*k*Math.abs(dx))-k*dx,-38,38);
   v[z]=cap(v[z]*(1-.004*k*Math.abs(dy))-k*dy,-38,38);
   h[z]=Math.max(.05,h[z]-.005*k*(Math.abs(dx)+Math.abs(dy)))
  }
 }
 push(x,y,r,amount){
  const n=this.N,a=x*n*.001,b=y*n*.001,rad=r*n*.001,R=rad*1.52;
  const H=this.level,step=1/(rad*rad);
  for(let j=Math.max(1,Math.floor(b-R));j<=Math.min(n-2,b+R);j++)for(let i=Math.max(1,Math.floor(a-R));i<=Math.min(n-2,a+R);i++){
   let z=j*n+i,d=((j-b)**2+(i-a)**2)*step;
   if(d<2.22){
    const bound=Math.min(i,j,n-1-i,n-1-j)/n, t=cap((bound-.092)/.07),
    offset=.94+.07*Math.cos(i*.231+j*.07)+.04*Math.sin(i*.13-j*.32);
    H[z]=Math.min(2.45,H[z]+Math.max(0,amount*(1-d*.45)**2*offset*t));
   }
  }
  this.dirty=true
 }
 render(ctx){
  let {level:H,pic,cream,out,dest,N:n,item}=this;
  if(this.dirty){
   let d=out.data;
   for(let k=n+1;k<n*n-n-1;k++){
    let h=H[k],ptr=k*4;
    if(h<=.145){d[ptr+3]=0;continue}
    let gx=H[k+1]-H[k-1],gy=H[k+n]-H[k-n],delta=(gx+gy)*.7;
    let edge=cap((h-.145)*15);
    let creamWidth=item.egg?.48:item.group===2?.245:.31;
    const m=cap((h-creamWidth)*6+.5);
    const light=(Math.exp(-((delta+.16)**2*165+(gx-gy)**2*15))*.8-.011)*63;
    const x=cap((k%n|0)+this.sx[k]+24*gx+6*Math.cos(h*2.4),0,n-1)|0,
          y=cap((k/n|0)+this.sy[k]+24*gy+5*Math.sin(h*3),0,n-1)|0,
          t=(y*n+x)*4;
    for(let j=0;j<3;j++){
     let color=pic[t+j]*m+cream[ptr+j]*(1-m);
     d[ptr+j]=color*(.94+.13*edge-.052*m+delta*.32)+light-24*(1-edge)
    }
    d[ptr+3]=255*edge
   }
   dest.putImageData(out,0,0);this.dirty=false
  }
  ctx.drawImage(dest.canvas,0,0,1000,1000)
 }
}
