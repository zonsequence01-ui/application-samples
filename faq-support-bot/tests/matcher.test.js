const assert=require('node:assert/strict');
const {faqs,create,normalize}=require('../matcher');

const cases=[
 [
  "請問你們週一有營業嗎？",
  "hours"
 ],
 [
  "今天幾點關門？",
  "hours"
 ],
 [
  "星期天有開嗎",
  "hours"
 ],
 [
  "我想問我家狗洗澡要多少錢",
  "price"
 ],
 [
  "幫毛孩剪毛大概多少錢？",
  "price"
 ],
 [
  "我想預約明天下午",
  "booking"
 ],
 [
  "怎麼訂時間比較好？",
  "booking"
 ],
 [
  "我要取消明天的預約",
  "cancel"
 ],
 [
  "不好意思，可以幫我改時間嗎？",
  "cancel"
 ],
 [
  "貓咪也可以帶去洗澡嗎？",
  "pets"
 ],
 [
  "三個月大的幼犬有收嗎",
  "pets"
 ],
 [
  "第一次去要帶疫苗嗎？",
  "vaccine"
 ],
 [
  "需要準備預防針證明嗎",
  "vaccine"
 ],
 [
  "附近有停車場嗎？",
  "parking"
 ],
 [
  "開車過去可以停哪裡？",
  "parking"
 ],
 [
  "你們店的地址在哪？",
  "location"
 ],
 [
  "從火車站要怎麼去？",
  "location"
 ],
 [
  "可以用 LINE Pay 付款嗎？",
  "payment"
 ],
 [
  "有收信用卡嗎？",
  "payment"
 ],
 [
  "只收現金嗎？",
  "payment"
 ],
 [
  "你們有到府接送服務嗎",
  "pickup"
 ],
 [
  "洗澡加剪毛大概多久？",
  "duration"
 ],
 [
  "去洗個澡要等多久",
  "duration"
 ],
 [
  "可以只幫狗狗剪指甲嗎",
  "nails"
 ],
 [
  "狗狗皮膚過敏，有沒有無香精的洗毛精？",
  "skin"
 ],
 [
  "我現在塞車，會遲到五分鐘",
  "late"
 ],
 [
  "洗完澡可以先把狗寄放在店裡嗎？",
  "stay"
 ],
 [
  "請問有賣生日蛋糕嗎？",
  null
 ],
 [
  "狗狗吃了巧克力怎麼辦？",
  null
 ],
 [
  "我想應徵你們的全職員工",
  null
 ],
 [
  "可以跟你們合作開加盟店嗎？",
  null
 ],
 [
  "今天股票會漲嗎",
  null
 ],
 [
  "我要找真人客服",
  null
 ],
 [
  "昨天送來的狗狗脖子上的項圈不見了，可以幫我找嗎？",
  null
 ],
 [
  "ＬＩＮＥ　ＰＡＹ可以嗎？",
  "payment"
 ],
 [
  "？？？",
  null
 ],
 [
  "可以洗澡順便幫狗狗做健檢抽血嗎",
  null
 ]
];

const engine=create(faqs);
let correct=0;
let wrongAnswers=0;
for(const [question,expected] of cases){
 const result=engine.match(question);
 const actual=result.faq?result.faq.id:null;
 const ok=actual===expected;
 if(ok)correct++;
 else if(actual!==null)wrongAnswers++;
 console.log((ok?'通過':'未通過')+' '+result.score.toFixed(3)+' '+question+' => '+(actual||'轉真人')+(ok?'':'（預期 '+(expected||'轉真人')+'）'));
}
assert.equal(normalize('ＴＡＩ　請問，價格嗎？'),normalize('tai價格'));
const added={id:'custom',q:'可以購買寵物蛋糕嗎？',a:'可預訂寵物蛋糕。',alt:[]};
assert.equal(create([...faqs,added]).match('可以買寵物蛋糕嗎？').faq.id,'custom');

console.log('正確 '+correct+' / '+cases.length+'（'+(correct/cases.length*100).toFixed(1)+'%）');
console.log('誤答 '+wrongAnswers+' 題');
if(correct!==cases.length)process.exitCode=1;
