'use strict';
const byId=id=>document.getElementById(id),toy=byId('toy'),stage=byId('stage'),album=byId('album');
let ctx=toy.getContext('2d'), game, serial=0, lastT=0,raf=0,resolution=560,quietSince=0,loading=true;
let warp=null;
const fingers=new Map(),audioEngine=window.SquishAudio;
function read(k,d){try{return JSON.parse(localStorage.getItem('nieniele.'+k)??'null')??d}catch{return d}}
function save(k,v){try{localStorage.setItem('nieniele.'+k,JSON.stringify(v))}catch{}}
const materials=byId('materials');
const legacy=read('tried',[]),saved=read('craftTried',[]);
const played=new Set(Array.isArray(saved)?saved.filter(id=>CATALOG[id]?.id===id):[]);
if(Array.isArray(legacy)){
 for(const item of CATALOG)if(item.legacyId!=null&&legacy.includes(item.legacyId))played.add(item.id);
}
byId('total').textContent=CATALOG.length;
let currentBag=BAGS.find(b=>b.id===read('bag','skin'))||BAGS[0];
audioEngine.setBag(currentBag.id);
let soundOn=read('sound',true),haptic=read('haptic',true),lastBuzz=0;
const canBuzz=typeof navigator.vibrate==='function'&&matchMedia('(pointer:coarse)').matches;
const canExpand=document.fullscreenEnabled||document.webkitFullscreenEnabled;
let notifyTimer;
function toast(m){const el=byId('note');el.textContent=m;el.classList.add('visible');clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>el.classList.remove('visible'),1300)}
function icon(id,s){byId(id).querySelector('use').setAttribute('href','#'+s)}
function switches(){
 byId('matHint').textContent=soundOn?'点袋子就能换，捏过的痕迹会保留。':'已静音，点右上角的喇叭即可试听。';
 for(const [id,on,label,a,b] of [['sound',soundOn,'声音','speaker','quiet'],['listenSound',soundOn,'声音','speaker','quiet'],['buzz',haptic,'振动','phone','still']]){
  icon(id,on?a:b);byId(id).title=(on?'关闭':'开启')+label;byId(id).setAttribute('aria-pressed',String(on))
 }
}
if(!soundOn)audioEngine.enable(false);
switches();
byId('sound').onclick=byId('listenSound').onclick=()=>{
 soundOn=!soundOn;save('sound',soundOn);audioEngine.enable(soundOn);switches();
 if(soundOn){audioEngine.change();if(!audioEngine.unlock())toast('此浏览器不支持音效')}
};
byId('buzz').hidden=!canBuzz;
byId('buzz').onclick=()=>{
 haptic=!haptic;save('haptic',haptic);switches();if(haptic)navigator.vibrate([10,22,15]);else navigator.vibrate(0)
};
function buzz(ms){
 if(canBuzz&&haptic&&performance.now()-lastBuzz>66){navigator.vibrate(ms);lastBuzz=performance.now()}
}
byId('screen').hidden=!canExpand||canBuzz;
byId('screen').onclick=async()=>{
 try{
  let root=document.documentElement;
  if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)
 }catch{toast('当前窗口不支持全屏')}
};
for(let e of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(e,()=>{
 const full=!!(document.fullscreenElement||document.webkitFullscreenElement);
 icon('screen',full?'shrink':'expand');byId('screen').title=full?'退出全屏':'全屏'
});
function say(m){
 if(byId('hint').textContent!==m)byId('hint').textContent=m
}
function intro(item){
 return item.hint||[
 '按住拖动，捏碎外壳挤出夹心',
 '轻按奶霜，慢慢拉出夹心',
 '沿着边缘慢慢捏，让流心铺开',
 '按下再松手，试试果冻的弹力',
 '按住压扁，松手看它慢慢回弹'][item.group]
}
function baseFrame(){
 warp?.rest();
 const frame=game.paint([],0);
 if(toy.width!==game.n)toy.width=toy.height=game.n;
 ctx.clearRect(0,0,toy.width,toy.height);ctx.drawImage(frame.canvas,0,0)
}
async function pick(i,reason='next'){
 const id=++serial;
 i=(i+CATALOG.length)%CATALOG.length;const item=CATALOG[i];
 fingers.clear();cancelAnimationFrame(raf);raf=0;loading=true;
 const delay=setTimeout(()=>{if(id===serial){byId('loader').hidden=false;toy.style.opacity=0}},180);
 try{
  const [img,film]=await Promise.all([loadPic(item.src),filmFor(currentBag.id),document.fonts?.load('700 60px Song','捏捏乐手作咸鸭蛋肤感袋抱星垂耳兔').catch(()=>{})]);
  if(id!==serial)return;
  game=new Pouch(item,img,film);loading=false;
  byId('number').textContent=String(i+1).padStart(2,'0');byId('name').textContent=item.name;byId('series').textContent=SHELVES[item.series];
  say(intro(item));
  toy.setAttribute('aria-label',item.name+'，按住或拖动来捏，也可按空格键');
  toy.className='';toy.style.opacity=1;
  baseFrame();
  if(reason!=='start'){void toy.offsetWidth;toy.className=reason==='reset'?'refresh':'in'}
  byId('loader').hidden=true;
  resolution=Math.min(616,Math.max(416,Math.round(stage.clientWidth*1.18/2)*2));
  loadPic(CATALOG[(i+1)%CATALOG.length].src).catch(()=>{});
 }catch(err){
  if(id!==serial)return;
  console.error(err);loading=false;byId('loader').hidden=true;toy.style.opacity=1;
  toast('装袋失败，请重试')
 }finally{clearTimeout(delay)}
}
let selected=location.hash==='#real'?CATALOG.find(item=>item.series===5).id:0;
function choose(i,why){selected=(i+CATALOG.length)%CATALOG.length;audioEngine.change();buzz(10);pick(selected,why)}
byId('nextGame').onclick=()=>choose(selected+1);
byId('resetGame').onclick=()=>choose(selected,'reset');
function wake(){
 if(raf||!game||loading)return;lastT=performance.now()-14;quietSince=0;raf=requestAnimationFrame(frame)
}
function coords(e){
 const rect=stage.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width*1000-500,
 y=(e.clientY-rect.top)/rect.height*1000-520;
 return {x:cap(500+x*.99939-y*.0349,87,913),y:cap(520+y*.99939+x*.0349,90,910)}
}
function down(id,pt,power=.5){
 if(!game||loading||album.open||materials.open||fingers.size>=5)return;
 if(fingers.has(id)){
  const prev=fingers.get(id);if(!prev.ended)return;
  fingers.delete(id);fingers.set(Symbol(),prev)
 }
 audioEngine.unlock();buzz(10);
 const p={...pt,sx:pt.x,sy:pt.y,tx:pt.x,ty:pt.y,age:0,travel:0,dx:0,dy:0,power,force:.23,ended:false,popAt:.09,inside:false};
 fingers.set(id,p);audioEngine.press(game.item.style,pt.x*.001,cap(.32+power*.56));
 wake()
}
function up(id){
 const p=fingers.get(id);if(!p||p.ended)return;
 p.ended=true;
 if(p.age>.105&&Math.hypot(p.tx-p.x,p.ty-p.y)<2)lift(id,p)
}
function lift(id,p){
 game.skin.drop(p);fingers.delete(id);audioEngine.release(game.item.style,p.x*.001,p.force);
 if(game.item.group===3)buzz(7);
 if(!fingers.size){
  if(game.spilled&&game.item.legacyId!=null&&game.item.group===2)say('按住来回揉，把果汁推开');
  else if(game.spilled)say(game.item.group===0?'沿着裂缝拖动，把流心推开':game.item.group===2?'按住来回揉，把流心推开':'慢慢向两边拉开，再揉到一起');
  else if(game.item.group===3)say('试试连续轻戳，让水波晃起来');
  else if(game.item.group===4)say('换个位置按一按，留下软软的凹痕');
  else if(game.item.group===1)say('按得久一点，再向两边拉开')
 }
}
function stopTouches(){
 if(!game)return;
 for(let [id,p] of fingers)lift(id,p)
}
function stylus(e){return e.pointerType==='pen'?e.pressure:Math.max(.43,Math.min(.9,e.pressure||.5))}
toy.addEventListener('pointerdown',e=>{
 e.preventDefault();if(e.button!==0)return;
 if(toy.hasPointerCapture?.(e.pointerId)===false)try{toy.setPointerCapture(e.pointerId)}catch{}
 down(e.pointerId,coords(e),stylus(e))
});
toy.addEventListener('pointermove',e=>{
 let p=fingers.get(e.pointerId);if(!p||p.ended)return;
 let n=coords(e);p.tx=n.x;p.ty=n.y;p.power=stylus(e)
});
for(let kind of ['pointerup','pointercancel','lostpointercapture'])toy.addEventListener(kind,e=>up(e.pointerId));
toy.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',stopTouches);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTouches()});
function frame(now){
 raf=0;if(!game||loading)return;
 const start=performance.now(),dt=cap((now-lastT)/1000,.008,.048);lastT=now;
 let item=game.item, list=Array.from(fingers.values());
 for(let [id,p] of fingers){
  p.age+=dt;
  const dx=p.tx-p.x,dy=p.ty-p.y,k=Math.min(1,(52+dt*1270)/(Math.hypot(dx,dy)||1));
  p.x+=p.dx=dx*k;p.y+=p.dy=dy*k;
  const distance=Math.hypot(p.dx,p.dy);
  p.travel+=distance;
  p.force=cap((.37+.66*(1-Math.exp(-p.age*9)))*(.72+.53*p.power)+.054*Math.sin(p.age*9.4));
  if(!p.inside&&game.locates(p)){
   p.inside=true;
   if(!played.has(item.id)){played.add(item.id);save('craftTried',[...played]);if(played.size===CATALOG.length)toast(CATALOG.length+' 款捏捏，全部捏过啦！')}
  }
  if(distance>.47)audioEngine.rub(item.style,p.x*.001,cap(distance/(dt*1360)));
  let cracks=game.rupture(p,dt);
  if(cracks){
   audioEngine.crack(item.style,p.x*.001,cap(.26+cracks*.095));buzz(Math.min(26,7+cracks*2))
  }
  if(p.ended&&p.age>.112&&k===1)lift(id,p)
 }
 if(list.length)quietSince=0;else quietSince+=dt;
 let moving=game.skin.tick(list,dt);
 if(!list.length&&(!moving&&quietSince>(game.chips.length||game.scatter>0?1.18:.45)||quietSince>5.6)){baseFrame();return}
 let source=game.paint(list,dt);
 let painted=false;
 if(warp){
  try{painted=warp.paint(game.skin,source,Math.min(746,resolution+92))}
  catch{warp.rest();warp=null}
 }
 if(!painted){
  if(toy.width!==resolution)toy.width=toy.height=resolution;
  game.skin.render(ctx,source,resolution)
 }
 if(performance.now()-start>34&&resolution>370)resolution=Math.max(364,resolution-42);
 raf=requestAnimationFrame(frame)
}
function showShelf(tab){
 for(const b of byId('tabs').children)b.setAttribute('aria-pressed',String(+b.value===tab));
 const grid=byId('grid');grid.replaceChildren();
 for(const item of CATALOG.filter(c=>c.series===tab)){
  let b=document.createElement('button');b.className='tile';b.setAttribute('aria-current',String(item.id===selected));b.title=item.name+(played.has(item.id)?' · 已捏过':'');
  b.style.setProperty('--a',item.angle+'rad');
  b.innerHTML='<img src="'+item.src+'" alt="" draggable="false"><span>'+item.name+'</span>'+
  (played.has(item.id)?'<i class="tick" aria-label="已捏过"><svg><use href="#check"/></svg></i>':'');
  b.onclick=()=>{album.close();choose(item.id)};grid.append(b)
 }
 grid.scrollTop=0
}
SHELVES.forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;b.value=i;b.onclick=()=>showShelf(i);
 byId('tabs').append(b)
});
byId('library').onclick=()=>{
 stopTouches();byId('done').textContent='已捏 '+played.size+' / '+CATALOG.length;audioEngine.change();
 showShelf(CATALOG[selected].series);album.showModal();
 byId('grid').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
};
byId('surprise').onclick=()=>{
 const rest=CATALOG.filter(c=>!played.has(c.id)&&c.id!==selected);
 album.close();choose(rest.length?rest[Math.floor(Math.random()*rest.length)].id:selected+1+Math.floor(Math.random()*(CATALOG.length-1)))
};
byId('closeAlbum').onclick=()=>album.close();
album.addEventListener('click',e=>{
 if(e.target!==album)return;let r=album.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)album.close()
});
document.addEventListener('keydown',e=>{
 if(album.open||materials.open||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
 if((e.key===' '||e.key==='Enter')&&e.target.tagName!=='BUTTON'){
  e.preventDefault();down('key',{x:500+Math.random()*190-95,y:429+Math.random()*140})
 }else if(e.key==='ArrowRight')choose(selected+1);
 else if(e.key==='ArrowLeft')choose(selected-1);
 else if(e.key.toLowerCase()==='r')choose(selected,'reset')
});
document.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')up('key')});
pick(selected,'start').then(()=>{try{warp=elasticView(toy)}catch{warp=null}});

let auditionTimer=0,changeId=0;
function bagTitle(){
 byId('changeBag').title='当前为'+currentBag.name+'，点按换袋';
 byId('changeBag').setAttribute('aria-label','换袋，当前为'+currentBag.name)
}
bagTitle();
function listenTo(spec,row){
 if(!soundOn){byId('listenSound').focus();return}
 if(!audioEngine.unlock()){byId('matHint').textContent='这个浏览器暂时无法播放音效。';return}
 audioEngine.previewBag(spec.id);
 byId('bagList').querySelector('.listening')?.classList.remove('listening');
 clearTimeout(auditionTimer);row.classList.add('listening');
 auditionTimer=setTimeout(()=>row.classList.remove('listening'),1050)
}
async function swap(spec){
 const version=++changeId;
 if(!game||loading)return;
 if(currentBag===spec){materials.close();return}
 audioEngine.unlock();
 byId('matHint').textContent='正在换上'+spec.name+'…';
 try{
  const film=await filmFor(spec.id);
  if(version!==changeId||!materials.open)return;
  game.setBag(film);
  audioEngine.setBag(spec.id);currentBag=spec;save('bag',spec.id);bagTitle();
  materials.close();
  if(!raf)baseFrame();
  stage.classList.remove('wrapIn');void stage.offsetWidth;stage.classList.add('wrapIn');
  buzz(spec.id==='glitter'?18:9);audioEngine.previewBag(spec.id)
 }catch(error){
  if(version===changeId)byId('matHint').textContent='这个袋子还没装好，点一下重试。'
 }
}
function makeSwatch(row,spec,food){
 filmFor(spec.id).then((film)=>{
  if(!row.isConnected)return;
  const c=row.querySelector('canvas').getContext('2d');
  c.scale(.16,.16);drawFull(c,film.plate);
  c.save();c.shadowColor='#9f704c80';c.shadowOffsetY=3;c.shadowBlur=3;drawFull(c,food);c.restore();
  drawFull(c,film.top);
 }).catch(()=>{})
}
byId('changeBag').onclick=()=>{
 if(!game||loading)return;
 stopTouches();switches();audioEngine.unlock();
 const panel=byId('bagList');panel.replaceChildren();
 for(const spec of BAGS){
  const row=document.createElement('div'),on=currentBag===spec;
  row.className='bagRow'+(on?' chosen':'');
  row.style.setProperty('--canvasTint',spec.color);
  row.innerHTML='<button class="pickFilm" aria-pressed="'+on+'"><canvas width="160" height="160" aria-hidden="true"></canvas><span class="filmText"><strong>'+spec.name+(on?'<small><svg><use href="#check"/></svg>使用中</small>':'')+'</strong><span>'+spec.touch+'</span><span>'+spec.sound+'</span></span></button>'+
    '<button class="sample" aria-label="试听'+spec.name+'"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span>试听</span></button>';
  panel.append(row);makeSwatch(row,spec,game.food);
  row.querySelector('.pickFilm').onclick=()=>swap(spec);
  row.querySelector('.sample').onclick=()=>listenTo(spec,row)
 }
 materials.showModal();panel.scrollTop=0
};
materials.addEventListener('close',()=>{changeId++;clearTimeout(auditionTimer)});
byId('closeBags').onclick=()=>materials.close();
materials.addEventListener('click',e=>{
 if(e.target!==materials)return;
 const r=materials.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)materials.close()
});
