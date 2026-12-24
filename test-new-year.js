/* Run with: node test-new-year.js   (needs jsdom) */
"use strict";
const { JSDOM } = require("jsdom");
const fs = require("fs"), path = require("path");
const HTML = fs.readFileSync(path.join(__dirname,"expense-manager.html"),"utf8");
const LS = "household-expense-manager-v1";
let pass=0, fail=0;
const eq=(n,a,b)=>{ const x=JSON.stringify(a), y=JSON.stringify(b);
  if(x===y){ pass++; console.log("  ok   "+n); } else { fail++; console.log("  FAIL "+n+"  -> "+x+" != "+y); } };
const cat=(id,o)=>({id,name:id,kind:"normal",onCard:null,split:{mode:"even"},amounts:{},...o});
const ledger=()=>({ version:1, app:"household-expense-manager", title:"T",
  people:[{id:"a",name:"A",color:"#222222"},{id:"b",name:"B",color:"#555555"}],
  lastYear:"2025", sync:{rev:1}, years:{
    "2025":{categories:[cat("old",{repeat:true,amounts:{12:1}})],splits:[]},
    "2026":{categories:[
      cat("rent",{repeat:true,amounts:{1:900,11:950,12:950},projected:{12:true}}),
      cat("zero",{repeat:true,amounts:{12:0}}),
      cat("noDec",{repeat:true,amounts:{11:20},projected:{11:true}}),
      cat("gas",{amounts:{12:300}}),
      cat("gone",{repeat:true,archived:true,amounts:{12:40}})
    ],splits:[{id:"s1",month:12,cost:10,paidBy:"a"}]} } });
function boot(){
  const w = new JSDOM(HTML,{url:"https://example.test/",runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(w){ w.localStorage.setItem(LS,JSON.stringify(ledger())); }}).window;
  const d = w.document, $ = id=>d.getElementById(id);
  $("btnAddYear").click();
  return {w, d, $, go:()=>d.querySelector(".modalfoot .primary"),
    year(v){ $("newYearIn").value=v; $("newYearIn").dispatchEvent(new w.Event("input")); },
    data(){ w.dispatchEvent(new w.Event("pagehide")); return w.eval("JSON.parse(JSON.stringify(data))"); }};
}
const all = v => Object.fromEntries(Array.from({length:12},(_,i)=>[i+1,v]));
{
  const t=boot(), before=ledger().years["2026"];
  eq("suggests the next year", t.$("newYearIn").value, "2027");
  t.go().click();
  const D=t.data(), c=Object.fromEntries(D.years["2027"].categories.map(x=>[x.id,x]));
  eq("copies from the previous year, not the open tab", Object.keys(c), ["rent","zero","noDec","gas","gone"]);
  eq("steady expense fills the year", c.rent.amounts, all(950));
  eq("filled months are projections", c.rent.projected, all(true));
  eq("a zero December counts", c.zero.amounts, all(0));
  eq("blank December stays blank", [c.noDec.amounts, c.noDec.projected], [{},undefined]);
  eq("other expenses stay blank", c.gas.amounts, {});
  eq("archived expenses stay blank", c.gone.amounts, {});
  eq("splits are not copied", D.years["2027"].splits, []);
  eq("source year untouched", D.years["2026"], before);
  eq("dialog closes", t.d.querySelector(".overlay"), null);
}
{
  const t=boot(); t.$("newYearDec").click(); t.go().click();
  eq("option off: no amounts", t.data().years["2027"].categories.map(c=>Object.keys(c.amounts).length), [0,0,0,0,0]);
}
{
  const t=boot(); t.$("newYearList").click();
  eq("no list, no amounts option", t.$("newYearDec").disabled, true);
  t.go().click(); eq("blank year", t.data().years["2027"].categories, []);
}
{
  const t=boot(); t.year("2030");
  eq("gap year: December unavailable", t.$("newYearDec").disabled, true);
  t.go().click(); eq("gap year copies open tab without amounts", t.data().years["2030"].categories.map(c=>[c.id,c.amounts]), [["old",{}]]);
}
{
  const t=boot(); t.year("20x"); eq("invalid year blocked", t.go().disabled, true);
  t.year("2026"); t.go().click();
  eq("existing year is opened, not replaced", t.data().years["2026"], ledger().years["2026"]);
}
console.log("\n"+pass+" passed, "+fail+" failed");
process.exit(fail?1:0);
