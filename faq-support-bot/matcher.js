
(function(root){
'use strict';

const faqs = [
 {id:'hours',category:'店家資訊',q:'營業時間和公休日是什麼時候？',a:'週二至週日 10:00–19:00 營業，週一公休。\n最後一筆到店時間是 17:30。',alt:['幾點開門','週一有營業嗎','今天有開嗎','營業到幾點','你們幾點休息','星期天有營業嗎']},
 {id:'price',category:'服務與價格',q:'洗澡和美容的價格怎麼算？',a:'5 公斤以下洗烘 NT$700。\n5 至 10 公斤 NT$900。\n10 至 20 公斤 NT$1,200。\n全身修剪洗烘 NT$1,300 起，超過 20 公斤請轉真人客服報價。',alt:['洗一次澡多少錢','狗狗洗澡價目表','剪毛要多少錢','美容收費','基本洗烘費用']},
 {id:'booking',category:'預約',q:'要怎麼預約寵物美容？',a:'可以點選「轉真人客服」，留下狗狗的品種、體重和希望的時間，店內人員會回覆可預約的時段。本店採預約制。',alt:['我想預約','怎麼訂時間','可以預約明天嗎','要先預約嗎','還沒預約可以來嗎']},
 {id:'cancel',category:'預約',q:'如何取消或更改預約？',a:'請在預約時間 24 小時前通知店家，可免費取消或改期。未滿 24 小時取消，下次預約需先支付訂金 NT$300。',alt:['我要取消預約','想改預約時間','臨時不過去了','可以延後預約嗎','改期怎麼辦']},
 {id:'pets',category:'到店準備',q:'接受哪些寵物？',a:'目前只服務 3 個月以上、25 公斤以下的狗狗，不接貓咪或其他動物。',alt:['貓咪可以來洗澡嗎','有收貓咪嗎','接受貓嗎','幾個月大的狗可以來','3個月大的狗狗','大狗可以來嗎','幼犬幾個月可以洗澡','兔子有做美容嗎']},
 {id:'vaccine',category:'到店準備',q:'第一次來需要帶什麼？',a:'第一次到店請帶狗狗的疫苗紀錄，需完成核心疫苗與狂犬病疫苗接種。也歡迎攜帶狗狗習慣使用的牽繩。',alt:['需要打疫苗嗎','初次來要準備什麼','要帶預防針證明嗎','沒有打狂犬病可以嗎','第一次洗澡要準備什麼']},
 {id:'parking',category:'店家資訊',q:'附近可以停車嗎？',a:'店門口可以停機車，汽車請停在斜對面的月見公共停車場，步行約 1 分鐘。店內沒有提供汽車停車優惠。',alt:['開車來停哪裡','有停車場嗎','機車可以停門口嗎','停車方便嗎','附近好停車嗎']},
 {id:'location',category:'店家資訊',q:'店家地址在哪裡？',a:'台南市示範區春風路 26 號（虛構地址）。從示範火車站搭公車到春風路口，下車步行約 3 分鐘。',alt:['你們店在哪','從火車站怎麼來','怎麼去你們店','地址給我','離火車站多遠','交通方式']},
 {id:'payment',category:'服務與價格',q:'可以刷卡或用行動支付嗎？',a:'接受現金、信用卡、台灣 Pay 和 LINE Pay，不接受轉帳預付美容費。',alt:['付款方式有哪些','只收現金嗎','只能付現金嗎','收不收信用卡','可以 line pay 嗎','付錢方式']},
 {id:'pickup',category:'服務與價格',q:'有提供到府接送嗎？',a:'我們沒有提供到府接送，請飼主自行帶狗狗到店及接回。',alt:['可以來家裡接狗嗎','有接送服務嗎','你們有到府美容嗎','可以幫我接送狗狗嗎']},
 {id:'duration',category:'服務與價格',q:'一次美容大概要多久？',a:'單純洗烘約 60 至 90 分鐘，加上全身修剪約 2 至 3 小時。毛髮打結較多時，會先聯絡飼主再決定是否繼續。',alt:['洗加剪需要等幾小時','美容要花多少時間','洗澡要等多久','洗澡加修剪多久','幾小時可以接狗','什麼時候可以帶狗回去']},
 {id:'nails',category:'服務與價格',q:'可以只剪指甲嗎？',a:'可以，單剪指甲 NT$150，加做腳底毛修剪共 NT$250，約 15 分鐘，仍需事先預約。',alt:['只修指甲多少錢','有剪指甲服務嗎','指甲太長可以來剪嗎','單剪腳底毛']},
 {id:'skin',category:'到店準備',q:'皮膚敏感的狗也能洗澡嗎？',a:'請在預約時告知皮膚狀況。店內提供無香精洗劑，每次加收 NT$150。若有紅腫、傷口或疑似皮膚感染，請先就醫，本店不提供醫療照護。',alt:['狗狗皮膚過敏可以用什麼洗劑','有敏感肌用的洗毛精嗎','皮膚癢可以洗澡嗎','身上有傷口可以來嗎','有無香精洗髮精嗎']},
 {id:'late',category:'預約',q:'遲到了怎麼辦？',a:'預約保留 10 分鐘。遲到超過 10 分鐘，店家會依當天排程安排縮短服務或改期。',alt:['我會晚到十分鐘','遲到多久會取消','我塞車會遲到','晚一點到還有保留嗎']},
 {id:'stay',category:'到店準備',q:'可以留狗狗在店內，稍後再來接嗎？',a:'完成美容後請盡快接回，店內最多可協助照看 30 分鐘，不提供過夜住宿。',alt:['可以寄放狗狗嗎','洗完能放久一點嗎','你們有住宿嗎','我可以不用在店裡等嗎']}
];

const synonyms = [
 ['價格', ['多少費用','需要多少錢','需要多少','多少錢要','多少錢','多少錢啊','價錢','價目表','價目','收費','收費方式','費用','怎麼收費','花多少錢','要花多少','幾塊錢','幾錢','報價','售價','價位','怎麼算','要多少','多少元']],
 ['洗澡', ['洗烘','洗個澡','洗一次澡','洗毛','洗澡','清潔','沐浴','澡','洗一次']],
 ['修剪', ['剪毛','修毛','剪頭髮','理毛','剃毛']],
 ['狗狗', ['小狗','狗狗','毛孩','毛小孩','我家狗','狗狗們','狗狗子','寶貝狗','愛犬','牠','它']],
 ['預約', ['預定','預訂','訂位','訂時間','約時間','約個時間','預約時間','登記','約好']],
 ['取消', ['取消掉','不去了','不過去了','不來了']],
 ['改期', ['更改預約','更改時間','改時間','改預約','延後預約','延後','換時間','改預約時間']],
 ['停車', ['停哪裡','停哪','停車位','停車場','停放','好停車','停車方便']],
 ['地址', ['店在哪裡','店在哪','在哪裡','在哪','位置','怎麼去','怎麼走','在什麼地方']],
 ['營業', ['開門','開店','有開','開嗎','開始營業','營業時間','營業到','關門','打烊','開幾點']],
 ['時長', ['花多少時間','花多久','要等多久','需要等多久']] ,
 ['時間', ['幾點','何時','什麼時候','啥時']],
 ['公休', ['休息日','店休','放假','休息','公休日']],
 ['疫苗', ['預防針','疫苗紀錄','疫苗證明','接種證明','接種']],
 ['貓咪', ['貓貓','貓主子','主子貓','貓','貓貓狗']],
 ['付款', ['付錢','付費','支付','結帳','刷卡']],
 ['行動支付', ['行動付款','手機支付','手機付款','mobilepay']],
 ['接送', ['接送服務','到府接送','來接','接我','接狗到店','來家裡接']],
 ['時長', ['多久','多長時間','多少時間','幾小時','幾個小時','需要等幾小時','等幾小時']],
 ['指甲', ['指甲','趾甲','爪子']] ,
 ['敏感', ['過敏','敏感肌','敏感皮膚','皮膚癢','發癢']],
 ['洗劑', ['洗毛精','洗髮精','沐浴乳','洗澡精','洗浴用品']],
 ['遲到', ['晚到','晚一點到','來得晚','延誤']],
 ['寄放', ['寄養','寄存','留在店裡','留在店內','放久一點','住宿','過夜']],
 ['第一次', ['初次','首次','頭一次']],
 ['週一', ['星期一','禮拜一','週1']]
];

synonyms.push(
 ['公休', ['休業']],
 ['購買', ['買','購入']]
);

synonyms.push(
 ['付款',['台灣pay','信用卡付款','付現金','付費方式']],
 ['公休',['休息日','休假']],
 ['接送',['從家裡接狗','從家裡接','到家裡接','上門接送','接狗過來','來接狗','到府']],
 ['貓咪',['貓貓']],
 ['大狗',['大型狗','大型犬','大隻狗','大狗','巨型犬']],
 ['小型犬',['小型狗','小狗狗']],
 ['地址',['怎麼到','怎麼去到','店面位置','店址','店在哪邊','在哪邊','哪邊']],
 ['指甲',['修指甲','剪指甲','修剪指甲','剃腳底毛','剪腳底毛','腳底毛']],
 ['改期',['延期','延後時間','更改時間','改期','調整預約']],
 ['敏感',['皮膚問題','紅腫','傷口']],
 ['停車',['停車','停哪裡','汽車停車','車子停哪裡','停在哪裡','停在哪','停放車輛','停汽車','停機車']],
 ['疫苗',['疫苗本','疫苗手冊']],
 ['準備',['攜帶','要帶','需帶','帶什麼']],
 ['營業',['營業日','開店時間']]
);

synonyms.push(['地址',['店家位置','店面地址']]);

const charMap={'臺':'台','裏':'裡','爲':'為','妳':'你','着':'著','週':'週'};

function basic(text){
 let s=String(text||'').normalize('NFKC').toLowerCase();
 s=Array.from(s,c=>charMap[c]===undefined?c:charMap[c]).join('');
 s=s.replace(/[\s\p{P}\p{S}]+/gu,'');
 return s;
}

const pairs=[];
for(const [canonical,list] of synonyms){
 for(const word of list){
  const w=basic(word),c=basic(canonical);
  if(w&&w!==c)pairs.push([w,c]);
 }
}
const dictionary=new Map(pairs);

function normalizeText(text){
 let s=basic(text);
 s=s.replace(/^(您好|你好|哈囉|嗨|麻煩問一下|想請問一下|請問一下|想請問|請問|想問一下|我想問|我想知道|想知道|我是想問)+/g,'');
 s=s.replace(/(請問一下|請問|想請問|想問一下)/g,'');
 s=s.replace(/(謝謝你們|謝謝你|謝謝|麻煩你|麻煩了)$/g,'');
 s=s.replace(/[嗎呢]$/g,'');
 s=s.replace(/(?:星期|禮拜|礼拜|周|週)([一二三四五六日天])/g,'週$1').replace(/週天/g,'週日');
 s=s.replace(/台灣pay|linepay/g,'付款');
 s=s.replace(/(?:花|需要|要)?多少時間/g,'時長');
 const words=Array.from(new Set(Array.from(dictionary.keys()).concat(synonyms.map(x=>basic(x[0]))))).sort((a,b)=>b.length-a.length);
 let out='';
 for(let i=0;i<s.length;){
  let found=null;
  for(const w of words){if(s.startsWith(w,i)){found=w;break;}}
  if(found){out+=dictionary.has(found)?dictionary.get(found):found;i+=found.length;}
  else {out+=s[i];i++;}
 }
 s=out;
 // Remove conversational wording while preserving the customer's subject.
 s=s.replace(/不好意思|可以幫我|幫我|幫/g,'');
 s=s.replace(/你們|我家|我想要|我想|我要|想要|我現在/g,'');
 s=s.replace(/大概|大致|大約/g,'');
 s=s.replace(/可不可以|能不能|可以|也|能夠/g,'');
 s=s.replace(/[的]/g,'');
 s=s.replace(/星期[天日]/g,'週日');
 s=s.replace(/[二三四五六七八九]個月/g,m=>({'二':'2','三':'3','四':'4','五':'5','六':'6','七':'7','八':'8','九':'9'}[m[0]])+'個月');
 s=s.replace(/明天|今天|後天/g,'');
 s=s.replace(/帶去|帶過來|帶過來/g,'來');
 s=s.replace(/開車過去|開車過來|開車來/g,'開車');
 s=s.replace(/信用卡|現金|linepay|line-pay/gi,'付款');
 s=s.replace(/洗澡完|洗完洗澡|洗澡洗澡/g,'洗澡');
 s=s.replace(/[一二三四五六七八九十兩幾0-9]+分鐘/g,m=>s.includes('遲到')?'':m);
 s=s.replace(/會遲到/g,'遲到');
 s=s.replace(/店裡|店內/g,'店內');
 s=s.replace(/先把狗狗|先把狗|把狗狗|把狗|狗狗|毛孩/g,'');
 s=s.replace(/^(我)+/g,'');
 s=s.replace(/怎麼來/g,'地址');
 s=s.replace(/(付款){2,}/g,'付款');
 s=s.replace(/用付款付款/g,'付款');
 s=s.replace(/用付款/g,'付款');
 s=s.replace(/(上午|下午|早上|晚上|週末)$/g,'');
 // Remove general wording that carries little information about the question.
 s=s.replace(/需要|需用|必須|還要|還能|其他|另外/g,'');
 s=s.replace(/(?:價格|停車|地址|預約|寄放|付款|取消)(?:價格|停車|地址|預約|寄放|付款|取消)/g,m=>m.slice(0,2)===m.slice(2)?m.slice(0,2):m);
 s=s.replace(/(價格)錢|價格價格|是多少|多少錢/g,'價格');
 s=s.replace(/價格價格/g,'價格');
 s=s.replace(/全身/g,'');
 s=s.replace(/提供|服務/g,'');
 s=s.replace(/最晚時間到店|最晚時間|最後時間/g,'營業時間');
 s=s.replace(/到店|來店/g,'來');
 s=s.replace(/[0-9]+(?:\.[0-9]+)?(?:公斤|kg)/g,m=>{
  if(/洗澡|修剪|價格/.test(s))return '';
  return parseFloat(m)>20?'大型犬':'';
 });
 s=s.replace(/大狗|大型犬/g,'大型犬');
 s=s.replace(/狗/g,'');
 s=s.replace(/大型犬/g,'大狗');
 s=s.replace(/改期提前(?:時長)?通知/g,'改期');
 s=s.replace(/(?:搭乘?|坐)公車/g,'');
 s=s.replace(/有接貓咪|接貓咪|收貓咪/g,'接受貓咪');
 s=s.replace(/老闆|您好/g,'');
 s=s.replace(/(?:店家|店面|店)(?=地址|有公休|公休|營業)/g,'');
 s=s.replace(/^(?:有)+/g,m=>s.length>m.length+1?'':m);
 s=s.replace(/(?:汽車|車子|轎車|機車|摩托車)要?停車/g,'開車停車');
 s=s.replace(/接送(?:過來|過去|回來)/g,'接送');
 s=s.replace(/^(?:台南市?)+(?=地址)/,'');
 s=s.replace(/[呢啊喔吧呀呦]$/g,'');
 return s;
}

const normalizedCache=new Map();
function normalize(text){
 const key=String(text||'');
 if(!normalizedCache.has(key)){
  if(normalizedCache.size>3000)normalizedCache.clear();
  normalizedCache.set(key,normalizeText(key));
 }
 return normalizedCache.get(key);
}

function bigrams(text){
 const s=normalize(text),a=Array.from(s),out=[];
 if(a.length===1)return a;
 for(let i=0;i<a.length-1;i++)out.push(a[i]+a[i+1]);
 return out;
}
function counts(a){const m=new Map();for(const x of a)m.set(x,(m.get(x)||0)+1);return m;}

function humanRequest(text){
 const s=basic(text);
 return /轉真人|真人客服|真人服務|找真人|找人工|人工客服|轉人工|找客服|聯絡客服|找店家|找店員|客服人員/.test(s);
}

function create(entries,options={}){
 const threshold=options.threshold===undefined?0.42:options.threshold;
 const docs=[];
 entries.forEach(f=>{
  const sources=[f.q,...(f.alt||[])];
  const seen=new Set();
  sources.forEach(source=>{
   const tokens=bigrams(source);
   if(tokens.length&&!seen.has(tokens.join('|'))){
    seen.add(tokens.join('|'));
    docs.push({f,source,tokens,tf:counts(tokens)});
   }
  });
 });
 const df=new Map();
 // Document frequency by FAQ avoids overweighting entries with many alternatives.
 entries.forEach(f=>{
  const set=new Set();
  docs.filter(d=>d.f===f).forEach(d=>d.tokens.forEach(t=>set.add(t)));
  set.forEach(t=>df.set(t,(df.get(t)||0)+1));
 });
 const n=entries.length||1;
 const idf=t=>Math.log(1+(n-(df.get(t)||0)+.5)/((df.get(t)||0)+.5));
 const avg=docs.reduce((s,d)=>s+d.tokens.length,0)/(docs.length||1);

 function match(query){
  const q=normalize(query),tokens=Array.from(new Set(bigrams(query)));
  if(humanRequest(query))return {status:'handoff',reason:'customer',score:0,faq:null,ranked:[]};
  if(!tokens.length)return {status:'handoff',reason:'unknown',score:0,faq:null,ranked:[]};
  const best=new Map();
  for(const d of docs){
   let matched=0,total=0,bm25=0;
   for(const t of tokens){
    const weight=idf(t);
    total+=weight;
    const tf=d.tf.get(t)||0;
    if(tf){
     matched+=weight;
     const k=1.2,b=.75;
     bm25+=weight*(tf*(k+1))/(tf+k*(1-b+b*d.tokens.length/avg));
    }
   }
   const coverage=total?matched/total:0;
   const dl=Array.from(d.tf.keys());
   const docWeight=dl.reduce((s,t)=>s+idf(t),0);
   const reverse=docWeight?dl.reduce((s,t)=>s+(tokens.includes(t)?idf(t):0),0)/docWeight:0;
   // Query coverage dominates; reverse coverage rewards a close match to a whole question.
   let score=.82*coverage+.18*reverse;
   if(q===normalize(d.source))score=1;
   const prev=best.get(d.f.id);
   const rank=score+.015*Math.min(bm25,10);
   if(!prev||rank>prev.rank)best.set(d.f.id,{faq:d.f,score,rank,source:d.source});
  }
  // Combine alternative phrasings of the same FAQ, with a small penalty
  // so an exact match to a single phrasing remains preferable.
  for(const f of entries){
   const ds=docs.filter(d=>d.f===f);
   const union=new Set(ds.flatMap(d=>d.tokens));
   const total=tokens.reduce((sum,t)=>sum+idf(t),0);
   const common=tokens.filter(t=>union.has(t));
   const coverage=total?common.reduce((sum,t)=>sum+idf(t),0)/total:0;
   const score=.92*coverage;
   const prev=best.get(f.id);
   if(prev&&score>prev.score){
    const source=ds.slice().sort((a,b)=>
      b.tokens.filter(t=>tokens.includes(t)).length-a.tokens.filter(t=>tokens.includes(t)).length)[0].source;
    best.set(f.id,{...prev,score,source});
   }
  }
   // Supplement adjacent pairs with informative single characters.
  // This tolerates changes in word order while keeping bigrams as the main signal.
  const stop=new Set(Array.from('的了是有要想要我你您們他她這那在和或與及也都就要能嗎呢怎麼如何請個些一上下來去到做會再還把被讓給從'));
  function chars(text){return Array.from(new Set(Array.from(text).filter(c=>!stop.has(c))));}
  const qc=chars(q);
  if(qc.length>=2){
   const cdf=new Map();
   entries.forEach(f=>{
    const set=new Set([f.q,...(f.alt||[])].flatMap(x=>chars(normalize(x))));
    set.forEach(c=>cdf.set(c,(cdf.get(c)||0)+1));
   });
   const ci=c=>Math.log(1+(n-(cdf.get(c)||0)+.5)/((cdf.get(c)||0)+.5));
   for(const f of entries){
    const ds=docs.filter(d=>d.f===f);
    const union=new Set(ds.flatMap(d=>d.tokens));
    const qt=tokens.reduce((sum,t)=>sum+idf(t),0);
    const bc=qt?tokens.filter(t=>union.has(t)).reduce((sum,t)=>sum+idf(t),0)/qt:0;
    const cs=new Set(ds.flatMap(d=>chars(normalize(d.source))));
    const ct=qc.reduce((sum,c)=>sum+ci(c),0);
    const cc=ct?qc.filter(c=>cs.has(c)).reduce((sum,c)=>sum+ci(c),0)/ct:0;
    if(!qc.some(c=>cs.has(c)&& (cdf.get(c)||0)<=3))continue;
    const score=.55*bc+.55*cc;
    const prev=best.get(f.id);
    if(prev&&score>prev.score){
     best.set(f.id,{...prev,score:Math.min(score,.95)});
    }
   }
  }
 const ranked=Array.from(best.values()).sort((a,b)=>b.score-a.score||b.rank-a.rank);
  const top=ranked[0];
  if(!top||top.score<threshold)return {status:'handoff',reason:'unknown',score:top?top.score:0,faq:null,ranked:ranked.slice(0,3)};
  return {status:'answered',reason:'match',score:top.score,faq:top.faq,source:top.source,ranked:ranked.slice(0,3)};
 }
 return {match,threshold};
}
const api={faqs,synonyms,normalize,bigrams,create,humanRequest,defaultThreshold:0.42};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.FaqMatcher=api;
})(typeof window!=='undefined'?window:globalThis);
