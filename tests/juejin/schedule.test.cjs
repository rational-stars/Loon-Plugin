const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const dir = __dirname + "/../../tools/juejin/browser/";
const manifest = JSON.parse(fs.readFileSync(dir+"manifest.json"));
assert(!manifest.permissions.includes("cookies"));
const events = {}, saved = {}, alarms = new Map(), tabs = [];
const event = key => ({addListener(fn){events[key]=fn}});
let user="123", badge="";
const chrome = {
  runtime:{onStartup:event("startup"),onInstalled:event("install"),onMessage:event("message")},
  alarms:{onAlarm:event("run"),create:(k,v)=>alarms.set(k,v),clear:k=>alarms.delete(k)},
  storage:{local:{get:async()=>({...saved}),set:async v=>Object.assign(saved,v),remove:async k=>delete saved[k]}},
  tabs:{create:async()=>({id:7}),update:async(id,o)=>tabs.push(o.url)},
  action:{onClicked:event("click"),setBadgeText:o=>badge=o.text}
};
const fetch=async(url,options)=>{
  assert.equal(url,"https://api.juejin.cn/user_api/v1/user/get");
  assert.equal(options.credentials,"include");
  assert.equal(options.redirect,"error");
  assert(!options.headers);
  return {ok:true,json:async()=>({err_no:0,data:{user_id:user}})};
};
vm.runInNewContext(fs.readFileSync(dir+manifest.background.service_worker,"utf8"),{chrome,fetch,AbortSignal});
const profile = {url:"https://juejin.cn/user/123"};
const run = ()=>events.run({name:"juejin-daily"});
const send=(msg,id=7)=>new Promise(resolve=>{
  if(events.message(msg,{frameId:0,tab:{id},url:tabs.at(-1)},resolve)!==true) resolve(false);
});
(async()=>{
  await events.click({url:"https://juejin.cn/user/999"});
  assert.equal(badge,"!"); assert.equal(alarms.size,0);
  await events.click(profile);
  assert.equal(badge,"ON"); assert.equal(saved.account,user);
  const next = new Date(alarms.get("juejin-daily").when);
  assert.equal(next.getHours(),9);assert.equal(next.getMinutes(),5);
  user="555";await run();assert.equal(tabs.length,0);
  user="123";await run();assert.equal(tabs.length,1);
  assert.equal(await send("start",8),false);
  assert(await send("start"));
  assert(await send("authorize"));
  assert.equal(await send("authorize"),false);
  await send("signed");
  assert.equal(tabs.at(-1),"https://juejin.cn/user/center/lottery");
  assert(await send("start"));user="555";
  assert.equal(await send("authorize"),false);
  await send("stop"); user="123"; await run();assert.equal(tabs.length,2);
  await events.click(profile);assert.equal(alarms.size,0);assert(!saved.account);
  console.log("Schedule simulation passed: binding, account change, tab isolation, single attempt, disable");
})().catch(e=>{console.error(e);process.exitCode=1});
