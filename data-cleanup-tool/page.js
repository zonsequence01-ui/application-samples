(() => {
  "use strict";
  const tabs=[...document.querySelectorAll('[role="tab"]')];
  function select(tab, updateHash=false){
    for(const t of tabs){
      const on=t===tab;
      t.setAttribute("aria-selected",String(on));
      t.tabIndex=on?0:-1;
      document.getElementById(t.getAttribute("aria-controls")).hidden=!on;
    }
    if(updateHash) history.replaceState(null,"","#"+tab.getAttribute("aria-controls"));
  }
  tabs.forEach((t,i)=>{
    t.addEventListener("click",()=>select(t,true));
    t.addEventListener("keydown",e=>{
      let n=null;
      if(e.key==="ArrowRight")n=(i+1)%tabs.length;
      if(e.key==="ArrowLeft")n=(i-1+tabs.length)%tabs.length;
      if(e.key==="Home")n=0;
      if(e.key==="End")n=tabs.length-1;
      if(n!==null){e.preventDefault();select(tabs[n],true);tabs[n].focus();}
    });
  });
  function fromHash(){
    const h=location.hash.slice(1);
    const t=tabs.find(x=>x.getAttribute("aria-controls")===h);
    if(t)select(t);
  }
  fromHash();
  window.addEventListener("hashchange",fromHash);

  const $=id=>document.getElementById(id);
  const form=$("clean-form"), text=$("csv-text"), files=$("csv-files"), status=$("clean-status"), out=$("clean-result"), info=$("file-info");
  const initial=text.value;
  let mode="text";
  let result=null;

  function el(tag,content,cls){
    const e=document.createElement(tag);
    if(content!==undefined)e.textContent=content;
    if(cls)e.className=cls;
    return e;
  }
  function clear(){
    result=null;
    status.textContent="";status.className="status";
    out.replaceChildren(el("p","按下「整理 CSV」，這裡會顯示整理後的資料。","empty"));
    text.removeAttribute("aria-invalid");
  }
  files.addEventListener("change",()=>{
    if(!files.files.length)return;
    mode="files";
    clear();
    text.disabled=true;
    info.textContent="已選擇："+[...files.files].map(f=>f.name).join("、");
  });
  text.addEventListener("input",()=>{if(result)clear();});
  $("reset-button").addEventListener("click",()=>{
    mode="text";files.value="";text.disabled=false;text.value=initial;info.textContent="";clear();
  });

  function makeTable(headers,rows,label){
    const wrap=el("div",undefined,"table-wrap");
    wrap.tabIndex=0;wrap.setAttribute("role","region");wrap.setAttribute("aria-label",label);
    const t=el("table",undefined,"data");
    const head=el("thead"), hr=el("tr");
    headers.forEach(h=>{const th=el("th",h);th.scope="col";if(h==="消費金額")th.className="num";hr.append(th);});
    head.append(hr);t.append(head);
    const body=el("tbody");
    rows.forEach(row=>{
      const tr=el("tr");
      row.forEach((v,i)=>{
        const td=el("td",v===null||v===undefined?"":String(v));
        if(headers[i]==="消費金額")td.className="num";
        if((headers[i]==="待確認"||headers[i]==="疑似原因")&&v)td.className="warn";
        tr.append(td);
      });
      body.append(tr);
    });
    t.append(body);wrap.append(t);return wrap;
  }
  function download(name,rows){
    const blob=new Blob([MiniCleaner.toCSV(rows)],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const button=$("clean-button");
    button.disabled=true;
    try{
      let inputs=[], encodings=[];
      if(mode==="files"){
        const selected=[...files.files];
        const total=selected.reduce((n,f)=>n+f.size,0);
        if(total>2*1024*1024)throw new Error("檔案合計超過 2 MB，請改用 Python 工具。");
        for(const f of selected){
          const d=MiniCleaner.decode(await f.arrayBuffer());
          inputs.push({text:d.text,label:f.name});
          encodings.push(f.name+"："+d.encoding);
        }
      }else{
        if(!text.value.trim())throw new Error("請貼上 CSV 內容，或選擇 CSV 檔案。");
        inputs=[{text:text.value,label:"貼上的 CSV"}];
      }
      result=MiniCleaner.run(inputs);
      const r=result;
      text.removeAttribute("aria-invalid");
      status.className="status";
      status.textContent="輸入 "+r.input+" 筆，整理後 "+r.merged.length+" 位客戶，合併 "+(r.input-r.merged.length)+" 筆，疑似重複 "+r.review.length+" 組。";
      if(encodings.length)info.textContent="已讀取："+encodings.join("、");
      const cols=["姓名","電話","縣市","來店日期","消費金額","待確認"];
      const limit=50;
      out.replaceChildren(makeTable(cols,r.merged.slice(0,limit).map(m=>cols.map(c=>m[c])),"瀏覽器整理結果"));
      if(r.merged.length>limit)out.append(el("p","畫面顯示前 50 位客戶，下載的 CSV 包含全部資料。","table-note"));
      if(r.review.length){
        out.append(el("h3","疑似重複，兩筆都已保留","review-title"));
        out.append(makeTable(["客戶甲","客戶乙","疑似原因"],r.review.slice(0,limit).map(x=>[x.a["姓名"]+" "+x.a["電話"],x.b["姓名"]+" "+x.b["電話"],x.reason]),"瀏覽器找出的疑似重複"));
      }
      const actions=el("div",undefined,"actions");
      const a=el("button","下載整理後 CSV","btn");a.type="button";
      a.addEventListener("click",()=>{
        const fields=MiniCleaner.FIELDS;
        download("customers-cleaned.csv",[["客戶編號",...fields,"合併筆數","資料來源","待確認"],...r.merged.map(m=>[m.id,...fields.map(f=>m[f]),m.sources.length,m.sources.join("、"),m["待確認"]])]);
      });
      actions.append(a);
      if(r.review.length){
        const b=el("button","下載疑似重複 CSV","btn");b.type="button";
        b.addEventListener("click",()=>download("duplicates-review.csv",[["客戶甲","姓名甲","電話甲","客戶乙","姓名乙","電話乙","疑似原因"],...r.review.map(x=>[x.a.id,x.a["姓名"],x.a["電話"],x.b.id,x.b["姓名"],x.b["電話"],x.reason])]));
        actions.append(b);
      }
      out.append(actions);
    }catch(err){
      result=null;
      status.className="status error";
      status.textContent=err.message||"無法整理這份資料，請檢查 CSV 格式。";
      out.replaceChildren();
      if(mode==="text")text.setAttribute("aria-invalid","true");
    }finally{button.disabled=false;}
  });
})();
