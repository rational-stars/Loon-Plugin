const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const script = fs.readFileSync(__dirname+"/../../tools/juejin/safari/juejin.user.js","utf8");
const signin = "/user/center/signin#jj-", lottery = "/user/center/lottery#jj-next";
const user = "123456789012345678";
const bound = () => ({account:user});
async function run(path,store,o={}) {
  const actions=[], requests=[], notes=[];
  let id=o.id||user, state=o.done??false;
  const window={}; window.top=window;
  const location={href:"https://juejin.cn"+path, assign:p=>actions.push(p)};
  const el={innerText:o.label||"立即签到",matches:()=>false,contains:()=>true,
    getBoundingClientRect:()=>({width:1,height:1,x:1,y:1}),
    click(){actions.push(this.innerText); if(!o.stale) state=true;}};
  const document={hidden:!!o.hidden,body:{appendChild:n=>notes.push(n.textContent)},
    createElement:()=>({style:{},setAttribute(){},remove(){}}),
    elementFromPoint:()=>el,querySelectorAll:()=>o.duplicate?[el,el]:[el]};
  const fetch=async(url,opts)=>{
    assert.equal(opts.credentials,"include");assert.equal(opts.redirect,"error");
    assert(!opts.headers && !opts.method);
    requests.push(url);
    if(url==="https://api.juejin.cn/user_api/v1/user/get"){
      const data={user_id:id}; if(o.change) id="888";
      return {ok:true,json:async()=>({err_no:o.expired?403:0,data})};
    }
    assert.equal(url,"https://api.juejin.cn/growth_api/v1/get_today_status");
    return {ok:true,json:async()=>({err_no:0,data:state})};
  };
  await vm.runInNewContext(script,{window,location,document,fetch,URL,AbortSignal,
    confirm:()=>!o.decline,setTimeout:(f,ms)=>{if(ms<1000)f()},
    GM:{getValue:async(k,d)=>store[k]??d,setValue:async(k,v)=>{store[k]=v}}});
  return {actions,requests,notes};
}
(async()=>{
  const store={};
  await run("/user/888",store);assert.deepEqual(store,{});
  await run("/user/"+user,store,{decline:true});assert.deepEqual(store,{});
  await run("/user/"+user,store);assert.deepEqual(store,bound());
  const read=await run(signin+"check",store);
  assert.equal(read.requests.length,2);assert.match(read.notes[0],/未签到/);
  assert.deepEqual(read.actions,[]);
  for(const o of [{expired:true},{hidden:true},{change:true},{duplicate:true},{id:"444"},{done:true},{label:"补签"}])
    assert.deepEqual((await run(signin+"sign",bound(),o)).actions,[]);
  assert.deepEqual((await run(signin+"sign",{},{})).actions,[]);
  assert.deepEqual((await run(signin+"sign",store)).actions,["立即签到"]);
  assert.deepEqual((await run(signin+"sign",store)).actions,[]);
  assert.deepEqual((await run(signin+"free",bound(),{stale:true})).actions,["立即签到"]);
  const free={done:true,label:"免费抽1次"};
  assert.deepEqual((await run(lottery,bound(),free)).actions,[]);
  for (const opts of [{},{decline:true},{duplicate:true},{label:"单抽 200"},{change:true}]){
    const a=bound();
    assert.deepEqual((await run(signin+"free",a,{done:true})).actions,[lottery]);
    assert.deepEqual((await run(lottery,a,{...free,...opts})).actions,Object.keys(opts).length?[]:["免费抽1次"]);
    assert.deepEqual((await run(lottery,a,free)).actions,[]);
  }
  console.log("Safari simulations passed: profile, read-only, expiry, account switch, sign, free draw, replay guard");
})().catch(e=>{console.error(e);process.exitCode=1});
