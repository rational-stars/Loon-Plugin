// Loon：只使用本机插件参数，不解密 App 流量，不记录 Cookie 或响应正文。
const base = "https://api.juejin.cn/growth_api/v1/";
const center = "https://juejin.cn/user/center/";
const args = typeof $argument === "object" && $argument || {};
const session = String(args.session || "").trim();
const dateKey = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const today = dateKey();
const profileUrl = "https://api.juejin.cn/user_api/v1/user/get";
const accountKey = "juejin.account.v1";
const signKey = "juejin.sign.attempt.v1";
const drawKey = "juejin.draw.attempt.v1";
let page = "signin";
let result = "";
let stage = "查询签到状态";

function request(path, method = "get") {
  return new Promise((resolve, reject) => {
    const options = {
      url: path === "profile" ? profileUrl : base + path, insecure: false, timeout: 7000, "auto-cookie": false, "auto-redirect": false,
      headers: { Referer: center + page, Origin: "https://juejin.cn" }
    };
    if (session) options.headers.Cookie = "sessionid=" + session;
    if (method === "post") {
      options.headers["Content-Type"] = "application/json";
      options.body = "{}";
    }
    $httpClient[method](options, (error, response, text) => {
      const status = Number(response && response.status);
      if (error || !status) return reject("网络异常");
      if (status !== 200) return reject("HTTP " + status);
      let payload;
      try { payload = JSON.parse(text); } catch (_) { return reject("响应为空或不是 JSON"); }
      if (!payload || payload.err_no !== 0) {
        return reject(payload && payload.err_no === 403 ? "请检查登录状态" : "业务请求未成功");
      }
      resolve(payload.data);
    });
  });
}

// 个人主页接口只用于核对当前登录账号。只读模式允许换绑，不保存整份资料。
async function verifyAccount(readOnly) {
  stage = "核验个人主页";
  const profile = await request("profile");
  const id = profile && profile.user_id;
  if (typeof id !== "string" || !/^[1-9]\d{0,24}$/.test(id)) throw "当前账号无法确认";
  if ($persistentStore.read(accountKey) === id) return;
  if (!readOnly) throw "账号未绑定或已切换，请先运行一次仅查询";
  if (!$persistentStore.write(id, accountKey) || $persistentStore.read(accountKey) !== id)
    throw "本机绑定失败";
  result = "已更新本机账号绑定。";
}

function reserve(key) {
  if (today !== dateKey() || $persistentStore.read(key) === today) return false;
  return $persistentStore.write(today, key) && $persistentStore.read(key) === today;
}

async function signed() {
  const value = await request("get_today_status");
  if (typeof value !== "boolean") throw "签到状态不明确";
  return value;
}

async function remaining() {
  const data = await request("lottery_config/get");
  if (!data || !Number.isSafeInteger(data.free_count) || data.free_count < 0) throw "免费次数不明确";
  return data.free_count;
}

const natural = v => Number.isSafeInteger(v) && v >= 0;

async function accountSummary() {
  const parts = [];
  // 余额和签到统计互不依赖，单项失败不覆盖已确认的结果。
  try {
    const n = await request("get_cur_point");
    parts.push(natural(n) ? "余额 " + n + " 矿石" : "余额未知");
  } catch (_) { parts.push("余额查询失败"); }
  try {
    const c = await request("get_counts");
    parts.push(c && natural(c.cont_count) && natural(c.sum_count) && c.cont_count <= c.sum_count
      ? "连续 " + c.cont_count + " 天，累计 " + c.sum_count + " 天" : "签到统计未知");
  } catch (_) { parts.push("签到统计查询失败"); }
  return parts.join("；");
}

async function probe() {
  let status, free;
  const explain = e => typeof e === "string" ? e : "运行异常";
  try { status = await signed() ? "已签到" : "未签到"; }
  catch (e) { status = explain(e); }
  page = "lottery";
  try { free = (await remaining()) + " 次"; }
  catch (e) { free = explain(e); }
  const message = "签到：" + status + "；免费抽奖：" + free;
  return message + "；" + await accountSummary();
}

async function run() {
  const readOnly = args.readOnly !== false && args.readOnly !== "false";
  if (!session) {
    const draw = args.autoDraw === true || args.autoDraw === "true";
    page = "signin#" + (readOnly ? "jj-check" : draw ? "jj-free" : "jj-sign");
    return "点此打开掘金官网（" + (readOnly ? "仅查询" : draw ? "签到及确认免费单抽" : "签到") +
      "）。需 Safari 助手和本人主页绑定；未安装时请手动操作。";
  }
  if (!/^[A-Za-z0-9._~%+-]{8,512}$/.test(session)) return "请仅填写 sessionid 的值。";
  await verifyAccount(readOnly);
  if (readOnly) return probe();
  stage = "查询签到状态";
  if (await signed()) {
    result = "今日已签到。";
  } else {
    stage = "提交签到";
    if (today !== dateKey()) return "已跨日，请重新查询。";
    if (!reserve(signKey)) return "今天已尝试签到或本机无法保存记录，请在 App 核对。";
    const sign = await request("check_in", "post");
    stage = "核验签到";
    if (dateKey() !== today || !(await signed())) throw "未确认今日记录";
    result = "已核验签到成功。";
    if (sign && Number.isSafeInteger(sign.incr_point) && sign.incr_point > 0) {
      result += "获得 " + sign.incr_point + " 矿石。";
    }
  }
  page = "lottery";
  stage = "查询免费次数";
  if (args.autoDraw !== true && args.autoDraw !== "true") return "自动抽奖已关闭。";
  const count = await remaining();
  if (!count) return "没有免费机会，未抽奖。";
  stage = "检查抽奖记录";
  if ($persistentStore.read(drawKey) === today) return "本机今日已尝试抽奖，不再提交。";
  // 通用抽奖接口不保证免费。写入先于提交，超时也不重抽。
  stage = "复核免费次数";
  if (await remaining() !== count || today !== dateKey()) return "日期或次数已变，未抽奖。";
  if (!reserve(drawKey)) return "无法锁定本次抽奖，已跳过。";
  stage = "提交抽奖";
  const prize = await request("lottery/draw", "post");
  if (!prize || !natural(prize.lottery_cost)) return "无法确认抽奖费用，请到 App 核对，未重试。";
  if (prize.lottery_cost !== 0) return "警告：本次抽奖消耗 " + prize.lottery_cost + " 矿石，请关闭自动抽奖。";
  result += "抽奖消耗 0 矿石。";
  stage = "核验抽奖";
  if (await remaining() !== count - 1 || today !== dateKey()) throw "未确认免费次数减少";
  const name = prize && prize.lottery_name;
  return "免费次数已减少 1 次。" + (typeof name === "string" && name.length <= 40 ? "抽中：" + name : "请查看我的收获。");
}

function finish(message) {
  try {
    $notification.post("掘金签到与免费抽奖", "", result + message, {openUrl: center + page});
  } catch (_) {
    try { $notification.post("掘金", "", result + message); } catch (_) {}
  } finally { $done(); }
}

run().then(finish, error => {
  finish(stage + "：" + (typeof error === "string" ? error : "运行异常") + "。未重试，请点此到官网核对。");
});
