(async () => {
  const start = await chrome.runtime.sendMessage("start").catch(()=>false);
  if (!start) return;
  const sign = location.pathname === "/user/center/signin";
  const path = location.href;
  const label = el => el.innerText.replace(/\s+/g,"");
  const visible = el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  };
  const match = re => [...document.querySelectorAll("button,a,div,span,[role=button]")]
    .filter(el => el.childElementCount === 0 && visible(el) && re.test(label(el)));
  const signed = () => match(/^(今日)?已签到$/).length > 0;
  function candidate() {
    const re = sign ? /^(立即签到|去签到|签到领矿石)$/ : /^免费抽(奖)?[1一]次$/;
    const found = match(re);
    if (found.length !== 1) return null;
    const el = found[0];
    const target = el.closest("button,[role=button],a") || el.parentElement;
    if (!target || !re.test(label(target)) || target.matches(":disabled,[aria-disabled=true]")) return null;
    return el;
  }
  let attempted = false;
  const end = Date.now()+20000;
  while (location.href === path && Date.now() < end) {
    await new Promise(resolve=>setTimeout(resolve,350));
    if (document.hidden || location.href !== path || Date.now() >= end) continue;
    if (sign && signed()) {
      await chrome.runtime.sendMessage("signed").catch(()=>{});
      return;
    }
    if (attempted || (!sign && !signed())) continue;
    const el = candidate();
    if (!el) continue;
    await new Promise(resolve=>setTimeout(resolve,350));
    if (document.hidden || location.href !== path || Date.now() >= end || candidate() !== el ||
        (sign ? signed() : !signed())) continue;
    attempted = true;
    if (!await chrome.runtime.sendMessage("authorize").catch(()=>false)) break;
    if (document.hidden || location.href !== path || Date.now() >= end || candidate() !== el ||
        (sign ? signed() : !signed())) break;
    el.click();
    if (!sign) break;
  }
  await chrome.runtime.sendMessage("stop").catch(()=>{});
})();
