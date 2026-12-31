'use strict';
// 完成本次比對調整後才加入的測試，未用於調整。
const {faqs,create}=require('../matcher');
const cases=[
 ['老闆，週二幾點開門？','hours'],
 ['除夕前有沒有固定公休？如果是週一呢','hours'],
 ['12公斤的狗全身修剪多少錢','price'],
 ['請問洗狗一次多少元','price'],
 ['我想約下禮拜六的美容','booking'],
 ['可以不用先預約直接帶狗過去嗎','booking'],
 ['改預約要提前幾小時','cancel'],
 ['我的狗生病了，想取消預約','cancel'],
 ['你們接受鳥類美容嗎','pets'],
 ['兩個月的小狗可以洗澡嗎','pets'],
 ['第一次帶狗來需要疫苗手冊嗎','vaccine'],
 ['狂犬病疫苗沒打可以接受嗎','vaccine'],
 ['附近哪裡可以停機車','parking'],
 ['我開車過去，有停車位嗎','parking'],
 ['春日寵物美容的店址是什麼','location'],
 ['從火車站出來交通方式是什麼','location'],
 ['結帳可以用台灣 Pay 嗎','payment'],
 ['可不可以用信用卡結帳','payment'],
 ['美容師能到府幫狗狗洗澡嗎','pickup'],
 ['有沒有接送狗狗到店的服務','pickup'],
 ['洗烘一次需要幾小時','duration'],
 ['只剪指甲大概要多少錢','nails'],
 ['狗狗皮膚敏感，你們有無香精的洗劑嗎','skin'],
 ['我現在塞車中，大概晚到十分鐘','late'],
 ['美容結束後可以寄放一下嗎','stay'],
 ['有寵物住宿服務嗎','stay'],
 ['可以幫狗狗代買機票嗎',null],
 ['你們店要頂讓嗎',null],
 ['我找到一隻走失的狗',null],
 ['請幫我訂一桌晚餐',null]
];
const db=create(faqs);
let correct=0,wrong=0,missed=0;
for(const [q,want] of cases){
 const r=db.match(q),got=r.faq?r.faq.id:null;
 if(got===want)correct++;
 else{
  if(got)wrong++;else missed++;
  console.log('未符合：'+q+'｜預期 '+(want||'轉真人客服')+'｜結果 '+(got||'轉真人客服')+'｜'+r.score.toFixed(3));
 }
}
console.log('準確率：'+correct+'/'+cases.length+'（'+(correct/cases.length*100).toFixed(1)+'%），錯誤回答：'+wrong+'，應回答卻轉真人：'+missed);
