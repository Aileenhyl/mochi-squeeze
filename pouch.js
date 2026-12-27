'use strict';
function canvas2d(n,scaled=false){
 const c=document.createElement('canvas');c.width=c.height=n;
 const b=c.getContext('2d',{willReadFrequently:true});
 if(scaled)b.scale(n*.001,n*.001);
 b.imageSmoothingQuality='low';
 return b
}
const drawFull=(c,map)=>c.drawImage(map.canvas||map,0,0,1000,1000);
const imgs=new Map();
function loadPic(src){
 if(!imgs.has(src))imgs.set(src,new Promise((resolve,reject)=>{
  const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>{imgs.delete(src);reject(new Error('资源未装入 '+src))};i.src=src
 }));
 return imgs.get(src)
}
const filmMaps=new Map();
const fillingPhoto=loadPic('art/fill.webp');
function filmFor(id){
 const spec=BAGS.find(b=>b.id===id)||BAGS[0];
 if(filmMaps.has(spec.id))return filmMaps.get(spec.id);
 const base=spec.id==='opp'?'art/bag.webp':'art/'+spec.id+'-film.webp';
 const cut=spec.id==='opp'?'art/seal.webp':'art/'+spec.id+'-shape.webp';
 const job=Promise.all([loadPic(base),loadPic(cut),fillingPhoto]).then(([bag,seal,fill])=>({...makeFilm(bag,seal,spec),fill,spec})).catch(e=>{filmMaps.delete(spec.id);throw e});
 filmMaps.set(spec.id,job);return job
}
function randomizer(seed){
 let s=(23817+seed*7379)>>>0;
 return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}
}
function classic(c){
 c.save();c.translate(500,606);c.rotate(-.093);
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#1c302a';c.font='700 68px Song,serif';
 c.globalAlpha=.91;
 [...'咸鸭蛋'].forEach((s,i)=>c.fillText(s,(i-1)*73-22,-14));
 c.font='bold 15px Georgia,serif';
 [...'SALTED EGG'].forEach((s,i)=>c.fillText(s,(i-4.5)*19-22,39));
 c.translate(117,-12);c.rotate(.032);c.fillStyle=c.strokeStyle='#ab3821';
 c.lineWidth=3.1;c.beginPath();c.roundRect(-16,-32,32,65,5);c.stroke();
 c.font='700 23px Song,serif';c.fillText('手',0,-15);c.fillText('作',0,13);c.restore()
}
// The centre of a film is transmissive. Edge and gloss maps stay attached to
// the same elastic lattice when a finger stretches the pouch.
function makeFilm(bag,seal,spec){
 const plate=canvas2d(780,true),top=canvas2d(870,true),mask=canvas2d(500,true);
 drawFull(mask,seal);
 const pixels=mask.getImageData(0,0,500,500),d=pixels.data;
 for(let i=0;i<d.length;i+=4){d[i+3]=d[i];d[i]=255;d[i+1]=255;d[i+2]=255}
 mask.putImageData(pixels,0,0);
 const name=spec.id;
 const [base,fog,strength,shade]=({
  skin:[.29,.087,1,.42],pe:[.18,.034,.92,.4],glitter:[.24,.022,.98,.44],
  baby:[.25,.041,.92,.36],opp:[.17,.013,.99,.43]})[name];
 plate.save();plate.shadowBlur=20;plate.shadowOffsetX=13;plate.shadowOffsetY=17;plate.shadowColor='rgba(67,32,10,'+shade+')';drawFull(plate,mask);
 plate.restore();plate.globalCompositeOperation='destination-out';plate.globalAlpha=1-base;drawFull(plate,mask);plate.globalCompositeOperation='source-over';plate.globalAlpha=1;
 top.save();top.globalAlpha=fog;drawFull(top,mask);
 top.globalAlpha=strength;drawFull(top,bag);top.restore();
 const rng=randomizer(13);
 if(name==='skin'){
  let light=top.createLinearGradient(85,26,973,1000);light.addColorStop(0,'#fffafa2a');light.addColorStop(.73,'#fff0');light.addColorStop(1,'#fcfaf817');
  top.save();top.globalCompositeOperation='source-atop';top.fillStyle=light;top.fillRect(0,0,1000,1000);top.restore();
  const image=top.getImageData(0,0,870,870),v=image.data;
  for(let p=0;p<v.length;p+=4){let a=v[p+3];if(a>15)v[p+3]+=Math.round((rng()-.55)*23)}
  top.putImageData(image,0,0)
 }
 if(name==='glitter'){
  for(let i=0;i<154;i++){
   let x=116+rng()*768,y=92+rng()*810;
   if(x>162&&x<825&&y>190&&y<811)continue;
   top.save();top.translate(x,y);top.rotate(rng()*2);
   let s=2+rng()*6;top.fillStyle=['#d8fffb','#fff6a0','#f3c4ff','#ffffff','#abd4ff'][i%5];
   top.beginPath();for(let k=0;k<8;k++){let a=k*.7854,r=k%2?s*.28:s;top.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
   top.closePath();top.fill();top.restore()
  }
 }
 for(const [x,y,dx,dy,w,a] of [[94,105,318,337,4,.34],[98,111,460,502,2,.26],[891,123,-354,422,8,.33],[871,149,-270,406,2,.5],[931,70,-281,340,3,.42],[154,826,453,-578,5,.35],[143,860,426,-396,2,.37],[876,810,-266,-249,5,.32],[855,796,-347,-188,2,.23]]){
  let g=top.createLinearGradient(x,y,x+dx,y+dy);g.addColorStop(0,'#fff0');g.addColorStop(.38,'rgba(255,255,255,'+a*spec.ridges+')');g.addColorStop(1,'#fff0');
  top.fillStyle=g;top.beginPath();top.moveTo(x,y);top.quadraticCurveTo(x+dx*.55+16,y+dy*.55,x+dx,y+dy);top.quadraticCurveTo(x+dx*.55+16+w,y+dy*.55+w,x,y);top.fill()
 }
 return {plate,top}
}
function bead(c,x,y,r,paint,shape){
 c.save();c.translate(x,y);c.rotate(Math.sin(x)*.53);
 let g=c.createRadialGradient(-r*.4,-r*.55,.3,0,0,r);
 g.addColorStop(0,'#fffef8');g.addColorStop(.34,paint);g.addColorStop(.77,paint);g.addColorStop(1,'#b78965');
 c.fillStyle=g;c.beginPath();c.shadowBlur=r*.18;c.shadowOffsetX=r*.14;c.shadowOffsetY=r*.24;c.shadowColor='#57251366';
 if(shape==='star'){
  for(let i=0;i<10;i++){
   let a=i*.6283-1.571,rad=r*(i%2?.52:.9);c.lineTo(rad*Math.cos(a),rad*Math.sin(a))
  }
  c.closePath();c.lineWidth=r*.23;c.strokeStyle=paint;c.lineJoin='round';c.stroke();c.shadowColor='transparent'
 }else c.arc(0,0,r,0,6.29);
 c.fill();c.restore()
}
function confetti(c,item){
 if(item.legacyId!=null)return;
 let rng=randomizer(156+item.id*18),hue='#'+item.hex;
 let colors=['#ffdc77','#fff4d9',hue,'#ffbba9','#edf1ff'];
 for(let i=0;i<24;i++){
  let x=117+766*rng(),y=866+rng()*38-48*Math.pow((x-500)/390,2);
  if(i<13){x=i%2?131+rng()*88:870-rng()*84;y=172+rng()*622}
  if(i%5===0)x=1000-x;
  bead(c,x,y,i%4===0?19+rng()*10:4+rng()*8,colors[i%5],i%4===0?'star':'dot')
 }
}
function packLabel(c,spec){
 c.save();c.translate(760,864);c.rotate(-.09);
 const w=spec.id==='opp'?257:221;
 c.save();c.shadowColor='#63351939';c.shadowOffsetY=5;c.shadowBlur=6;c.fillStyle='#fff9e9';c.beginPath();c.roundRect(-w/2,-40,w,80,18);c.fill();c.restore();
 c.beginPath();c.roundRect(-w/2+4,-36,w-8,72,15);c.fillStyle=spec.color;c.fill();
 c.save();c.clip();c.fillStyle='#fffffc48';for(let x=-135;x<135;x+=24)c.fillRect(x,-40,12,80);
 for(let y=-42;y<38;y+=24)c.fillRect(-134,y,268,12);c.restore();
 c.strokeStyle='#58403782';c.lineWidth=1.3;c.setLineDash([6,4]);c.beginPath();c.roundRect(-w/2+9,-31,w-18,62,12);c.stroke();c.setLineDash([]);
 c.fillStyle='#263e37';c.font='700 34px Song,serif';c.textAlign='center';c.textBaseline='middle';c.fillText(spec.short,13,-1);
 c.save();c.translate(-w/2+40,0);c.shadowColor='#65390a55';c.shadowBlur=3;c.shadowOffsetY=2;
 for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.beginPath();c.ellipse(0,11,6.5,9,0,0,6.29);c.fillStyle='#fffdf2';c.fill()}
 c.shadowColor='transparent';c.fillStyle='#efaf37';c.beginPath();c.arc(0,0,8.6,0,6.29);c.fill();c.restore();c.restore()
}

function mapFood(item,img,n){
 const food=canvas2d(n,true);food.imageSmoothingQuality='high';
 food.save();food.translate(500,item.egg?521:item.series===0?519:507);food.rotate(item.angle);
 const m=item.size/Math.max(img.width,img.height)*(item.egg?.944:1),
  w=img.width*m,h=img.height*m;
 food.drawImage(img,-w/2,-h/2,w,h);
 food.restore();return food
}
function pathFor(cell){
 let p=new Path2D();for(const a of cell.points)p.lineTo(...a);p.closePath();return p
}
class Pouch{
 constructor(item,photo,film){
  this.item=item;this.film=film;this.n=860;this.rng=randomizer(657+item.id);
  this.skin=new Skin(item);
  this.canBreak=item.group<=2;this.hard=item.group===0||item.group===2;
  this.crumbs=item.bits?makeGrains(311+item.id,item.bits):null;
  this.food=mapFood(item,photo,this.n);
  this.mask=canvas2d(100,true);drawFull(this.mask,this.food);
  this.alpha=this.mask.getImageData(0,0,100,100).data;
  this.frame=canvas2d(this.n,true);this.motion=canvas2d(560,true);
  this.wrapper=canvas2d(this.n,true);
  this.frost=canvas2d(this.n,true);
  drawFull(this.frost,this.food);
  if(this.canBreak)this.filling=new Filling(item,film.fill);
  this.shadow=canvas2d(600,true);const s=this.shadow;
  // Contact and softer shadow are baked only on changing the food.
  s.shadowBlur=24;s.shadowColor='rgba(50,23,5,.54)';s.shadowOffsetX=11;s.shadowOffsetY=17;drawFull(s,this.food);
  s.shadowBlur=6;s.shadowColor='rgba(64,26,7,.31)';s.shadowOffsetX=3;s.shadowOffsetY=7;drawFull(s,this.food);
  s.shadowColor='transparent';s.globalCompositeOperation='destination-out';drawFull(s,this.food);s.globalCompositeOperation='source-over';
  this.back=canvas2d(this.n,true);this.scatter=0;this.setBag(film);
  this.halo=canvas2d(420,true);this.broken=0;this.spilled=false;this.chips=[];this.pops=[];this.elapsed=0;this.fresh=true;
  if(this.hard){
   this.cells=buildShell(item.id*807+43,item.spacing).filter(c=>this.onFood(c.x,c.y)||c.points.some(a=>this.onFood(...a)));
   for(const cell of this.cells){cell.path=pathFor(cell);cell.fatigue=0;cell.threshold=.66+this.rng()*.64}
  }
 }
 setBag(film){
  this.film=film;this.skin.setBag(film.spec.id);
  const t=this.wrapper,b=this.back;
  t.clearRect(0,0,1000,1000);b.clearRect(0,0,1000,1000);
  drawFull(b,film.plate);confetti(b,this.item);
  if(this.crumbs)this.crumbs.draw(b);
  drawFull(b,this.shadow);
  if(this.item.egg)classic(t);
  drawFull(t,film.top);packLabel(t,film.spec);
 }
 onFood(x,y){
  if(x<0||y<0||x>=1000||y>=1000)return false;
  return this.alpha[4*((x*.1|0)+(y*.1|0)*100)+3]>65
 }
 locates(p){
  const {x,y}=p;
  if(this.onFood(x,y))return true;
  for(let i=0;i<8;i++)if(this.onFood(x+63*Math.cos(i*.785),y+63*Math.sin(i*.785)))return true;
  return false
 }
 score(c){
  if(c.scored)return;c.scored=true;
  const t=this.frost;t.save();t.globalCompositeOperation='source-atop';t.lineJoin='round';t.lineWidth=this.item.egg?1.6:2.5;
  t.strokeStyle='rgba(55,27,17,.45)';t.stroke(c.path);t.translate(1.5,2.2);t.lineWidth=1.5;t.strokeStyle='#fffde596';t.stroke(c.path);t.restore()
 }
 split(c,p){
  c.split=true;this.rimDirty=true;this.broken++;
  const t=this.frost;t.save();t.globalCompositeOperation='destination-out';t.fill(c.path);t.strokeStyle='black';t.lineWidth=2.1;t.stroke(c.path);t.restore();
  let rr=this.rng,g=this.item.group,alpha=g===2?.54:.9;
  if(rr()>alpha)return;
  let x=c.x,y=c.y,r=Math.ceil(c.radius)+6,dim=Math.ceil(r*2);
  const q=canvas2d(dim);
  q.translate(r-x,r-y);q.fillStyle='#fff';q.fill(c.path);q.globalCompositeOperation='source-in';
  drawFull(q,this.food);q.globalCompositeOperation='source-atop';
  q.lineJoin='round';q.lineWidth=5;q.strokeStyle='#2c1c1394';q.stroke(c.path);q.lineWidth=3;q.translate(1.6,2.7);q.strokeStyle='#fffbe3b0';q.stroke(c.path);
  q.globalCompositeOperation='destination-over';q.translate(1,2);q.fillStyle='#3d1a1540';q.fill(c.path);
  let theta=Math.atan2(y-p.y,x-p.x)+(rr()-.5)*1.4,power=313+rr()*785;
  this.chips.push({image:q.canvas,r,x,y,a:0,spin:rr()*8-4,dx:Math.cos(theta)*power+p.dx*7,dy:Math.sin(theta)*power+p.dy*7,
  scale:1,target:.4+rr()*.5,age:0,fade:rr()<.32})
 }
 rupture(p,dt){
  const {item,frost:f,hard,canBreak}=this;
  let {x,y,dx,dy,age,force}=p,move=Math.hypot(dx,dy);
  let cracks=0,core=false;
  if(!canBreak){
   if(item.group===3&&(age>.035)&&(age>p.popAt||move>35&&age>p.popAt-.13)){
    let a=this.rng()*6.28,r=35+this.rng()*58;
    this.pops.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,r:7+this.rng()*29,t:0});
    p.popAt=age+.14+this.rng()*.15;cracks++;
   }
   if(item.group===4&&age>p.popAt&&force>.61){p.popAt=age+.7;cracks++}
   return cracks
  }
  let contact=this.locates(p);
  if(hard&&contact){
   let rad=(item.group===2?113:125)*(force*.53+.66)*(item.egg?.97:1);
   for(let c of this.cells){
    if(c.split)continue;
    let d=Math.hypot(c.x-x,c.y-y)/rad;
    if(d>1.78)continue;
    if(d<1.29+.19*force)this.score(c);
    if(d<1.34){
     c.fatigue+=this.film.spec.hold*(dt*11+Math.min(move,62)*.015)*(1.4-d)*force;
     if(c.fatigue>c.threshold||force>cap(.69/this.film.spec.hold,.54,.87)&&d<.46){
      this.split(c,p);cracks++;core=true
     }
    }
   }
  }
  if(!hard&&contact&&(age>.41/this.film.spec.hold||p.travel>105/this.film.spec.hold)){
   let g=f.createRadialGradient(x,y,3,x,y,129*force+8);
   g.addColorStop(0,'rgba(0,0,0,.7)');g.addColorStop(.58,'rgba(0,0,0,.41)');g.addColorStop(1,'#0000');
   f.save();f.globalCompositeOperation='destination-out';f.fillStyle=g;f.fillRect(x-173,y-173,346,346);f.restore();
   if(!p.melted){p.melted=true;cracks++}
   core=true
  }
  if(core||this.spilled&&hard&&contact||p.wet){
   p.wet=true;this.spilled=true;
   let rad=(hard?129:113)*(.69+.4*force);
   if(move>1)this.filling.pull(x,y,dx,dy);
   if(move>42)for(let i=1;i<move/40;i++)this.filling.push(x-dx*i*40/move,y-dy*i*40/move,rad,.68);
   this.filling.push(x,y,rad,Math.min(1.8,dt*3.5+Math.min(72,move)*.009+(core?.54:0)));
  }
  return cracks
 }
 animateChips(c,list,dt){
  const decay=Math.exp(-dt*7.6);
  for(const chip of this.chips){
   chip.age+=dt;
   for(const p of list){
    let dx=chip.x-p.x,dy=chip.y-p.y,d=(dx*dx+dy*dy)/46000;
    if(d>1)continue;
    const amount=(1-d)**2*p.force;
    chip.dx+=amount*(dx*dt*52+p.dx*7);
    chip.dy+=amount*(dy*dt*52+p.dy*7);
    chip.spin+=.4*amount*(dx*p.dy-dy*p.dx)/1000;chip.target=Math.max(.13,chip.target-amount*dt*.55)
   }
   chip.dx*=decay;chip.dy*=decay;chip.spin*=Math.exp(-dt*5);
   chip.a+=chip.spin*dt;chip.x=cap(chip.x+chip.dx*dt,135,865);chip.y=cap(chip.y+chip.dy*dt,127,879);
   chip.scale+=(chip.target-chip.scale)*(1-decay);
   const r=chip.r;
   c.save();c.translate(chip.x,chip.y);c.rotate(chip.a);c.scale(chip.scale,chip.scale);
   c.globalAlpha=chip.fade?cap(1-chip.age*.92):cap(chip.scale*2.8);
   c.drawImage(chip.image,-r,-r);c.restore()
  }
  this.chips=this.chips.filter(q=>!q.fade||q.age<1.09)
 }
 gloss(c,list,dt){
  c.save();
  for(const p of list){
   const {x,y,force:F}=p;
   // Fine tension ridges running out from the deepest part of the dimple.
   c.save();c.translate(x,y);c.rotate(.2+p.ax*.001);
   for(let k=0;k<7;k++){
    c.rotate(.8976);
    const reach=120+k*14,alpha=(.13+(k%3)*.078)*F*this.film.spec.ridges;
    let color=c.createLinearGradient(54,0,reach,0);color.addColorStop(0,'#fff0');color.addColorStop(.3,'rgba(255,255,255,'+alpha+')');color.addColorStop(1,'#fff0');
    c.fillStyle=color;c.beginPath();c.moveTo(43,0);c.quadraticCurveTo(109,-13,reach,0);c.quadraticCurveTo(114,-6,43,0);c.fill()
   }
   c.restore()
  }
  this.pops=this.pops.filter(p=>p.t<.36);
  for(let b of this.pops){
   b.t+=dt;
   c.globalAlpha=cap(1-b.t/.36);
   c.lineWidth=3.4;c.strokeStyle='#fffaffcc';c.beginPath();c.arc(b.x,b.y,b.r*(.8+b.t*2.2),0,Math.PI*2);c.stroke();
   c.fillStyle='#fff';c.beginPath();c.ellipse(b.x-b.r*.35,b.y-b.r*.46,b.r*.29,b.r*.15,-.8,0,6.29);c.fill()
  }
  c.restore()
 }
 paint(list,dt){
  const t=dt===0?this.frame:this.motion;
  t.clearRect(0,0,1000,1000);
  const p=list.find(q=>q.y>628&&Math.hypot(q.dx,q.dy)>1);
  if(p&&this.crumbs)this.scatter=.72;
  if(this.scatter>0&&dt){
   drawFull(t,this.film.plate);
   this.crumbs.draw(t,p?.x,p?.y,p?.force||0,p?.dx||0,p?.dy||0,dt);drawFull(t,this.shadow);
   this.scatter-=dt
  }else drawFull(t,this.back);
  if(this.spilled){
   if(this.hard){
    if(!this.under){
     const under=this.under=canvas2d(625,true);
     drawFull(under,this.food);under.globalCompositeOperation='source-in';
     let g=under.createRadialGradient(413,361,155,500,530,421);
     g.addColorStop(0,'#fff9e9');g.addColorStop(.5,'#fff6e7');g.addColorStop(.98,'#ac9474');under.fillStyle=g;under.fillRect(0,0,1000,1000)
    }
    drawFull(t,this.under)
   }
   this.filling.render(t);
   if(this.hard){
    if(this.rimDirty){
     const c=this.halo;
     c.clearRect(0,0,1000,1000);
     c.save();c.shadowColor=this.item.egg?'#fff9e5':'#ffefdbbf';
     c.shadowBlur=this.item.egg?10:6;c.shadowOffsetX=2;c.shadowOffsetY=3;
     drawFull(c,this.frost);drawFull(c,this.frost);
     c.shadowColor='#513318a3';c.shadowBlur=3;c.shadowOffsetX=1;c.shadowOffsetY=2;drawFull(c,this.frost);
     c.shadowColor='transparent';c.globalCompositeOperation='destination-in';drawFull(c,this.food);c.restore();
     this.rimDirty=false
    }
    drawFull(t,this.halo)
   }
  }
  drawFull(t,this.frost);
  if(this.chips.length)this.animateChips(t,list,dt);
  drawFull(t,this.wrapper);this.gloss(t,list,dt);
  return t
 }
}
