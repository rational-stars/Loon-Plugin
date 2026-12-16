// ==UserScript==
// @name         掘金 · 本人主页签到助手
// @version      0.1.0
// @description  核对 Safari 登录账号，仅处理已授权账号的签到及明确免费的单抽。
// @match        https://juejin.cn/user/*
// @noframes
// @run-at       document-end
// @inject-into  content
// @grant        GM.getValue
// @grant        GM.setValue
// ==/UserScript==
(async () => {
  "use strict";
  const url = new URL(location.href);
  if (window.top !== window || url.origin !== "https://juejin.cn" || document.hidden) return;
  const profile = /^\/user\/([1-9]\d{0,24})\/?$/.exec(url.pathname);
  const center = "/user/center/";
  const sign = url.pathname === center+"signin";
  const draw = url.pathname === center+"lottery";
  const mode = url.hash.slice(1);
  if (!profile && !(sign && ["jj-check","jj-sign","jj-free"].includes(mode)) &&
      !(draw && mode === "jj-next")) return;
  const day = () => new Date(Date.now()+28800000).toISOString().slice(0,10);
  const date = day();
  const active = () => !document.hidden && location.href === url.href && day() === date;
  const wait = () => new Promise(resolve=>setTimeout(resolve,350));
  const note = document.createElement("div");
  note.style.cssText = "position:fixed;left:5%;right:5%;bottom:10%;padding:14px;border-radius:12px;background:#12459c;color:white;z-index:2147483647;font:15px/1.5 system-ui";
  note.setAttribute("role","status");
  const tell = text => {
    if (!active()) return;
    note.textContent = "掘金助手 · " + text;
    document.body.appendChild(note);
    note.onclick = () => note.remove();
    setTimeout(()=>note.remove(),9000);
  };
  async function get(path) {
    const r = await fetch("https://api.juejin.cn/"+path, {
      credentials:"include",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)
    });
    if (!r.ok) throw Error();
    const body = await r.json();
    if (body.err_no !== 0) throw Error();
    return body.data;
  }
  async function account() {
    const id = (await get("user_api/v1/user/get"))?.user_id;
    if (typeof id !== "string" || !/^[1-9]\d{0,24}$/.test(id)) throw Error();
    return id;
  }
  async function signed() {
    const value = await get("growth_api/v1/get_today_status");
    if (typeof value !== "boolean") throw Error();
    return value;
  }
  function button() {
    const label = sign ? /^(立即签到|去签到|签到领矿石)$/ : /^免费抽(奖)?[1一]次$/;
    const matches = [...document.querySelectorAll("button,[role=button],a")].filter(el=>{
      if (el.matches(":disabled,[aria-disabled=true]") || !label.test(el.innerText?.replace(/\s+/g,""))) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    return matches.length === 1 ? matches[0] : null;
  }
  try {
    const id = await account();
    const bound = await GM.getValue("account","");
    if (!active()) return;
    if (profile) {
      if (profile[1] !== id) return;
      if (bound === id) return tell("已核对本人登录状态。");
      if (!confirm("绑定当前官网账号，允许在打开任务链接时签到？免费单抽另行确认。")) return;
      if (active() && await account() === id) {
        await GM.setValue("account",id);
        tell("本人账号已绑定。无需填写登录参数。");
      }
      return;
    }
    if (bound !== id) return tell("请先在 Safari 打开自己的掘金个人主页并确认绑定。");
    if (draw) {
      const next = await GM.getValue("next",null);
      if (next?.id !== id || next.date !== date || next.until <= Date.now()) return;
      await GM.setValue("next",null);
    }
    let done = await signed();
    if (mode === "jj-check") return tell(done ? "今日已签到，仅查询。" : "今日未签到，仅查询。");
    if (!done && draw) return tell("未确认签到，未抽奖。");
    if ((sign && !done) || draw) {
      const key = sign ? "sign" : "draw";
      if (await GM.getValue(key,"") === date) return tell("当天已尝试，请在官网核对。");
      let el;
      for (let i=0; active() && i<24; i++) {
        el = button();
        await wait();
        if (el && el === button()) break;
        el = null;
      }
      if (!el || !active()) return tell(sign ? "未识别唯一签到按钮。" : "未识别唯一免费单抽按钮，未抽奖。");
      if (draw && !confirm("当前显示免费单抽。若其他设备同时操作仍可能扣矿石，是否尝试一次？")) return;
      if (await account() !== id || await GM.getValue("account","") !== id ||
          await signed() !== draw || await GM.getValue(key,"") === date ||
          !active() || button() !== el) return tell("账号、状态或按钮变化，已停止。");
      await GM.setValue(key,date);
      if (await GM.getValue(key,"") !== date || !active() || button() !== el) return;
      el.click();
      if (draw) return tell("已点击免费单抽，请核对官网结果及费用。");
      await wait(); await wait();
      done = await signed();
      if (!done) return tell("尚未核验签到成功，不重试。");
    }
    if (active() && done && mode === "jj-free") {
      await GM.setValue("next",{id,date,until:Date.now()+30000});
      if (active()) location.assign(center+"lottery#jj-next");
    } else tell("已核验今日签到。");
  } catch (_) { tell("无法核验，请检查 Safari 登录、网络和脚本权限，未重试。"); }
})();
