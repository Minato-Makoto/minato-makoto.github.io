'use strict';
let selected=0,tab='map',dirty=false,busy=false,toastId;
const studio=$('studio'),inspector=$('inspector');
function notice(msg){
  $('status').textContent=msg;
  clearTimeout(toastId);
  $('notice').textContent=studio.hidden?msg:'';
  toastId=setTimeout(()=>$('notice').textContent='',3300);
}
function markDirty(){
  dirty=true;
  $('status').textContent='Đã thay đổi · Chưa lưu';
}
function toggleStudio(force){
  studio.hidden=force===undefined?!studio.hidden:!force;
  $('studio-toggle').setAttribute('aria-expanded',!studio.hidden);
  if(!studio.hidden)showTab(active<0?'map':'main');
}
$('studio-toggle').onclick=()=>toggleStudio();
$('hide').onclick=()=>toggleStudio(false);
$('dock').onclick=()=>{
  const left=studio.getBoundingClientRect().left<innerWidth/2;
  Object.assign(studio.style,{left:left?'auto':'12px',right:left?'12px':'auto',top:'72px'});
};
$('handle').onpointerdown=e=>{
  if(e.target.closest('button'))return;
  const rect=studio.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top;
  $('handle').setPointerCapture(e.pointerId);
  $('handle').onpointermove=ev=>{
    Object.assign(studio.style,{right:'auto',left:bounds(ev.clientX-dx,0,innerWidth-rect.width)+'px',top:bounds(ev.clientY-dy,0,innerHeight-rect.height)+'px'});
  };
  $('handle').onlostpointercapture=()=>$('handle').onpointermove=null;
};
window.addEventListener('resize',()=>Object.assign(studio.style,{left:'auto',right:'12px',top:'72px'}));
$('move').onclick=()=>{
  editing=!editing;
  $('move').classList.toggle('chosen',editing);
  document.body.classList.toggle('moving',editing);
};
$('grid').onclick=()=>$('grid').classList.toggle('chosen',document.body.classList.toggle('grid'));
$('replay').onclick=()=>{
  if(active<0)return notice('Mở một trạm để xem chuyển cảnh');
  closeMedia();fx.cancel();fx.light(parts.main);arrive(null);
};
$('tabs').onclick=e=>{if(e.target.dataset.tab)showTab(e.target.dataset.tab)};
function group(heading,obj,fields){
  const title=document.createElement('h3');title.textContent=heading;inspector.append(title);
  for(const [name,key,min,max,step=1] of fields){
    const row=document.createElement('label');
    row.textContent=name;
    const input=document.createElement('input');
    input.dataset.param=key;
    input.type=typeof obj[key]==='boolean'?'checkbox':typeof obj[key]==='string'?'color':'range';
    if(input.type==='range'){
      Object.assign(input,{min,max,step});
      const n=document.createElement('input');
      Object.assign(n,{type:'number',step,min,max,value:obj[key]});
      n.setAttribute('aria-label',name+' • Giá trị');
      n.onchange=()=>{if(n.value!==''){input.value=n.value;input.oninput()}else n.value=obj[key]};
      row.append(n);
    }
    input.setAttribute('aria-label',name);
    row.append(input);
    input.sync=()=>{
      if(input.type==='checkbox')input.checked=obj[key];
      else input.value=obj[key];
      if(row.firstElementChild!==input)row.firstElementChild.value=Number(obj[key].toFixed(2));
    };
    input.oninput=()=>{
      obj[key]=input.type==='checkbox'?input.checked:input.type==='color'?input.value:Number(input.value);
      input.sync();markDirty();apply();
      if(active>=0){finishTransition();tether(1)}
    };
    input.sync();
    inspector.append(row);
  }
}
function showTab(name){
  tab=name;inspector.replaceChildren();
  for(const btn of $('tabs').children)btn.classList.toggle('chosen',btn.dataset.tab===tab);
  if(tab==='map'){
    const select=document.createElement('select');select.id='station';select.setAttribute('aria-label','Thẻ cần chỉnh');
    nodes.forEach((n,i)=>select.add(new Option(n.code+'  '+n.title,i)));
    select.value=selected;
    select.onchange=()=>{selected=Number(select.value);showTab('map')};
    inspector.append(select);
    group('Thẻ '+pad(selected)+' · Alt + kéo',point(selected),[
      ['Tọa độ X','x',800-xRange,800+xRange],['Tọa độ Y','y',450-yRange,450+yRange],['Chiều rộng','width',130,620],['Tỉ lệ','scale',.5,1.8,.01]]);
    group('Khung gốc 1600 × 900',scene,[['Tỉ lệ chung các thẻ','size',.5,1.5,.01],['Thu phóng','zoom',zoomMin,zoomMax,.01],
      ['Góc nhìn X','pitch',-25,45,.5],['Góc xoay Z','roll',-12,12,.1],['Thị sai','parallax',0,2,.05],
      ['Dịch ngang','x',-xRange,xRange],['Dịch dọc','y',-yRange,yRange]]);
  }else if(tab==='main'){
    group('Khung phim · tâm màn hình',hud,[['Ngang','mainX',-innerWidth,innerWidth],['Dọc','mainY',-innerHeight,innerHeight],
      ['Tỉ lệ','mainScale',.5,1.7,.01],['Chiều rộng','mainWidth',360,1000]]);
    group('Nền khi vào trạm',scene,[['Độ mờ (px)','blur',0,28],['Độ sáng','dim',0,1,.01]]);
  }else if(tab==='wings'){
    group('Hai cánh HUD',hud,[['Tỉ lệ tổng','hudScale',.5,1.6,.01],['Chiều rộng','hudWidth',290,600],['Cổng nối (%)','socketY',5,95]]);
    for(const side of ['left','right'])group(side==='left'?'Trái · Thông tin':'Phải · Witness',hud,[
      ['Lề ngoài',side+'X',-innerWidth,innerWidth],['Dịch dọc',side+'Y',-innerHeight,innerHeight],['Tỉ lệ riêng',side+'Scale',.5,1.6,.01],
      ['Góc Y',side+'Ry',-45,45,.5],['Góc Z',side+'Rz',-20,20,.1]]);
  }else{
    group('Lửa & chuyển cảnh',scene,[['Cường độ','auraIntensity',0,2.2,.01],['Chiều cao','auraHeight',10,80],
      ['Bay vào (ms)','flight',100,1600,10],['Nối dây (ms)','tether',100,1200,10],['Mở cánh (ms)','wipe',100,1200,10],
      ['Vệt chém','slash'],['Tia điện','bolt'],['Lửa 12 fps','onTwos'],['Giảm chuyển động','reduced']]);
    group('Bảng màu',scene,[['Đỏ lõi','cCrimson'],['Đỏ sáng','cEmber'],['Ngà','cIvory'],['Tím','cRift']]);
  }
}
function syncInputs(){inspector.querySelectorAll('[data-param]').forEach(el=>el.sync())}
$('note').oninput=()=>{layout.note=$('note').value;markDirty()};
function snapshot(){
  const rect=el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return {x,y,width,height};
  };
  return {schema:'arkshift.layout.v1',...layout,
    viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,mode:narrow.matches?'stack':'plane',fit,ui},
    focus:active<0?null:nodes[active].id,
    measured:{
      cards:active<0?Object.fromEntries(cards.map((el,i)=>[nodes[i].id,rect(el.querySelector('.chassis'))])):null,
      hud:active<0?null:Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,rect(v)]))
    }};
}
function restore(data){
  const template=defaults();
  for(const [obj,src] of [[template.hud,data.hud],[template.scene,data.scene],...nodes.map(n=>[template.cards[n.id],data.cards[n.id]??template.cards[n.id]])]){
    for(const key of Object.keys(obj)){
      const v=src[key];
      if(typeof v!==typeof obj[key]||(typeof v==='number'&&!Number.isFinite(v))||
        (typeof v==='string'&&!/^#[0-9a-f]{6}$/i.test(v)))throw Error('Layout không hợp lệ');
      obj[key]=v;
    }
  }
  Object.assign(scene,template.scene);Object.assign(hud,template.hud);
  layout.cards=template.cards;
  layout.note=$('note').value=data.note||'';
  if(params.get('motion')==='reduced')scene.reduced=true;
  finishTransition();apply();showTab(tab);dirty=false;
}
window.addEventListener('beforeunload',e=>{
  if(!dirty)return;
  e.preventDefault();
  e.returnValue=true;
});
async function saveLayout(){
  if(busy)return;
  if(document.activeElement.matches('#inspector input[type="number"]'))document.activeElement.blur();
  busy=true;
  try{
    if(flight)finishTransition();
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const configAtSave=JSON.stringify(layout);
    const raw=JSON.stringify(snapshot());
    const r=await fetch('/api/layout',{method:'POST',headers:{'Content-Type':'application/json'},body:raw});
    if(!r.ok)throw Error(r.status);
    const result=await r.json();
    dirty=JSON.stringify(layout)!==configAtSave;
    notice(dirty?'Vẫn còn thay đổi chưa lưu':'Đã lưu layout.json · '+new Date(result.savedAt).toLocaleTimeString('vi'));
  }catch{notice('Chưa lưu được · Kiểm tra máy chủ Studio')}
  finally{busy=false}
}
async function loadLayout(initial=false){
  if(busy||(!initial&&dirty&&!confirm('Bỏ chỉnh sửa chưa lưu và mở layout đã lưu?')))return;
  busy=true;
  try{
    const r=await fetch('/api/layout',{cache:'no-store'});
    if(!r.ok)throw Error(r.status);
    const data=await r.json();
    if(!data){if(!initial)notice('Chưa có layout đã lưu');return}
    if(data.schema!=='arkshift.layout.v1')throw Error('schema');
    restore(data);
    const i=nodes.findIndex(n=>n.id===data.focus);
    if(!initial||!params.has('focus'))go(i,'replace');
    $('status').textContent='Đã nạp · '+data.viewport.width+' × '+data.viewport.height;
    if(!initial)notice($('status').textContent);
  }catch{notice('Không đọc được layout.json')}
  finally{busy=false}
}
$('save').onclick=saveLayout;
$('load').onclick=()=>loadLayout();
$('reset').onclick=()=>{
  if(dirty&&!confirm('Đặt lại bố cục đang chỉnh? Bản đã lưu vẫn còn trên đĩa.'))return;
  restore(defaults());markDirty();
};
(async function init(){
  build();apply();updateNavigation();requestAnimationFrame(frame);
  await loadLayout(true);
  if(params.has('focus'))fromURL();
  if(params.get('studio')==='1')toggleStudio(true);
  showTab(['map','main','wings','effects'].includes(params.get('tab'))?params.get('tab'):active<0?'map':'main');
})();
