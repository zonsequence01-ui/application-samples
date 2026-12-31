(function (root) {
  "use strict";
  const FIELDS = ["姓名","電話","Email","縣市","地址","來店日期","消費金額"];
  const ALIASES = {"姓名":["姓名","客戶姓名","顧客姓名","顧客","客戶","會員姓名","名字","name","customer","customer_name"],"電話":["電話","聯絡電話","手機","手機號碼","客戶電話","電話號碼","phone","mobile","tel"],"Email":["email","e-mail","電子郵件","電子信箱","信箱","mail"],"縣市":["縣市","城市","地區","city"],"地址":["地址","地址資料","通訊地址","寄送地址","address"],"來店日期":["來店日期","日期","消費日期","購買日期","訂單日期","建檔日期","date","order_date"],"消費金額":["消費金額","金額","消費","總金額","合計","amount","total"]};
  const CITIES = ["臺北市","新北市","基隆市","桃園市","新竹市","新竹縣","苗栗縣","臺中市","彰化縣","南投縣","雲林縣","嘉義市","嘉義縣","臺南市","高雄市","屏東縣","宜蘭縣","花蓮縣","臺東縣","澎湖縣","金門縣","連江縣"];
  const EMPTY = new Set(["","-","--","n/a","na","nan","none","null","未填","無"]);
  const VARIANTS = {"臺":"台","峯":"峰","啓":"啟","羣":"群","爲":"為","衞":"衛","喆":"哲"};

  function decode(buffer) {
    const b = new Uint8Array(buffer);
    if ((b[0] === 255 && b[1] === 254)) return {text:new TextDecoder("utf-16le").decode(b), encoding:"UTF-16"};
    if ((b[0] === 254 && b[1] === 255)) return {text:new TextDecoder("utf-16be").decode(b), encoding:"UTF-16"};
    try { return {text:new TextDecoder("utf-8",{fatal:true}).decode(b), encoding:"UTF-8"}; } catch(e) {}
    try { return {text:new TextDecoder("big5",{fatal:true}).decode(b), encoding:"Big5"}; } catch(e) {}
    throw new Error("無法判斷檔案編碼，請另存成 UTF-8 或 Big5 的 CSV。");
  }

  function parseCSV(text, delimiter) {
    text = text.replace(/^\uFEFF/, "");
    if (!delimiter) {
      const lines = text.split(/\r?\n/).slice(0,20);
      let best = ",";
      let score = -1;
      for (const d of [",","\t",";"]) {
        let n = Math.max(0,...lines.map(l => l.split(d).length-1));
        if (n > score) { score=n; best=d; }
      }
      delimiter=best;
    }
    const rows=[]; let row=[]; let cell=""; let quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){
        if(c==='"'){
          if(text[i+1]==='"'){cell+='"';i++;}
          else quoted=false;
        }else cell+=c;
      }else if(c==='"' && cell==="") quoted=true;
      else if(c===delimiter){row.push(cell);cell="";}
      else if(c==="\n" || c==="\r"){
        if(c==="\r" && text[i+1]==="\n") i++;
        row.push(cell);rows.push(row);row=[];cell="";
      }else cell+=c;
    }
    if(quoted) throw new Error("CSV 有引號沒有結束，請檢查後再整理。");
    if(cell!=="" || row.length){row.push(cell);rows.push(row);}
    return rows;
  }

  function clean(v){
    let out="";
    for(const ch of String(v ?? "")){
      const code=ch.codePointAt(0);
      if(ch==="\u3000") out+=" ";
      else if("，。、：；？！".includes(ch)) out+=ch;
      else if(code>=0xFF01 && code<=0xFF5E) out+=String.fromCodePoint(code-0xFEE0);
      else if(["\u200b","\u200c","\u200d","\uFEFF"].includes(ch)) continue;
      else out+=ch;
    }
    out=out.replace(/\s+/g," ").trim();
    return EMPTY.has(out.toLowerCase()) ? "" : out;
  }
  const hkey=v=>String(v??"").normalize("NFKC").replace(/[ _\-]/g,"").trim().toLowerCase();
  const LOOKUP=new Map();
  for(const [f,names] of Object.entries(ALIASES)) for(const n of names) LOOKUP.set(hkey(n),f);

  function name(v){
    let s=clean(v);
    if(/[\u4e00-\u9fff]/.test(s)) s=s.replace(/ /g,"");
    for(const h of ["小姐","先生","女士","太太"]){
      if(s.endsWith(h) && Array.from(s).length-Array.from(h).length>=2){s=s.slice(0,-h.length);break;}
    }
    return s;
  }
  function phone(v){
    const s=clean(v);
    if(!s) return ["","缺少電話"];
    const m=s.split(/#|分機|ext\.?/i);
    const a=m[0];
    const ext=m.length>1?s.slice(a.length).replace(/^(?:#|分機|ext\.?)/i,"").replace(/\D/g,""):"";
    let d=a.replace(/\D/g,"");
    if(d.startsWith("00886")) d="0"+d.slice(5).replace(/^0+/,"");
    else if(d.startsWith("886")) d="0"+d.slice(3).replace(/^0+/,"");
    else if(/^9\d{8}$/.test(d)) d="0"+d;
    if(/^09\d{8}$/.test(d)) return [d,""];
    if(/^0[2-8]\d{7,8}$/.test(d)){
      const area=["037","049","082","089"].includes(d.slice(0,3))?3:2;
      return [d.slice(0,area)+"-"+d.slice(area)+(ext?" #"+ext:""),""];
    }
    return [s,"電話格式無法辨識"];
  }
  function date(v){
    let s=clean(v);
    if(!s) return "";
    const original=s;
    s=s.replace(/^民國/,"").trim().replace(/ *([年月日]) */g,"$1");
    s=s.split(/ (?=\d{1,2}:\d{2})|T/)[0].trim();
    const m=s.match(/^(\d{2,4})[/.\-年](\d{1,2})[/.\-月](\d{1,2})日?$/) || s.match(/^(\d{4})(\d{2})(\d{2})$/) || s.match(/^(\d{3})(\d{2})(\d{2})$/);
    if(!m) throw new Error(original);
    let y=+m[1]; const mo=+m[2], d=+m[3];
    if(y<1000){if(y<1||y>199) throw new Error(original); y+=1911;}
    const dt=new Date(Date.UTC(y,mo-1,d));
    if(y<1000 || dt.getUTCFullYear()!==y || dt.getUTCMonth()!==mo-1 || dt.getUTCDate()!==d) throw new Error(original);
    return String(y).padStart(4,"0")+"-"+String(mo).padStart(2,"0")+"-"+String(d).padStart(2,"0");
  }
  function amount(v){
    const s=clean(v);
    if(!s) return null;
    const t=s.replace(/nt\$|ntd|twd|\$|,|，|元|圓/gi,"").trim();
    if(!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(s);
    return Number(t);
  }
  function normalize(raw){
    const issues=[];
    const r={};
    r["姓名"]=name(raw["姓名"]);
    if(!r["姓名"]) issues.push("缺少姓名");
    const p=phone(raw["電話"]); r["電話"]=p[0]; if(p[1]) issues.push(p[1]);
    const e=clean(raw["Email"]).replace(/ /g,"").toLowerCase(); r["Email"]=e;
    if(e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) issues.push("Email 格式無法辨識");
    let c=clean(raw["縣市"]).replace(/ /g,"").replace(/台(?=[北中南東])/g,"臺");
    let a=clean(raw["地址"]).replace(/ /g,"").replace(/^\d{3}(\d{2,3})?(?=[\u4e00-\u9fff])/,"").replace(/台(?=[北中南東])/g,"臺");
    if(c && !CITIES.includes(c)){
      const ms=CITIES.filter(x=>x.slice(0,-1)===c);
      if(ms.length===1)c=ms[0];
    }
    const found=CITIES.find(x=>a.startsWith(x))||"";
    if(found)a=a.slice(found.length);
    if(c&&found&&c!==found){r["縣市"]=c;r["地址"]=found+a;issues.push("縣市欄與地址的縣市不同");}
    else{r["縣市"]=c||found;r["地址"]=a;}
    try{r["來店日期"]=date(raw["來店日期"]);}
    catch(err){r["來店日期"]=clean(raw["來店日期"]);issues.push("日期無法辨識："+r["來店日期"]);}
    try{r["消費金額"]=amount(raw["消費金額"]);}
    catch(err){r["消費金額"]=clean(raw["消費金額"]);issues.push("金額無法辨識："+r["消費金額"]);}
    if(typeof r["消費金額"]==="number" && r["消費金額"]<0)issues.push("金額為負數");
    r["待確認"]=issues.join("；");
    return r;
  }
  const key=s=>Array.from(String(s||"")).map(c=>VARIANTS[c]||c).join("").toLowerCase();
  function distance(a,b){
    a=Array.from(a);b=Array.from(b);
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const cur=[i];
      for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      prev=cur;
    }
    return prev[b.length];
  }
  function similarity(a,b){
    a=key(a);b=key(b);
    const n=Math.max(Array.from(a).length,Array.from(b).length);
    return n?1-distance(a,b)/n:0;
  }
  function pd(a,b){
    a=a.replace(/\D/g,"");b=b.replace(/\D/g,"");
    return a&&b?distance(a,b):99;
  }
  function compatible(a,b){return ["Email","縣市","地址"].every(f=>!a[f]||!b[f]||a[f]===b[f]);}
  function repeat(a,b){
    if(!a["姓名"]||key(a["姓名"])!==key(b["姓名"])||!compatible(a,b))return false;
    return Boolean((a["電話"]&&a["電話"]===b["電話"]) || (a["Email"]&&a["Email"]===b["Email"]&&(!a["電話"]||!b["電話"])));
  }
  function fuzzy(a,b){
    const sim=similarity(a["姓名"],b["姓名"]);
    const sn=Boolean(a["姓名"])&&key(a["姓名"])===key(b["姓名"]);
    const sp=Boolean(a["電話"])&&a["電話"]===b["電話"];
    const se=Boolean(a["Email"])&&a["Email"]===b["Email"];
    const sa=Boolean(a["地址"])&&a["地址"]===b["地址"]&&a["縣市"]===b["縣市"];
    if(sn&&sp)return "姓名與電話相同，但 Email 或地址不同";
    if(sp)return sim>=0.5?"電話相同，姓名相近":"電話相同，姓名不同（可能是家人共用）";
    if(se)return "Email 相同，電話或姓名不同";
    if(sn){
      const d=pd(a["電話"],b["電話"]);
      if(d<=2)return "姓名相同，電話只差 "+d+" 碼";
      return sa?"姓名與地址相同，電話不同":"姓名相同，電話不同";
    }
    if(sim>=0.5&&sa)return "姓名相近，地址相同";
    if(sim>=0.6&&pd(a["電話"],b["電話"])<=1)return "姓名相近，電話只差 1 碼";
    return "";
  }

  function extract(text,label){
    const rows=parseCSV(text);
    let hi=-1;
    for(let i=0;i<Math.min(20,rows.length);i++){
      if(rows[i].filter(c=>LOOKUP.has(hkey(c))).length>=2){hi=i;break;}
    }
    if(hi<0)throw new Error(label+"：前 20 列找不到可辨識的表頭，至少需要兩個已知欄位，例如「姓名」和「電話」。");
    const cols=[]; const used=new Set();
    rows[hi].forEach((h,i)=>{const f=LOOKUP.get(hkey(h));if(f&&!used.has(f)){cols.push([i,f]);used.add(f);}});
    const out=[];
    for(let i=hi+1;i<rows.length;i++){
      const row=rows[i];
      const first=row.map(clean).find(Boolean);
      if(!first||["合計","總計","小計"].includes(first))continue;
      const raw={};
      for(const [j,f] of cols)raw[f]=row[j]??"";
      const r=normalize(raw);
      r.source=label+" 第 "+(i+1)+" 列";
      out.push(r);
      if(out.length>500)throw new Error("網頁版最多處理 500 筆，請改用 Python 工具。");
    }
    return out;
  }

  function run(inputs){
    let records=[];
    for(const input of inputs){
      records=records.concat(extract(input.text,input.label));
      if(records.length>500)throw new Error("網頁版最多處理 500 筆，請改用 Python 工具。");
    }
    if(!records.length)throw new Error("沒有可整理的資料，請在表頭下方加入至少一筆客戶資料。");
    const merged=[];
    for(const r of records){
      const t=merged.find(m=>repeat(m,r));
      if(!t){merged.push({...r,sources:[r.source],amounts:[r["消費金額"]]});continue;}
      for(const f of FIELDS)if(!t[f]&&r[f])t[f]=r[f];
      const valid=x=>/^\d{4}-\d{2}-\d{2}$/.test(x);
      const old=t["來店日期"], nw=r["來店日期"];
      if(nw&&(!old||(valid(nw)&&(!valid(old)||nw>old))))t["來店日期"]=nw;
      t.amounts.push(r["消費金額"]);t.sources.push(r.source);
      const nums=t.amounts.filter(x=>typeof x==="number");
      const bad=t.amounts.filter(x=>typeof x==="string"&&x);
      t["消費金額"]=bad.length?bad[0]:nums.length?nums.reduce((a,b)=>a+b,0):null;
      t["待確認"]=[...new Set((t["待確認"]+"；"+r["待確認"]).split("；").filter(Boolean))].join("；");
    }
    merged.forEach((m,i)=>{
      m.id="C"+String(i+1).padStart(4,"0");
      if(m["電話"])m["待確認"]=m["待確認"].split("；").filter(x=>x&&x!=="缺少電話").join("；");
    });
    const review=[];
    for(let i=0;i<merged.length;i++)for(let j=i+1;j<merged.length;j++){
      const reason=fuzzy(merged[i],merged[j]);
      if(reason)review.push({a:merged[i],b:merged[j],reason});
    }
    return {input:records.length,merged,review};
  }

  function csvCell(v){
    if(typeof v==="number")return String(v);
    let s=String(v??"");
    if(/^[=+\-@\t\r]/.test(s))s="'"+s;
    return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  }
  function toCSV(rows){return "\uFEFF"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n")+"\r\n";}
  const api={decode,parseCSV,run,toCSV,FIELDS};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.MiniCleaner=api;
})(typeof window!=="undefined"?window:globalThis);
