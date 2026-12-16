// Chrome 自行附带官网登录态。插件无 cookies 权限，不接收或保存登录凭证。
const center = "https://juejin.cn/user/center/";
const alarm = "juejin-daily";
const local = chrome.storage.local;
const day = () => new Date(Date.now()+28800000).toISOString().slice(0,10);
let job;
async function self() {
  const r = await fetch("https://api.juejin.cn/user_api/v1/user/get", {
    credentials:"include", redirect:"error", cache:"no-store", signal:AbortSignal.timeout(7000)
  });
  if (!r.ok) return null;
  const p = await r.json();
  const id = p.data?.user_id;
  return p.err_no === 0 && typeof id === "string" && /^[1-9]\d{0,24}$/.test(id) ? id : null;
}
function badge(text) { return chrome.action.setBadgeText({text}); }
async function schedule() {
  if (!(await local.get("account")).account) return;
  const next = new Date();
  next.setHours(9,5,0,0);
  if (next.getTime() <= Date.now()) next.setDate(next.getDate()+1);
  await chrome.alarms.create(alarm,{when:next.getTime()});
}
chrome.runtime.onStartup.addListener(()=>schedule().catch(()=>badge("!")));
chrome.runtime.onInstalled.addListener(()=>schedule().catch(()=>badge("!")));
chrome.action.onClicked.addListener(async tab=>{
  try {
    if ((await local.get("account")).account) {
      job = null;
      await local.remove("account");
      await chrome.alarms.clear(alarm);
      return badge("");
    }
    const match = /^https:\/\/juejin\.cn\/user\/([1-9]\d{0,24})\/?(?:[?#].*)?$/.exec(tab.url || "");
    if (!match || tab.incognito || await self() !== match[1]) return badge("!");
    await local.set({account:match[1]});
    await schedule();
    await badge("ON");
  } catch (_) { await badge("!"); }
});
chrome.alarms.onAlarm.addListener(async event=>{
  if (event.name !== alarm) return;
  try {
    await schedule();
    const {account,attempt} = await local.get(["account","attempt"]);
    if (!account || attempt === day() || (job && job.until > Date.now())) return;
    if (await self() !== account) return badge("!");
    if ((await local.get("account")).account !== account) return;
    const current = job = {account,day:day(),until:Date.now()+60000,step:"signin"};
    await local.set({attempt:current.day});
    const tab = await chrome.tabs.create({url:"about:blank",active:true});
    if (job !== current) return;
    current.tab = tab.id;
    await chrome.tabs.update(tab.id,{url:center+"signin"});
  } catch (_) { job = null; await badge("!"); }
});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  const active = job;
  if (!active || active.until <= Date.now() || active.day !== day() || sender.frameId !== 0 ||
      !sender.tab || sender.tab.id !== active.tab || sender.url !== center+active.step) return;
  if (msg === "start" && !active.started) {
    active.started = true;
    reply(true);
  } else if (msg === "authorize" && active.started && !active.attempted) {
    active.attempted = true;
    self().then(id=>reply(job === active && active.until > Date.now() &&
      active.day === day() && id === active.account)).catch(()=>reply(false));
    return true;
  } else if (msg === "signed" && active.started && active.step === "signin") {
    active.step = "lottery";
    active.started = active.attempted = false;
    chrome.tabs.update(active.tab,{url:center+"lottery"}).catch(()=>{ job=null; });
  } else if (msg === "stop") {
    job = null;
  }
});
