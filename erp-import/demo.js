
const search=document.getElementById("search");
const filters=[...document.querySelectorAll("[data-filter]")];
let mode="all";
function filter(){
 const q=search.value.trim().toLowerCase();
 let count=0;
 document.querySelectorAll(".inventory tbody tr").forEach(row=>{
   const show=(mode==="all"||row.dataset.low==="true")&&row.dataset.search.toLowerCase().includes(q);
   row.hidden=!show;
   if(show)count++;
 });
 document.getElementById("empty").hidden=count!==0;
 document.getElementById("filter-count").textContent="顯示 "+count+" 項商品。目前庫存＝期初＋進貨－出貨。";
}
search.addEventListener("input",filter);
filters.forEach(btn=>btn.addEventListener("click",()=>{
 mode=btn.dataset.filter;
 filters.forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
 filter();
}));
const run=document.getElementById("run-import");
const reset=document.getElementById("reset-import");
const status=document.getElementById("import-status");
const initial=status.textContent;
run.addEventListener("click",()=>{
 status.textContent="試匯入完成，已匯入 6 筆，合計 149 件。另有 2 筆異常資料保留待查，未寫入系統。";
 run.disabled=true;
 run.textContent="試匯入已完成";
 reset.hidden=false;
 reset.focus();
});
reset.addEventListener("click",()=>{
 status.textContent=initial;
 run.disabled=false;
 run.textContent="試匯入 6 筆資料";
 reset.hidden=true;
 run.focus();
});
const links=[...document.querySelectorAll("nav a")];
function activate(id){
 links.forEach(a=>{
 if(a.getAttribute("href")==="#"+id)a.setAttribute("aria-current","true");
 else a.removeAttribute("aria-current");
 });
}

function showSection(resetScroll=false){
 const id=location.hash.slice(1);
 const sections=[...document.querySelectorAll(".appsection")];
 const active=sections.some(s=>s.id===id)?id:"inventory";
 sections.forEach(s=>s.hidden=s.id!==active);
 activate(active);
 if(resetScroll)window.scrollTo({top:0,behavior:"instant"});
}
links.forEach(a=>a.addEventListener("click",e=>{
 e.preventDefault();
 history.replaceState(null,"",a.getAttribute("href"));
 showSection(true);
}));
window.addEventListener("hashchange",()=>showSection(true));
showSection(Boolean(location.hash));

