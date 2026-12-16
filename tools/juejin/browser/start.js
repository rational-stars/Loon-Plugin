// 仅响应用户点击，绑定本次新建的标签页。浏览器休眠导致状态丢失时停止。
let job;
chrome.action.onClicked.addListener(async () => {
  if (job && job.until > Date.now()) return;
  const current = job = {until: Date.now()+60000, step:"signin"};
  try {
    const tab = await chrome.tabs.create({url:"about:blank",active:true});
    current.tab = tab.id;
    await chrome.tabs.update(tab.id,{url:"https://juejin.cn/user/center/signin"});
  } catch (_) { job = null; }
});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if (!job || job.until <= Date.now() || sender.frameId !== 0 ||
      !sender.tab || sender.tab.id !== job.tab ||
      sender.url !== "https://juejin.cn/user/center/" + job.step) return;
  if (msg === "start" && !job.started) {
    job.started = true;
    reply(true);
  } else if (msg === "signed" && job.started && job.step === "signin") {
    job.step = "lottery";
    job.started = false;
    chrome.tabs.update(job.tab,{url:"https://juejin.cn/user/center/lottery"});
  } else if (msg === "stop") {
    job = null;
  }
});
