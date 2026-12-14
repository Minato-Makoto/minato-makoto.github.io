'use strict';
const $ = id => document.getElementById(id);
const {nodes, author, witness} = window.PortfolioCatalog;
const params = new URLSearchParams(location.search);
const narrow = matchMedia('(max-width: 960px)');
const parts = {main:$('hero'),left:$('dossier'),right:$('witness')};
const bounds = (v,min,max) => Math.min(max,Math.max(min,v));
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const defaultPoints = [
  [800,450,272], [493,211,192], [1107,211,192], [380,450,200], [1220,450,200],
  [800,122,186], [800,766,186], [151,255,180], [1449,255,180],
  [151,645,180], [1449,645,180], [493,689,192], [1107,689,192]
];
const edges = [[0,1],[0,2],[0,3],[0,4],[0,11],[0,12],[1,5],[2,5],[11,6],[12,6],
  [1,7],[2,8],[11,9],[12,10],[3,7],[3,9],[4,8],[4,10]];
// Six open tracks extend as new entries are appended to the catalog.
const arms = [[7,-1,-1],[8,1,-1],[9,-1,1],[10,1,1],[5,0,-1],[6,0,1]];
for(let i=defaultPoints.length;i<nodes.length;i++){
  const arm=arms[(i-13)%arms.length], [parent,dx,dy]=arm;
  const [x,y]=defaultPoints[parent];
  defaultPoints.push([x+dx*330,y+dy*(dx?120:275),186]);
  edges.push([parent,i]);
  arm[0]=i;
}
const xRange=Math.max(1300,...defaultPoints.map(([x])=>Math.abs(x-800)+390));
const yRange=Math.max(840,...defaultPoints.map(([,y])=>Math.abs(y-450)+310));
const zoomMin=Math.max(.01,Math.min(.38,Math.floor(40000/Math.max(xRange,yRange*1.8))/100));
const zoomMax=3;
function defaults(){
  return {
    cards:Object.fromEntries(nodes.map(({id},i)=>{
      const [x,y,width]=defaultPoints[i];
      return [id,{x,y,width,scale:1}];
    })),
    scene:{zoom:1,size:1,pitch:9,roll:-2.5,x:0,y:0,blur:9,dim:.29,parallax:1,
      auraHeight:43,auraIntensity:1.12,cCrimson:'#ec1237',cEmber:'#ff3557',cIvory:'#f8f1e6',cRift:'#9848ea',
      flight:510,tether:320,wipe:300,slash:true,bolt:true,onTwos:false,reduced:params.get('motion')==='reduced'},
    hud:{mainWidth:626,mainScale:1,mainX:0,mainY:0,hudWidth:378,hudScale:1,
      leftScale:1,leftX:37,leftY:28,leftRy:17,leftRz:-3,
      rightScale:1,rightX:37,rightY:-16,rightRy:-17,rightRz:3,socketY:48},
    note:''
  };
}
const layout=defaults(), scene=layout.scene, hud=layout.hud;
const fx=createFX(scene,parts.main);
let active=-1, hover=-1, fit=1, ui=1, flight=null, editing=false, dragging=null;
let tx=0,ty=0,px=0,py=0,zoom=1,camX=0,camY=0;
const cards=[],ticks=[],routes=[];
const point=i=>layout.cards[nodes[i].id];
function still(node){
  if(node.code==='00'||(node.code!=='04'&&!window.previewCodes.includes(node.code)))
    return '<span class="insignia"><img alt="" draggable="false" src="mark.svg"></span>';
  const src=node.code==='04'?'roster.svg':'stills/'+node.code+'.jpg';
  return `<img alt="" draggable="false" data-code="${esc(node.code)}" src="${esc(src)}">`;
}
const pad=i=>String(i).padStart(2,'0');
const labels=['Hồ sơ','Phim thương hiệu','Sự kiện','Music video','Chiến dịch','Recap','TVC','Music video','Phim thương hiệu','Quảng cáo','Hậu trường','TVC','Talkshow'];
const category=i=>labels[i]||nodes[i].category.split(' · ')[0];
function svgElement(tag,attrs,host){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  host.append(el);
  return el;
}
document.addEventListener('error',e=>{
  const img=e.target;
  if(img instanceof HTMLImageElement&&img.hasAttribute('data-code')){
    img.removeAttribute('data-code');
    img.parentElement.classList.add('missing');
    img.src='mark.svg';
  }
},true);
function build(){
  let markers='';
  for(let y=-950;y<=1850;y+=100)for(let x=-1350;x<=2950;x+=100)markers+=`M${x-4} ${y}h8m-4 -4v8`;
  svgElement('path',{d:markers,stroke:'#ffcae14a','stroke-width':1.25},$('routes'));
  const tracks=[...edges,...arms.map(([a,dx,dy])=>[a,null,dx,dy]),[3,null,-1,0],[4,null,1,0]];
  tracks.forEach(([a,b,dx,dy],i)=>{
    const pair=['wire','packet'].map(c=>svgElement('path',{class:c},$('routes')));
    pair[1].style.animationDelay=-i*.37+'s';
    if(b===null)pair.forEach(el=>el.classList.add('outbound'));
    const joint=svgElement('path',{class:'junction',d:'M0 -6 L6 0 L0 6 L-6 0 Z'},$('routes'));
    routes.push({a,b,pair,dx,dy,joint});
  });
  nodes.forEach((node,i)=>{
    const card=document.createElement('button');
    card.className='card'+(i===0?' hub':'');
    card.dataset.index=i;
    card.setAttribute('aria-label',node.code+' '+node.title);
    card.innerHTML=`<span class="chassis"><span class="strip"><em>${esc(node.code)}</em>${esc(category(i))}</span>
      <span class="still">${still(node)}</span><span class="date">${esc(node.year)}</span>
      <span class="name">${esc(node.title)}</span><i class="socket left"></i><i class="socket right"></i></span>`;
    card.onpointerenter=()=>{if(active<0&&!dragging)light(i)};
    card.onpointerleave=()=>{if(active<0&&hover===i&&!dragging)light(-1)};
    card.onfocus=()=>{if(card.matches(':focus-visible')&&active<0)light(i)};
    card.onblur=()=>{if(active<0&&hover===i)light(-1)};
    card.onclick=()=>{if(!blockClick)go(i)};
    $('cards').append(card);
    cards.push(card);
    const tick=document.createElement('button');
    tick.textContent=node.code;
    tick.title=node.title;
    tick.setAttribute('aria-label',node.title);
    tick.onclick=()=>go(i);
    $('rail').append(tick);
    ticks.push(tick);
  });
}
function light(i){
  hover=i;
  fx.light(i>=0?cards[i]:null);
  for(const {a,b,pair,joint} of routes){
    for(const path of [...pair,joint])path.classList.toggle('hot',a===i||b===i);
  }
  updateNavigation();
}
function updateNavigation(){
  const index=active>=0?active:hover;
  ticks.forEach((t,i)=>t.classList.toggle('active',i===index));
  if(index>=0){
    const rail=$('rail'),item=ticks[index];
    if(item.offsetLeft<rail.scrollLeft||item.offsetLeft+item.offsetWidth>rail.scrollLeft+rail.clientWidth)
      rail.scrollLeft=item.offsetLeft-(rail.clientWidth-item.offsetWidth)/2;
  }
  $('prev').disabled=active<0;
  $('next').disabled=active===nodes.length-1;
  $('level').textContent=active<0?'BẢN ĐỒ':active===0?'HỒ SƠ':'TÁC PHẨM';
  $('counter').textContent=active<0?nodes.length+' TRẠM':active===0?'00':pad(active)+' / '+pad(nodes.length-1);
  $('bleed').textContent=active<0?'ARKSHIFT':pad(active);
  $('caption').firstElementChild.textContent=index<0?'Chọn tác phẩm':nodes[index].title;
  $('caption').lastElementChild.textContent=active>=0?'← →  Chuyển trạm   /   Esc  Quay lại':index<0?'Cuộn để zoom · Kéo để di chuyển':'Click để mở trạm  '+pad(index);
}
function route(ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,cut=Math.min(Math.abs(dx),Math.abs(dy));
  const x=(dx-Math.sign(dx)*cut)/2,y=(dy-Math.sign(dy)*cut)/2;
  return `M${ax} ${ay}L${ax+x} ${ay+y}L${bx-x} ${by-y}L${bx} ${by}`;
}
function placeCards(){
  cards.forEach((card,i)=>{
    const {x,y,width,scale}=point(i);
    Object.assign(card.style,{left:x+'px',top:y+'px'});
    card.style.setProperty('--width',width+'px');
    card.style.setProperty('--scale',scale*scene.size);
  });
  for(const {a,b,pair,dx,dy,joint} of routes){
    const u=point(a);
    let d,mx,my;
    if(b===null){
      mx=u.x+dx*(dy?182:234);
      my=u.y+(dx?0:dy*150);
      const bevel=dx*dy?120:0;
      d=`M${u.x} ${u.y}L${mx} ${my}l${dx*bevel} ${dy*bevel}l${dx*2800} ${dx?0:dy*2000}`;
    }else{
      const v=point(b);
      d=route(u.x,u.y,v.x,v.y);
      mx=(u.x+v.x)/2;my=(u.y+v.y)/2;
    }
    pair.forEach(path=>path.setAttribute('d',d));
    joint.setAttribute('transform',`translate(${mx} ${my})`);
  }
}
function apply(){
  fit=Math.min((innerWidth-48)/1680,(innerHeight-104)/926);
  ui=Math.min(innerWidth/1610,(innerHeight-132)/605,1.35);
  const css=document.body.style;
  const write=(k,v)=>css.setProperty('--'+k,v);
  write('ui',ui);
  for(const [k,v] of Object.entries(hud)){
    if(k==='hudScale')continue;
    if(k.endsWith('Scale'))write(k,k==='mainScale'?v:v*hud.hudScale);
    else if(k.endsWith('Ry')||k.endsWith('Rz'))write(k,v+'deg');
    else if(k==='socketY')write(k,v+'%');
    else write(k,v+'px');
  }
  write('red',scene.cCrimson);write('hot',scene.cEmber);write('violet',scene.cRift);write('paper',scene.cIvory);
  write('dim',scene.dim);write('blur',scene.blur+'px');
  document.body.classList.toggle('reduced',scene.reduced);
  placeCards();
  updateZoom();
  if(scene.reduced)finishTransition();
  else if(active>=0&&!flight)tether(1);
}
function row(k,v){return `<div class="row"><b>${esc(k)}</b><span>${esc(v)}</span></div>`}
function fill(node){
  $('code').textContent=node.code;
  $('category').textContent=node.category;
  $('year').textContent=node.year;
  $('title').textContent=node.title;
  $('credit').innerHTML=`<span>${esc(node.role)}</span><b>${esc(node.client)}</b>`;
  $('poster').innerHTML=still(node);
  $('file-heading').textContent=node.dossier?'Hồ sơ':'Sản xuất';
  $('file-no').textContent='Nº '+node.code;
  const d=node.dossier;
  let meta=d?.timeline?.map(x=>row(x.period,x.role)).join('')??d?.roster?.map(x=>row(x.brand,x.detail)).join('');
  if(!d)meta=row('Thể loại',category(active))+row('Thực hiện',node.year)+row('Nguồn phim',node.mediaType==='youtube'?'YouTube':'Google Drive');
  $('description').innerHTML=`<p>${esc(node.seoDescription)}</p>`+meta;
  $('description').scrollTop=0;
  $('actions').innerHTML=d?contactLinks():`<a href="${esc(node.video.sourceUrl)}" target="_blank" rel="noopener">Xem trên ${node.mediaType==='youtube'?'YouTube':'Drive'} ↗</a>`;
  $('play').textContent=d?'◆  Mở hồ sơ':'▶  Xem phim';
  $('choices').querySelector('[data-act=media]').textContent=$('play').textContent.slice(3);
  $('log').replaceChildren();
  for(const btn of $('choices').children)btn.classList.remove('picked');
  say('greeting');
}
function contactLinks(){return `<a href="mailto:${esc(author.email)}">Email ↗</a> <a href="tel:${esc(author.phoneE164)}">Gọi điện ↗</a>`}
function closeMedia(){
  document.body.classList.remove('viewing');
  $('media').replaceChildren();
  $('media').hidden=true;
  $('choices').querySelector('[data-act=media]').textContent=$('play').textContent.slice(3);
  $('close-media')?.remove();
}
function media(){
  if(active<0)return;
  if(!$('media').hidden){closeMedia();return}
  const n=nodes[active],d=n.dossier;
  document.body.classList.add('viewing');
  $('media').hidden=false;
  if(d){
    $('media').innerHTML='<div class="sheet">'+(d.kind==='profile'
      ?`<p>${esc(d.quote)}</p>`+d.skills.map(s=>`<div class="row">${esc(s.label)}<progress max="100" value="${s.pct}"></progress>${s.pct}%</div>`).join('')+contactLinks()
      :`<p><b>${esc(d.heading)}</b></p><p>${esc(d.leadLabel)} ${esc(d.leadText)}</p>${esc(d.scopeLabel)} ${esc(d.scopeText)}`)+'</div>';
  }else{
    const frame=document.createElement('iframe');
    const url=new URL(n.video.embedUrl);
    if(n.video.provider==='youtube')url.searchParams.set('autoplay','1');
    frame.title=n.title;frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;
    frame.src=url.href;
    $('media').append(frame);
  }
  const close=document.createElement('button');
  close.id='close-media';close.textContent='Đóng ×';close.onclick=closeMedia;
  $('hero').querySelector('.crown').append(close);
  $('choices').querySelector('[data-act=media]').textContent=d?'Đóng hồ sơ':'Đóng video';
}
let chatTimer,finishLine;
function say(slot,question){
  if(question)finishLine?.();
  clearTimeout(chatTimer);
  const node=nodes[active],box=$('log');
  if(question){
    const q=document.createElement('p');q.className='q';q.textContent=question;box.append(q);
  }
  const text=slot==='contact'?witness.contactPromptReply:node[slot];
  const face=slot==='contact'?witness.dialogueExpressions.contact:witness.dialogueExpressions.byNodeId[node.id]?.[slot];
  const line=document.createElement('p');box.append(line);
  const chars=Array.from(new Intl.Segmenter('vi').segment(text),x=>x.segment);
  const started=performance.now();
  function step(complete=false){
    const count=complete||scene.reduced?chars.length:3+Math.floor((performance.now()-started)/8);
    line.textContent=chars.slice(0,count).join('');
    if(count<chars.length)chatTimer=setTimeout(step,24);
    else{
      finishLine=null;
      line.onclick=null;
      line.textContent+=' '+(face||'');
      if(slot==='contact')line.insertAdjacentHTML('beforeend','<br>'+contactLinks());
    }
    box.scrollTop=box.scrollHeight;
  }
  line.onclick=finishLine=()=>{clearTimeout(chatTimer);step(true)};
  step();
}
$('choices').onclick=e=>{
  const key=e.target.dataset.act;
  if(key==='media')media();
  else if(key){
    for(const btn of $('choices').children)btn.classList.toggle('picked',btn===e.target);
    say(key,e.target.textContent);
  }
};
$('play').onclick=media;

const links=['left','right'].map(side=>{
  const wave=svgElement('path',{stroke:'var(--red)','stroke-width':6,fill:'none',pathLength:1},$('tethers'));
  const core=svgElement('path',{stroke:'var(--paper)','stroke-width':2,fill:'none',pathLength:1},$('tethers'));
  const head=svgElement('circle',{r:6,fill:'var(--paper)'},$('tethers'));
  return {wave,core,head,side,src:$('hero').querySelector('.socket.'+side),dst:parts[side].querySelector('.socket')};
});
function center(el){
  const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];
}
function tether(progress,impact=false){
  if(narrow.matches)return;
  links.forEach(({wave,core,head,src,dst})=>{
    const [x,y]=center(src),[u,v]=center(dst);
    const path=route(x,y,u,v);
    for(const p of [wave,core]){
      p.setAttribute('d',path);
      p.style.strokeDasharray='1';p.style.strokeDashoffset=1-progress;
    }
    head.style.display=progress>0&&progress<1?'':'none';
    if(progress>0&&progress<1){
      const edge=core.getPointAtLength(core.getTotalLength()*progress);
      head.setAttribute('cx',edge.x);head.setAttribute('cy',edge.y);
    }
    if(impact){
      fx.sparks(u,v,{n:12,speed:235,dur:290});
      fx.glint(u,v,{r:32,dur:250});
      if(scene.bolt)fx.bolt(x,y,u,v,{dur:190});
    }
  });
}
function finishTransition(){
  flight=null;
  parts.main.style.transform='';
  parts.main.style.opacity='';
  for(const wing of [parts.left,parts.right])wing.style.clipPath='';
  if(active>=0)tether(1);
}
function arrive(origin){
  finishTransition();
  if(scene.reduced)return;
  const r=parts.main.getBoundingClientRect();
  flight={time:performance.now(),duration:origin?scene.flight:scene.flight*.62,impact:false,
    dx:origin?origin.left+origin.width/2-r.left-r.width/2:0,
    dy:origin?origin.top+origin.height/2-r.top-r.height/2:42,
    factor:origin?origin.width/r.width:.86,base:getComputedStyle(parts.main).transform};
  if(flight.base==='none')flight.base='';
  if(scene.slash){
    fx.slash(r.left-24,r.bottom-24,r.right+20,r.top+18,{delay:flight.duration*.55,dur:300,width:18,bend:32});
    fx.sparks(r.right,r.top,{n:14,delay:flight.duration*.84});
  }
  animateArrival(flight.time);
}
function animateArrival(now){
  const f=flight,elapsed=Math.max(0,now-f.time);
  const t=bounds(elapsed/f.duration,0,1),q=(1-t)**3;
  if(t<1){
    parts.main.style.transform='translate('+f.dx*q+'px,'+f.dy*q+'px) '+f.base+' scale('+(1+(f.factor-1)*q)+')';
    parts.main.style.opacity=.55+.45*t;
  }else{parts.main.style.transform='';parts.main.style.opacity=''}
  const link=bounds((elapsed-f.duration)/scene.tether,0,1);
  tether(link,link===1&&!f.impact);
  if(link===1)f.impact=true;
  const p=bounds((elapsed-f.duration-scene.tether)/scene.wipe,0,1);
  const cut=(1-p)**2*120;
  parts.left.style.clipPath='polygon('+cut+'% -20%,120% -20%,120% 120%,'+(cut-20)+'% 120%)';
  parts.right.style.clipPath='polygon(-20% -20%,'+(100-cut)+'% -20%,'+(120-cut)+'% 120%,-20% 120%)';
  if(p===1)finishTransition();
}
function go(i,historyMode='push'){
  if(i===active||!Number.isInteger(i)||i< -1||i>=nodes.length)return;
  const origin=active<0&&i>=0?cards[i].getBoundingClientRect():null;
  fx.cancel();closeMedia();clearTimeout(chatTimer);finishTransition();
  active=i;
  light(-1);
  document.body.dataset.mode=i<0?'map':'node';
  $('detail').inert=i<0;$('field').inert=i>=0;
  document.title='Arkshift • '+(i<0?author.name:nodes[i].title);
  if(historyMode){
    const url=new URL(location.href);
    if(i<0)url.searchParams.delete('focus');else url.searchParams.set('focus',i);
    history[historyMode+'State']({},'',url);
  }
  if(i>=0){
    $('detail').scrollTop=0;fill(nodes[i]);fx.light(parts.main);arrive(origin);
  }
  if(!$('studio').hidden)showTab(i<0?'map':'main');
}
function fromURL(){
  const q=new URLSearchParams(location.search);
  go(q.has('focus')?Number(q.get('focus')):-1,null);
}
window.onpopstate=fromURL;
$('brand').onclick=$('back').onclick=()=>go(-1);
$('prev').onclick=()=>go(active-1);
$('next').onclick=()=>go(active+1);
function updateZoom(){
  $('magnification').textContent=Math.round(scene.zoom*100)+'%';
  $('zoom-out').disabled=scene.zoom<=zoomMin;
  $('zoom-in').disabled=scene.zoom>=zoomMax;
}
// Reverse the perspective projection onto the map before zooming or panning.
function planeOffset(x,y){
  const m=new DOMMatrix(getComputedStyle($('plane')).transform);
  const p=parseFloat(getComputedStyle($('field')).perspective);
  x-=innerWidth/2;y-=innerHeight/2;
  const a=m.m11+x*m.m13/p,b=m.m21+x*m.m23/p;
  const c=m.m12+y*m.m13/p,d=m.m22+y*m.m23/p;
  const det=a*d-b*c;
  return {x:zoom*(x*d-y*b)/det,y:zoom*(y*a-x*c)/det};
}
function moveCamera(x,y,z){
  scene.zoom=bounds(z,zoomMin,zoomMax);
  scene.x=bounds(x,-xRange,xRange);
  scene.y=bounds(y,-yRange,yRange);
  updateZoom();
  if(!$('studio').hidden||editing){markDirty();syncInputs()}
}
function zoomAt(factor,x=innerWidth/2,y=innerHeight/2){
  const z=bounds(Math.round(scene.zoom*factor*100)/100,zoomMin,zoomMax);
  if(z===scene.zoom)return;
  const offset=planeOffset(x,y),delta=1/z-1/scene.zoom;
  moveCamera(scene.x+offset.x*delta,scene.y+offset.y*delta,z);
}
function fitMap(){
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  cards.forEach((card,i)=>{
    const {x,y,width,scale}=point(i),w=(width/2+18)*scale*scene.size,h=(card.offsetHeight/2+20)*scale*scene.size;
    left=Math.min(left,x-w);right=Math.max(right,x+w);
    top=Math.min(top,y-h);bottom=Math.max(bottom,y+h);
  });
  // Allow for the tilted edges of the plane when fitting extended branches.
  const z=Math.min(1,1560/(right-left),885/(bottom-top));
  moveCamera(800-(left+right)/2,450-(top+bottom)/2,Math.floor(z*100)/100);
}
$('zoom-in').onclick=()=>zoomAt(1.2);
$('zoom-out').onclick=()=>zoomAt(1/1.2);
$('fit').onclick=fitMap;
$('field').addEventListener('wheel',e=>{
  if(active>=0||e.ctrlKey||e.metaKey||narrow.matches||!e.deltaY||dragging)return;
  e.preventDefault();
  const pixels=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1);
  zoomAt(Math.exp(-bounds(pixels,-320,320)*.00165),e.clientX,e.clientY);
},{passive:false});
window.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveLayout();return}
  if(e.target.closest('input,select,textarea')){if(e.key==='Escape')e.target.blur();return}
  if(active<0&&!narrow.matches&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    if(e.key==='0')fitMap();
    if(e.key==='+'||e.key==='=')zoomAt(1.2);
    if(e.key==='-')zoomAt(1/1.2);
  }
  if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();toggleStudio();return}
  if(e.key==='Escape'){if(!$('media').hidden)closeMedia();else go(-1)}
  if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){
    e.preventDefault();go(active+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1));
  }
});
let blockClick=false;
window.addEventListener('pointerdown',e=>{
  if(e.button!==0||dragging)return;
  const card=e.target.closest('.card'),panel=e.target.closest('.panel');
  const move=editing||e.altKey;
  if(e.target.closest('#studio,header,footer,#media')||narrow.matches)return;
  if(card&&!move)return;
  if(panel&&(!move||e.target.closest('button,a,input')))return;
  if(!card&&!panel&&!e.target.closest('#field'))return;
  const kind=card?'card':panel?'hud':'pan',el=card||panel||$('field');
  const index=card?Number(card.dataset.index):0;
  if(move&&card){selected=index;if(!$('studio').hidden)showTab('map')}
  if(panel&&!$('studio').hidden)showTab(panel===parts.main?'main':'wings');
  if(panel)finishTransition();
  const part=panel?.dataset.part;
  el.setPointerCapture(e.pointerId);
  const anchor=planeOffset(e.clientX,e.clientY);
  dragging={el,index,part,kind,anchor,id:e.pointerId,x:e.clientX,y:e.clientY,
    grabX:e.offsetX,grabY:e.offsetY,ox:panel?hud[part+'X']:scene.x,oy:panel?hud[part+'Y']:scene.y};
});
window.addEventListener('pointermove',e=>{
  if(!dragging){
    if(!e.target.closest('#studio')&&!editing){
      tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1;
    }
    return;
  }
  const d=dragging;
  if(e.pointerId!==d.id)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<4)return;
  d.moved=true;d.el.classList.add('dragging');
  if(d.kind==='card'){
    const p=point(d.index),scale=new DOMMatrix(getComputedStyle(d.el).transform).a;
    p.x=bounds(Math.round(p.x+(e.offsetX-d.grabX)*scale),800-xRange,800+xRange);
    p.y=bounds(Math.round(p.y+(e.offsetY-d.grabY)*scale),450-yRange,450+yRange);
    placeCards();
  }else if(d.kind==='hud'){
    hud[d.part+'X']=bounds(Math.round(d.ox+dx*(d.part==='right'?-1:1)),-innerWidth,innerWidth);
    hud[d.part+'Y']=bounds(Math.round(d.oy+dy),-innerHeight,innerHeight);
    apply();tether(1);
  }else{
    const here=planeOffset(e.clientX,e.clientY);
    moveCamera(d.ox+(here.x-d.anchor.x)/scene.zoom,d.oy+(here.y-d.anchor.y)/scene.zoom,scene.zoom);
    return;
  }
  markDirty();syncInputs();
});
function endDrag(e){
  if(!dragging||dragging.id!==e.pointerId)return;
  if(dragging.moved){
    blockClick=true;setTimeout(()=>blockClick=false,0);
    dragging.el.classList.remove('dragging');
  }
  dragging=null;
}
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);
window.addEventListener('resize',()=>{finishTransition();apply();if(active>=0)tether(1)});
let last=0,lastPose='';
function frame(now){
  const delta=Math.min(now-last,64);last=now;
  const k=scene.reduced||dragging||(active<0&&(editing||!$('studio').hidden))?1:1-Math.exp(-delta/95);
  const focus=active>=0?point(active):null;
  const follow=!scene.reduced&&!editing&&!dragging&&$('studio').hidden&&!focus;
  if(!dragging){
    px+=((follow?tx*scene.parallax:0)-px)*k;
    py+=((follow?ty*scene.parallax:0)-py)*k;
  }
  camX+=((focus?800-focus.x:scene.x)-camX)*k;
  camY+=((focus?450-focus.y:scene.y)-camY)*k;
  const target=focus?1.75:scene.zoom;
  zoom=1/(1/zoom+(1/target-1/zoom)*k);
  if(!narrow.matches){
    const pose=`rotateX(${(scene.pitch-py*1.35).toFixed(3)}deg) rotateY(${(px*1.8).toFixed(3)}deg) rotateZ(${scene.roll}deg) scale(${(fit*zoom).toFixed(6)}) translate(${camX.toFixed(2)}px,${camY.toFixed(2)}px)`;
    if(pose!==lastPose){$('plane').style.transform=pose;lastPose=pose}
  }
  if(flight)animateArrival(now);
  fx.frame(now);
  requestAnimationFrame(frame);
}
const alignTethers=new ResizeObserver(()=>{if(active>=0&&!flight)tether(1)});
Object.values(parts).forEach(part=>alignTethers.observe(part));
