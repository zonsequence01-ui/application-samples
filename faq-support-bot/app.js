
(() => {
'use strict';
const $=s=>document.querySelector(s);
const M=window.FaqMatcher;
const storageKey='spring-pet-faq';
const clone=x=>JSON.parse(JSON.stringify(x));
let faqs=clone(M.faqs),engine=M.create(faqs),tickets=[],flow=null,editing=null;
let stats={answered:0,handoff:0},ticketSeq=0,customSeq=0;

try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
 if(Array.isArray(saved)&&saved.every(f=>f&&typeof f.id==='string'&&typeof f.q==='string'&&typeof f.a==='string'&&Array.isArray(f.alt))){
  faqs=saved;engine=M.create(faqs);
 }
}catch(e){}

function el(tag,cls,text){
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(text!==undefined)e.textContent=text;
 return e;
}
function button(text,cls,fn){
 const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;
}
function save(){
 try{localStorage.setItem(storageKey,JSON.stringify(faqs));}catch(e){}
 engine=M.create(faqs);renderFaqs();
}
function scrollMessage(m){
 requestAnimationFrame(()=>{
  const box=$('#messages');
  if(m.offsetHeight>box.clientHeight-36){
   box.scrollTop+=m.getBoundingClientRect().top-box.getBoundingClientRect().top-12;
  }else box.scrollTop=box.scrollHeight;
 });
}
function message(text,type='',faq=null,score=null){
 const m=el('div','msg'+(type?' '+type:''),text);
 if(faq){
  const src=button('來源：'+faq.q,'source',()=>showFaq(faq.id));
  src.append(el('span','source-score','（比對分數 '+Math.round(score*100)+'%）'));
  m.append(src);
 }
 $('#messages').append(m);scrollMessage(m);return m;
}
function clearError(){
 $('#chat-error').hidden=true;$('#chat-error').textContent='';
 $('#chat-input').removeAttribute('aria-invalid');
}
function error(text){
 $('#chat-error').textContent=text;$('#chat-error').hidden=false;
 $('#chat-input').setAttribute('aria-invalid','true');
 $('#chat-input').focus();
}
function renderSuggestions(list){
 const box=$('#suggestions');box.replaceChildren();
 list.forEach(q=>box.append(button(q,'',()=>submit(q))));
}
const defaults=['洗澡多少錢？','附近可以停車嗎？','狗狗吃了巧克力怎麼辦？'];
function renderStats(){
 const total=stats.answered+stats.handoff;
 $('#stat-total').textContent=total;
 $('#stat-answered').textContent=stats.answered;
 $('#stat-handoff').textContent=stats.handoff;
 $('#stat-pending').textContent=tickets.filter(t=>t.status==='待處理').length;
 $('#progress').style.width=(total?stats.answered/total*100:0)+'%';
 $('#stat-note').textContent=total?'已回答 '+Math.round(stats.answered/total*100)+'% 的提問':'尚未收到提問';
}
function setFlowUI(){
 $('#flow-tools').hidden=!flow;
 const input=$('#chat-input');
 let placeholder='輸入問題，例如：附近可以停車嗎？';
 if(flow){
  placeholder={name:'請輸入姓名或稱呼',contact:'請輸入電話或 LINE ID',question:'請輸入要交給客服的問題'}[flow.step];
 }
 input.placeholder=placeholder;
 $('#chat-label').textContent=flow?placeholder:'輸入顧客問題';
 if(flow){
  const choices=[];
  if(flow.step==='question'&&flow.original)choices.push('沿用原本的問題');
  renderSuggestions(choices);
 }else renderSuggestions(defaults);
}
function startFlow(original,reason){
 stats.handoff++;renderStats();
 flow={step:'name',original:original||'',name:'',contact:'',question:'',reason:reason||'customer'};
 const lead=reason==='unknown'?'這個問題我沒有足夠的資料可以回答，可以交給店內人員處理。':'好的，現在為你轉接真人客服。';
 message(lead+'\n轉真人客服：請問怎麼稱呼你？','handoff');
 setFlowUI();
}
function submit(raw){
 clearError();
 const text=String(raw||'').trim();
 if(!text){error(flow?'請先填寫這一項。':'請輸入問題。');return;}
 if(flow){
  if(flow.step==='name'){
   if(text.length>40){error('稱呼請控制在 40 個字以內。');return;}
   message(text,'user');flow.name=text;flow.step='contact';
   message('謝謝。請留下聯絡電話或 LINE ID。');
  }else if(flow.step==='contact'){
   if(text.length<3||text.length>100){error('聯絡方式請輸入 3 至 100 個字。');return;}
   message(text,'user');flow.contact=text;flow.step='question';
   message(flow.original?'請確認要交給客服的問題：'+flow.original+'\n可以沿用原本的問題，或重新輸入。':'請描述你想請客服協助的問題。');
  }else if(flow.step==='question'){
   const question=text==='沿用原本的問題'&&flow.original?flow.original:text;
   message(question,'user');
   ticketSeq++;
   const t={id:'CS-'+String(ticketSeq).padStart(3,'0'),name:flow.name,contact:flow.contact,question,status:'待處理',created:new Date()};
   tickets.unshift(t);flow=null;renderTickets();renderStats();
   const m=message('已建立客服工單 '+t.id+'，店內人員會回覆你。');
   if(matchMedia('(max-width:1099px)').matches){
    const a=el('a','source','查看客服工單');a.href='#admin-panel';m.append(a);
   }
  }
  $('#chat-input').value='';setFlowUI();return;
 }
 message(text,'user');
 const result=engine.match(text);
 if(result.status==='answered'){
  stats.answered++;
  message(result.faq.a,'',result.faq,result.score);
  renderStats();
 }else startFlow(result.reason==='customer'?'':text,result.reason);
 $('#chat-input').value='';
}
function renderFaqs(){
 $('#faq-count').textContent=faqs.length;
 const query=$('#faq-search').value.trim().toLowerCase();
 const list=$('#faq-list');list.replaceChildren();
 const filtered=faqs.filter(f=>!query||[f.q,f.a,...f.alt].join(' ').toLowerCase().includes(query));
 if(!filtered.length){list.append(el('p','empty','找不到符合的問答，可以換個關鍵字搜尋或新增問答。'));return;}
 filtered.forEach((f,i)=>{
  const item=el('article','faq-item');item.dataset.id=f.id;
  item.append(el('div','category',f.category||'自訂問答'),el('h3','',f.q));
  const d=el('details');if(i===0)d.open=true;
  d.append(el('summary','','查看回答'),el('p','',f.a));
  item.append(d);
  const actions=el('div','item-actions');
  const ask=button('詢問這題','text-btn',()=>{
   if(flow){error('請先完成或取消目前的轉接。');return;}
   submit(f.q);showChat();
  });
  ask.setAttribute('aria-label','詢問：'+f.q);
  const edit=button('編輯','text-btn',()=>openEditor(f));
  edit.setAttribute('aria-label','編輯：'+f.q);
  actions.append(ask,edit);item.append(actions);list.append(item);
 });
}
function showChat(){
 if(matchMedia('(max-width:767px)').matches)$('#chat-panel').scrollIntoView({block:'start'});
}
function showFaq(id){
 closeEditor();
 $('#faq-search').value='';renderFaqs();
 const item=Array.from(document.querySelectorAll('.faq-item')).find(e=>e.dataset.id===id);
 if(!item)return;
 item.querySelector('details').open=true;item.classList.add('highlight');
 const list=$('#faq-list');list.scrollTop+=item.getBoundingClientRect().top-list.getBoundingClientRect().top;
 if(matchMedia('(max-width:767px)').matches)$('#faq-panel').scrollIntoView({block:'start'});
}
function openEditor(f=null){
 editing=f?f.id:null;
 $('#editor-title').textContent=f?'編輯問答':'新增問答';
 $('#faq-question').value=f?f.q:'';
 $('#faq-answer').value=f?f.a:'';
 $('#faq-alt').value=f?f.alt.join('\n'):'';
 $('#faq-error').hidden=true;
 $('#faq-browser').hidden=true;$('#faq-form').hidden=false;
 $('#faq-question').focus({preventScroll:true});
}
function closeEditor(){
 editing=null;$('#faq-form').hidden=true;$('#faq-browser').hidden=false;
}
$('#faq-form').addEventListener('submit',e=>{
 e.preventDefault();
 const q=$('#faq-question').value.trim(),a=$('#faq-answer').value.trim();
 const alt=$('#faq-alt').value.split('\n').map(x=>x.trim()).filter(Boolean);
 const fail=t=>{$('#faq-error').textContent=t;$('#faq-error').hidden=false;};
 if(!q||!a){fail('請填寫問題和回答。');return;}
 if(!M.normalize(q)){fail('請輸入有效的問題內容。');return;}
 const duplicate=faqs.find(f=>f.id!==editing&&M.normalize(f.q)===M.normalize(q));
 if(duplicate){fail('已經有相同的問題，請改為編輯原有問答。');return;}
 if(editing){
  const f=faqs.find(x=>x.id===editing);Object.assign(f,{q,a,alt});
 }else{
  let id;
  do{id='custom-'+(++customSeq)+'-'+Date.now();}while(faqs.some(f=>f.id===id));
  faqs.unshift({id,category:'自訂問答',q,a,alt});
 }
 const savedId=editing;closeEditor();$('#faq-search').value='';save();
 $('#faq-list').scrollTop=0;
 const savedItem=savedId?Array.from(document.querySelectorAll('.faq-item')).find(e=>e.dataset.id===savedId):$('#faq-list .faq-item');
 if(savedItem)savedItem.classList.add('highlight');
 if(!flow)renderSuggestions([q,...defaults.slice(0,2)]);
});
function renderTickets(){
 const box=$('#tickets');box.replaceChildren();
 $('#ticket-count').textContent=tickets.length+' 張';
 if(!tickets.length){
  const empty=el('div','empty');
  empty.append(el('strong','','目前沒有客服工單'),el('p','','顧客提出無法回答的問題時，留下的資料會出現在這裡。'));
  empty.append(button('測試轉真人客服','secondary',()=>{beginManual();showChat();}));
  box.append(empty);return;
 }
 tickets.forEach(t=>{
  const a=el('article','ticket');
  const top=el('div','ticket-top');
  top.append(el('h3','',t.id),el('span','state'+(t.status==='已處理'?' done':''),t.status));
  const dl=el('dl');
  const time=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}).format(t.created);
  [['顧客',t.name],['聯絡方式',t.contact],['問題',t.question],['建立時間',time+'（台灣時間）']].forEach(([k,v])=>dl.append(el('dt','',k),el('dd','',v)));
  a.append(top,dl);
  if(t.status==='待處理')a.append(button('標記為已處理','secondary',()=>{t.status='已處理';renderTickets();renderStats();}));
  box.append(a);
 });
}
function beginManual(){
 if(flow){$('#chat-input').focus({preventScroll:true});return;}
 clearError();startFlow('','customer');
}
$('#chat-form').addEventListener('submit',e=>{e.preventDefault();submit($('#chat-input').value);});
$('#chat-input').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.isComposing)e.preventDefault();
});
$('#chat-input').setAttribute('aria-describedby','chat-error');
$('#human').addEventListener('click',beginManual);
$('#cancel-flow').addEventListener('click',()=>{
 flow=null;clearError();$('#chat-input').value='';setFlowUI();
 message('已取消轉接，這次沒有建立工單。你可以繼續詢問其他問題。');
});
$('#fill-demo').addEventListener('click',()=>{
 if(!flow)return;
 const values={name:'林小姐（示範）',contact:'demo_lin_2027',question:flow.original||'想詢問店內是否有賣寵物蛋糕。'};
 $('#chat-input').value=values[flow.step];$('#chat-input').focus();
});
$('#add-faq').addEventListener('click',()=>openEditor());
$('#cancel-edit').addEventListener('click',closeEditor);
$('#faq-search').addEventListener('input',renderFaqs);
function reset(clear){
 faqs=clear?clone(M.faqs):faqs;
 if(clear){try{localStorage.removeItem(storageKey);}catch(e){}}
 engine=M.create(faqs);tickets=[];flow=null;ticketSeq=0;stats={answered:0,handoff:0};
 $('#messages').replaceChildren();$('#faq-search').value='';$('#chat-input').value='';
 clearError();closeEditor();setFlowUI();renderFaqs();renderTickets();renderStats();
 message('歡迎來到春日寵物美容！可以問我營業時間、洗澡價格、預約方式或到店前的準備事項。');
}
$('#reset').addEventListener('click',()=>reset(true));
reset(false);
})();
