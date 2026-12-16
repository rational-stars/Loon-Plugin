const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(__dirname + "/../../juejin/juejin.js", "utf8");
const state = "get_today_status", sign = "check_in", config = "lottery_config/get", draw = "lottery/draw";
const one = {free_count:1, point_cost:200}, zero = {free_count:0, point_cost:200};
const token = "fake_local_test";
let count = 0;
async function check(expected, queue, pattern, opts = {}) {
  const calls = [], messages = [], store = opts.store || {};
  const key = "juejin.account.v1";
  if (opts.bound !== false) store[key] = "123456";
  if (opts.args?.session === undefined) {
    expected = ["user/get", ...expected];
    queue = [Object.hasOwn(opts,"profile") ? opts.profile : {user_id:"123456"}, ...queue];
  }
  const request = method => (o, cb) => {
    calls.push(o);
    const route = expected[calls.length-1];
    assert.equal(o.url, route === "user/get" ? "https://api.juejin.cn/user_api/v1/user/get" :
      "https://api.juejin.cn/growth_api/v1/" + route);
    assert.equal(o.insecure,false);
    assert.equal(method, [draw,sign].includes(expected[calls.length-1]) ? "post" : "get");
    assert.equal(o.headers.Cookie, opts.args?.session === "" ? undefined : "sessionid=" + token);
    assert.equal(o["auto-redirect"],false);
    assert.equal(o["auto-cookie"],false);
    const v = queue.shift();
    setImmediate(() => cb(v==="timeout", {status: v==="http" ? 401 : 200},
      v==="empty" ? "" : JSON.stringify({err_no:v==="denied"?403:0,data:v})));
  };
  let done = 0;
  await new Promise((resolve,reject)=>{
    const timer = setTimeout(()=>reject(Error("no done")),1000);
    vm.runInNewContext(source,{
      $argument:{session:token,readOnly:false,autoDraw:true,...opts.args},
      $persistentStore:{read:k=>store[k],write:(v,k)=>!opts.fail && !!(store[k]=v)},
      $notification:{post:(a,b,m,o)=>{messages.push(m);if(opts.link) assert.equal(o.openUrl,"https://juejin.cn/user/center/signin#"+opts.link)}},
      $httpClient:{post:request("post"),get:request("get")},
      $done:()=>{done++;clearTimeout(timer);resolve()}
    });
  });
  assert.equal(done,1);
  assert.equal(messages.length,1);
  assert.doesNotMatch(messages[0], /fake_local_test/);
  assert.match(messages[0],pattern);
  assert.deepEqual(calls.map(c=>c.url.split("/v1/")[1]),expected);
  assert.equal(queue.length,0);
  count++;
}
(async()=>{
  const balance = "get_cur_point", counts = "get_counts";
  const stats = {cont_count:1,sum_count:17};
  const read = {args:{readOnly:true}};
  await check([state,config,balance,counts],[true,zero,2466,stats],/已签到；免费抽奖：0 次/,read);
  await check([state,config,balance,counts],[false,one,0,stats],/未签到；免费抽奖：1 次/,read);
  await check([state,config,balance,counts],[true,"empty",2466,stats],/已签到；免费抽奖：响应为空.*余额 2466 矿石；连续 1 天，累计 17 天/,read);
  await check([],[],/仅查询/,{args:{readOnly:true,session:""},link:"jj-check"});
  await check([],[],/签到及确认免费单抽/,{args:{session:""},link:"jj-free"});
  await check([],[],/签到/,{args:{session:"",autoDraw:false},link:"jj-sign"});
  await check([],[],/打开掘金/,{args:{session:""}});
  await check([],[],/仅填写/,{args:{session:"bad\r\nvalue"}});
  for(const v of ["denied","empty","http","timeout",null,"true"]) await check([state],[v],/未重试/);
  await check([state,sign],[false,"timeout"],/未重试/);
  await check([state,sign,state],[false,{},false],/未确认/);
  await check([state,sign,state,config],[false,{incr_point:1},true,zero],/获得 1 矿石。没有免费/);
  await check([state,config],[true,zero],/未抽奖/);
  for (const v of ["empty",{}, {free_count:"1"},{free_count:-1},{free_count:0.5}])
    await check([state,config],[true,v],/未重试/);
  await check([state],[true],/自动抽奖已关闭/,{args:{autoDraw:false}});
  await check([state,config,config],[true,one,zero],/未抽奖/);
  await check([state,config,config],[true,one,one],/已跳过/,{fail:true});
  const store = {};
  await check([state,config,config,draw],[true,one,one,"timeout"],/未重试/,{store});
  await check([state,config],[true,one],/不再提交/,{store});
  await check([state,config,config,draw,config],[true,one,one,{lottery_cost:0},one],/未确认/);
  await check([state,sign,state,config,config,draw,config],[false,{},true,one,one,{lottery_name:"33矿石",lottery_cost:0},zero],/抽中：33矿石/);
  await check([state,config,balance,counts],[false,one,"timeout",stats],/余额查询失败.*累计 17 天/,{args:{readOnly:undefined}});
  await check([state,config,balance,counts],[true,zero,-1,{}],/余额未知.*签到统计未知/,{args:{readOnly:"true"}});
  await check([state,config,config,draw],[true,one,one,{}],/无法确认抽奖费用/);
  await check([state,config,config,draw],[true,one,one,{lottery_cost:200}],/警告.*200 矿石/);
  await check([state,sign,state,config,config,draw,config],[false,{incr_point:1,sum_point:2428},true,one,one,{lottery_name:"38矿石",lottery_cost:0},zero],/获得 1 矿石.*消耗 0 矿石.*抽中：38矿石/);
  const fresh = {};
  await check([state,config,balance,counts],[true,zero,0,stats],/已更新本机账号绑定/,{...read,bound:false,store:fresh});
  assert.deepEqual(fresh,{"juejin.account.v1":"123456"});
  await check([],[],/请先运行一次仅查询/,{bound:false});
  await check([],[],/账号未绑定或已切换/,{profile:{user_id:"98765"}});
  for(const profile of [null,"empty","denied",{user_id:123},{user_id:"0"}])
    await check([],[],/核验个人主页/,{profile});
  const locked = {};
  await check([state,sign],[false,"timeout"],/未重试/,{store:locked});
  await check([state],[false],/今天已尝试签到/,{store:locked});
  await check([state],[false],/本机无法保存/,{fail:true});
  console.log(count+" offline cases passed");
})().catch(e=>{console.error(e);process.exitCode=1});
