
(() => {
'use strict';
const $ = s => document.querySelector(s);
const messages=$('#messages');
const services={
 care:{name:'基礎手部保養',price:800,duration:50},
 gel:{name:'單色凝膠',price:1200,duration:90},
 art:{name:'季節彩繪',price:1800,duration:120},
 promo:{name:'單色凝膠加手部保養',price:1200,duration:120}
};
const times=['11:00','14:00','17:00'];
let bookings=[], notices=[], draft=null, sequence=0, human=false, compact=false, activeCards=[];
const weekdays=['日','一','二','三','四','五','六'];
const money=n=>'NT$'+n.toLocaleString('zh-TW');

function el(tag,cls,text){
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(text!==undefined)e.textContent=text;
 return e;
}
function iso(d){return d.toISOString().slice(0,10);}
function today(){
 const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Taipei',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date());
 const o=Object.fromEntries(p.map(x=>[x.type,x.value]));
 return new Date(Date.UTC(+o.year,+o.month-1,+o.day));
}
function offset(date,n){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return iso(d);}
function dateLabel(date){const d=new Date(date+'T00:00:00Z');return (d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日（'+weekdays[d.getUTCDay()]+'）';}
function endTime(b){
 const [h,m]=b.time.split(':').map(Number);
 const t=h*60+m+services[b.service].duration;
 return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
function availableDates(){
 const result=[];let d=iso(today());
 for(let i=2;result.length<6;i++){
  const day=offset(d,i),w=new Date(day+'T00:00:00Z').getUTCDay();
  if(w===1)continue;
  if(draft && draft.service==='promo' && ![2,3,4].includes(w))continue;
  result.push(day);
 }
 return result;
}
function occupied(date,time,ignore){
 if(time==='17:00' && new Date(date+'T00:00:00Z').getUTCDate()%2===0)return true;
 return bookings.some(b=>b.status!=='已取消'&&b.id!==ignore&&b.date===date&&b.time===time);
}
let scrollFrame=0;
function scrollChat(target){
 cancelAnimationFrame(scrollFrame);
 scrollFrame=requestAnimationFrame(()=>{
  const last=messages.lastElementChild;
  if(!last)return;
  const c=messages.getBoundingClientRect(),r=last.getBoundingClientRect();
  if(r.height>messages.clientHeight-24){
   messages.scrollTop+=r.top-c.top-12;
  }else messages.scrollTop=messages.scrollHeight-messages.clientHeight;
 });
}
function user(text){
 const m=el('div','message user',text);messages.append(m);scrollChat();return m;
}
function retire(){
 activeCards.forEach(card=>{
  card.querySelectorAll('button').forEach(b=>{b.disabled=true;});
  const opts=card.querySelector('.options');
  if(opts)opts.remove();
 });
 activeCards=[];
}
function bot(title,body,options=[],opts={}){
 if(options.length && !opts.keep)retire();
 const m=el('div','message enter'+(options.length||opts.details||opts.map?' card':''));
 if(title)m.append(el('h3','',title));
 if(body)m.append(el('p','',body));
 if(opts.details){
  const dl=el('dl','details');
  opts.details.forEach(([k,v])=>dl.append(el('dt','',k),el('dd','',v)));
  m.append(dl);
 }
 if(opts.map){
  const map=el('div','location-map');
  map.innerHTML='<svg viewBox="0 0 600 400" aria-hidden="true"><rect width="600" height="400" fill="#f7f0e6"/><path d="M0 310 Q180 220 310 320T600 300V400H0Z" fill="#d5d9c2"/><path d="M90 0L190 400M360 0L280 400M0 150L600 110M0 280L600 230" stroke="#dfcdbb" stroke-width="28"/><path d="M310 280C285 240 245 210 245 160C245 72 375 72 375 160C375 210 335 240 310 280Z" fill="#4a2943"/><circle cx="310" cy="157" r="25" fill="#f7f0e6"/></svg>';
  m.append(map);
 }
 if(options.length){
  const list=el('div','options'+(opts.grid?' grid2':''));
  options.forEach(o=>{
   const b=el('button','option'+(o.primary?' primary':''));
   b.type='button';
   if(o.id)b.dataset.action=o.id;
   if(o.sub){
    b.append(el('span','',o.label),el('small','',o.sub));
   }else b.textContent=o.label;
   b.disabled=!!o.disabled;
   b.addEventListener('click',()=>{
    if(b.disabled)return;
    retire();
    if(o.say!==false)user(o.say||o.label);
    o.run();
   });
   list.append(b);
  });
  m.append(list);activeCards.push(m);
 }
 messages.append(m);scrollChat(m);
 return m;
}
function setMenu(open){
 $('#menu-wrap').hidden=!open;
 $('#toggle-menu').textContent=open?'收合選單':'展開選單';
 $('#toggle-menu').setAttribute('aria-expanded',String(open));
 const last=messages.lastElementChild;
 if(last)scrollChat(last);
}
function renderMenu(){
 const rich=$('#rich'),img=$('#menu-image'),holder=$('#hotspots');
 img.src=compact?'rich-menu-compact.png':'rich-menu-large.png';
 img.height=compact?843:1686;
 img.alt=compact?'月桃美甲小型圖文選單':'月桃美甲大型圖文選單';
 holder.replaceChildren();
 const entries=compact?['booking','prices','location']:['booking','prices','offers','points','location','contact'];
 const labels={booking:'線上預約',prices:'服務價目',offers:'最新優惠',points:'會員集點',location:'店家位置',contact:'聯絡我們'};
 const cols=[[0,833],[833,834],[1667,833]];
 entries.forEach((key,i)=>{
  const [x,w]=cols[i%3];
  const b=el('button','hotspot');b.type='button';b.setAttribute('aria-label',labels[key]);b.dataset.menu=key;
  Object.assign(b.style,{left:x/25+'%',width:w/25+'%',top:compact?'0':(i<3?'0':'50%'),height:compact?'100%':'50%'});
  b.addEventListener('click',()=>menu(key));holder.append(b);
 });
 $('#switch-menu').textContent=compact?'改用大型選單':'改用小型選單';
}
function menu(key){
 retire();
 const labels={booking:'我要線上預約',prices:'服務價目',offers:'最新優惠',points:'查詢會員集點',location:'查看店家位置',contact:'我要聯絡店家'};
 user(labels[key]);
 setMenu(false);
 if(human && key!=='contact')restoreAuto(false);
 switch(key){
  case 'booking':startBooking();break;
  case 'prices':prices();break;
  case 'offers':offers();break;
  case 'points':points();break;
  case 'location':locationInfo();break;
  case 'contact':contact();break;
 }
}
function resumeOptions(){
 if(!draft)return [];
 return [{label:'繼續剛才的預約',run:resume,say:false}];
}
function resume(){
 if(!draft)return startBooking();
 if(!draft.service)return serviceStep();
 if(!draft.date)return dateStep();
 if(!draft.time)return timeStep();
 return confirmStep();
}
function answer(title,body,options=[],opts={}){
 return bot(title,body,[...options,...resumeOptions()],opts);
}
function prices(){
 answer('服務價目','基礎手部保養：NT$800，50 分鐘\n單色凝膠：NT$1,200，90 分鐘\n季節彩繪：NT$1,800，120 分鐘',
 draft?[]:[{label:'立即預約',primary:true,run:()=>startBooking()}]);
}
function offers(){
 answer('週二至週四的預約優惠','預約單色凝膠（NT$1,200），免費加做基礎手部保養。兩項服務共 120 分鐘。',
 draft?[]:[{label:'預約優惠時段',primary:true,run:()=>{draft={service:'promo'};dateStep();}}]);
}
function points(){
 answer('已集 5 點','每次完成服務集 1 點，集滿 8 點可兌換一次基礎手部保養。你還差 3 點。此為示範會員資料。');
}
function locationInfo(){
 answer('月桃美甲位置','台中市示範區月桃路 18 號 2 樓（虛構地址）\n週二至週日 11:00–20:00，週一公休。\n店內沒有專用停車位，建議停附近的公共停車場或搭乘大眾運輸。',[],{map:true});
}
function contact(){
 human=true;
 notify('顧客要求聯絡店家','顧客：陳小姐（示範）\n請店內人員接手回覆。');
 bot('已通知店內人員','請直接留言，訊息會顯示在店家通知中。',[{label:'恢復自動回覆',run:()=>{restoreAuto(true);},say:false}]);
 $('#chat-input').focus({preventScroll:true});
}
function restoreAuto(show){
 human=false;
 if(show)answer('已恢復自動回覆','你可以繼續詢問，或從下方選單開始預約。');
}
function startBooking(){
 draft={};serviceStep();
}
function serviceStep(){
 bot(draft.editId?'改期：選擇服務':'想預約哪一項服務？','',Object.entries(services).filter(([k])=>k!=='promo'||draft.editId).map(([k,s])=>({
  label:s.name,sub:s.duration+' 分鐘，'+money(s.price),id:'service-'+k,
  run:()=>{draft.service=k;dateStep();}
 })).concat([{label:'先不預約',run:abort}]));
}
function abort(){
 const editing=draft&&draft.editId;
 draft=null;
 bot('已停止這次預約',editing?'原本的預約仍然保留。':'需要時可以再點選「線上預約」。');
}
function dateStep(){
 bot(draft.service==='promo'?'選擇優惠適用日期':'哪一天方便到店？','開放兩天後的預約，週一公休。',
 availableDates().map((d,i)=>({label:dateLabel(d),id:'date-'+i,run:()=>{draft.date=d;timeStep();}}))
 .concat([
  {label:'重選服務',run:()=>{draft.service=null;serviceStep();}},
  {label:'停止預約',run:abort}
 ]),{grid:true});
}
function timeStep(){
 const options=times.map((t,i)=>{
  const full=occupied(draft.date,t,draft.editId);
  return {label:t+(full?' 已額滿':''),id:'time-'+i,disabled:full,run:()=>{draft.time=t;confirmStep();}};
 });
 options.push({label:'更換日期',run:()=>{draft.date=null;dateStep();}});
 const fullAll=times.every(t=>occupied(draft.date,t,draft.editId));
 bot(dateLabel(draft.date)+' 可預約時段',fullAll?'這一天已額滿，請更換日期。':'請選擇到店時間。',options,{grid:true});
}
function bookingDetails(b){
 return [
 ['服務',services[b.service].name],
 ['日期',b.date.slice(0,4)+' 年 '+dateLabel(b.date)],
 ['時間',b.time+'–'+endTime(b)],
 ['金額',money(services[b.service].price)]
 ];
}
function confirmStep(){
 const b=draft;
 bot(b.editId?'請確認改期內容':'請確認預約內容','顧客：陳小姐（示範）',[
 {label:b.editId?'確認改期':'確認預約',id:'confirm',primary:true,run:commit},
 {label:'返回更換時間',run:()=>{draft.time=null;timeStep();}},
 {label:'停止預約',run:abort}
 ],{details:bookingDetails(b)});
}
function commit(){
 if(!draft)return;
 if(occupied(draft.date,draft.time,draft.editId)){
  draft.time=null;bot('這個時段剛被預約','請重新選擇時間。');timeStep();return;
 }
 const editing=!!draft.editId;
 let b;
 if(editing){
  b=bookings.find(x=>x.id===draft.editId);
  Object.assign(b,{service:draft.service,date:draft.date,time:draft.time,status:'已確認'});
 }else{
  sequence++;
  b={id:'YT-'+String(sequence).padStart(3,'0'),service:draft.service,date:draft.date,time:draft.time,status:'已確認'};
  bookings.push(b);
 }
 draft=null;
 notify((editing?'預約已改期 ':'新增預約 ')+b.id,
 '顧客：陳小姐（示範）\n服務：'+services[b.service].name+'\n時間：'+dateLabel(b.date)+' '+b.time+'\n金額：'+money(services[b.service].price));
 renderRecords();
 bot(editing?'改期成功':'預約成功','預約編號 '+b.id+'\n'+dateLabel(offset(b.date,-1))+' 18:00 會傳送提醒。',[
 {label:'查看前一天的提醒',id:'reminder',primary:true,run:()=>reminder(b.id),say:false},
 {label:'詢問其他問題',run:()=>{setMenu(true);$('#chat-input').focus({preventScroll:true});}}
 ],{details:bookingDetails(b)});
}
function reminder(id){
 const b=bookings.find(x=>x.id===id);
 if(!b||b.status==='已取消'){bot('這筆預約已取消','不會再傳送提醒。');return;}
 messages.append(el('div','day','模擬 '+dateLabel(offset(b.date,-1))+' 18:00'));
 bot('明天的預約提醒','明天 '+b.time+' 是你的'+services[b.service].name+'預約，請提前 5 分鐘到店。',[
 {label:'準時到店',id:'attend',run:()=>bot('已收到回覆','謝謝你，期待明天見面。')},
 {label:'申請改期',run:()=>reschedule(b.id)},
 {label:'取消預約',run:()=>cancelAsk(b.id)}
 ],{grid:true});
}
function manage(kind){
 const active=bookings.filter(b=>b.status!=='已取消');
 draft=null;
 if(!active.length){bot('目前沒有預約','完成預約後，可以在這裡改期或取消。',[{label:'開始預約',run:startBooking}]);return;}
 bot(kind==='cancel'?'要取消哪一筆預約？':'要更改哪一筆預約？','',
 active.map(b=>({label:b.id+'　'+dateLabel(b.date)+' '+b.time,sub:services[b.service].name,
 run:()=>kind==='cancel'?cancelAsk(b.id):reschedule(b.id)})));
}
function reschedule(id){
 const b=bookings.find(x=>x.id===id);
 if(!b||b.status==='已取消')return;
 draft={editId:id,service:b.service};dateStep();
}
function cancelAsk(id){
 const b=bookings.find(x=>x.id===id);
 if(!b)return;
 bot('確定要取消這筆預約？','預約編號 '+id+'。取消後會釋出這個時段，也不會再傳送提醒。',[
 {label:'確認取消預約',primary:true,run:()=>{
  b.status='已取消';renderRecords();
  notify('預約已取消 '+b.id,'顧客：陳小姐（示範）\n原訂時間：'+dateLabel(b.date)+' '+b.time);
  bot('已取消預約','預約編號 '+id+' 已取消。');
 }},
 {label:'保留預約',run:()=>bot('預約仍然保留','預約編號 '+id+'，'+dateLabel(b.date)+' '+b.time+'。')}
 ],{details:bookingDetails(b)});
}
function notify(title,body){
 notices.unshift({title,body});
 const box=$('#notices');box.replaceChildren();
 notices.forEach(n=>{
  const a=el('article','notice');a.append(el('h3','',n.title),el('p','',n.body));box.append(a);
 });
}
function renderRecords(){
 const table=$('.sheet-table');
 if(!table.querySelector('colgroup')){
  const cg=el('colgroup');
  ['32px','76px','128px','','174px','84px','68px'].forEach(w=>{const c=el('col');if(w)c.style.width=w;cg.append(c);});
  table.prepend(cg);
 }
 const rows=$('#rows');rows.replaceChildren();
 bookings.forEach((b,i)=>{
  const tr=el('tr',b.status==='已取消'?'cancelled':(i===bookings.length-1?'new':''));
  const th=el('th','rownum',String(i+2));th.scope='row';tr.append(th);
  [b.id,'陳小姐（示範）',services[b.service].name,dateLabel(b.date)+' '+b.time,money(services[b.service].price),b.status].forEach(v=>tr.append(el('td','',v)));
  rows.append(tr);
 });
 $('#sheet-empty').hidden=bookings.length>0;
 $('#record-count').textContent=bookings.filter(b=>b.status!=='已取消').length+' 筆有效預約';
 if(bookings.length===0)$('#record-count').textContent='0 筆預約';
 const wrap=$('.grid-wrap');wrap.scrollTop=wrap.scrollHeight;
}
const rules=[
 {words:['改期','取消預約'],run:t=>manage(t.includes('取消預約')?'cancel':'change')},
 {words:['客服','真人','聯絡'],run:contact},
 {words:['優惠','活動','平日'],run:offers},
 {words:['價格','價目','多少錢'],run:prices},
 {words:['地址','位置','停車'],run:locationInfo},
 {words:['營業','週一','幾點開'],run:()=>answer('營業時間','週二至週日 11:00–20:00，週一公休。')},
 {words:['集點','會員'],run:points},
 {words:['預約'],run:startBooking}
];
function ask(raw){
 const t=raw.trim();if(!t)return;
 retire();user(t);setMenu(false);
 if(human){
  if(t==='恢復自動回覆'){restoreAuto(true);return;}
  notify('顧客留言','顧客：陳小姐（示範）\n'+t);
  bot('留言已傳送至店家通知','', [{label:'恢復自動回覆',run:()=>restoreAuto(true),say:false}]);
  return;
 }
 const rule=rules.find(r=>r.words.some(w=>t.includes(w)));
 if(rule)rule.run(t);
 else answer('可以換個方式詢問','試試輸入「價格」、「優惠」、「地址」、「營業時間」或「集點」。',[{label:'轉接客服',run:contact}]);
}
function reset(){
 bookings=[];notices=[];draft=null;sequence=0;human=false;compact=false;activeCards=[];
 messages.replaceChildren();
 $('#notices').replaceChildren(el('p','notice-empty','新增、改期或取消預約時，會在這裡通知店主。'));
 $('#chat-input').value='';
 renderMenu();setMenu(true);renderRecords();
 bot('歡迎來到月桃美甲','請從下方選單預約，或直接輸入問題。');
}
$('#toggle-menu').addEventListener('click',()=>setMenu($('#menu-wrap').hidden));
$('#switch-menu').addEventListener('click',()=>{compact=!compact;renderMenu();setMenu(true);});
$('#chat-form').addEventListener('submit',e=>{e.preventDefault();const input=$('#chat-input');ask(input.value);input.value='';});
document.querySelectorAll('[data-question]').forEach(b=>b.addEventListener('click',()=>{
 ask(b.dataset.question);
 if(window.matchMedia('(max-width:767px)').matches)$('#customer').scrollIntoView({block:'start'});
}));
$('#reset').addEventListener('click',reset);
$('#start-booking').addEventListener('click',()=>{
 menu('booking');
 if(window.matchMedia('(max-width:767px)').matches)$('#customer').scrollIntoView({block:'start'});
});
// Reset must be reachable even when the page is opened on the location link.
reset();
if(new URLSearchParams(location.search).get('view')==='location')menu('location');
})();
