const vm = require("node:vm");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const script = fs.readFileSync(__dirname+"/../../tools/juejin/browser/page.js","utf8");
async function test(path, texts, expected, change, active=true) {
  let now=0, actions=[];
  const elements = texts.map(innerText=>({
    innerText, childElementCount:0, getBoundingClientRect:()=>({x:0,y:0,width:1,height:1}),
    contains:()=>true, closest(){return this}, matches:()=>false,
    click(){actions.push(this.innerText);this.innerText="已签到"}
  }));
  await vm.runInNewContext(script,{
    Date:{now:()=>now}, location:{pathname:"/user/center/"+path,href:path},
    setTimeout(fn,ms){now+=ms;if(now===700 && change)elements[1].innerText=change;fn()},
    document:{querySelectorAll:()=>elements,elementFromPoint:()=>null},
    chrome:{runtime:{sendMessage:async m=>{if(m==="signed")actions.push(m);return active}}}
  });
  assert.deepEqual(actions,expected);
}
(async()=>{
  await test("signin",["已签到"],["signed"]);
  await test("signin",["立即签到"],["立即签到","signed"]);
  await test("lottery",["已签到","免费抽1次"],["免费抽1次"]);
  await test("lottery",["已签到","免费抽1次"],[],"单抽");
  await test("lottery",["已签到","免费抽1次"],[],null,false);
  await test("lottery",["已签到","免费抽1次","免费抽1次"],[]);
  await test("lottery",["免费抽1次"],[]);
  await test("lottery",["已签到","单抽","200","十连抽","2000"],[]);
  console.log("8 browser simulation cases passed");
})().catch(e=>{console.error(e);process.exitCode=1});
