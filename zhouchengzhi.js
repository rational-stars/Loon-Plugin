// 周成芝 Loon 签到：保存真实请求模板；定时查询 -> 必要时签到 -> 再查询核验。
// 凭证仅保存在 Loon 本机。不要上传持久化数据或原始抓包。
const settings = {
  appId: "wxbb5bd60facc469ec",
  baseUrl: "https://pos.meituan.com/api/v1/crm/frontend/campaign/sign-in/",
  profileKey: "zhouchengzhi.profile.v1",
  timeout: 8000,
};
const title = "周成芝签到";
const headerNames = [
  "x-appid", "x-token", "tenantid", "orgid", "poiid", "poitype",
  "campaignid", "campaigntype", "x-user", "x-userinfo", "x-openid", "x-unionid",
  "app-platform", "app-version", "versioncode", "app-container", "appcode",
  "app-id", "app-template", "x-platform", "x-wxappversion", "m-appkey",
  "xweb_xhr", "content-type", "user-agent", "referer", "accept", "accept-language",
];
let ended = false;

if (typeof $request !== "undefined" && $request) {
  try {
    capture($request);
  } catch (_) {
    notify("凭证采集失败，请检查 Loon 本地存储。原请求保持不变。");
  } finally {
    $done({}); // 不修改、不中断微信请求或响应。
  }
} else {
  try {
    signIn();
  } catch (_) {
    finish("无法读取签到凭证，请重新打开签到页更新。");
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseObject(text) {
  const value = JSON.parse(text);
  if (!isObject(value)) throw new Error("JSON object required");
  return value;
}

function cleanHeaders(headers) {
  const result = {};
  Object.keys(headers || {}).forEach(function (key) {
    const name = key.toLowerCase();
    if (headerNames.includes(name) && typeof headers[key] === "string") result[name] = headers[key];
  });
  // 不缓存 mtgsig、trace、Host、Content-Length 等短期签名/传输层字段。
  result["content-type"] = result["content-type"] || "application/json;charset=UTF-8";
  return result;
}

function accountId(headers) {
  return headers["x-openid"] || headers["x-user"] || "";
}

function hasCampaign(body) {
  return isObject(body) && ["string", "number"].includes(typeof body.campaignId) && String(body.campaignId).trim() !== "";
}

function validCardId(value) {
  return (typeof value === "number" && Number.isSafeInteger(value) && value > 0) ||
    (typeof value === "string" && /^[1-9]\d*$/.test(value));
}

function isReady(profile) {
  if (!isObject(profile) || profile.version !== 1 || !isObject(profile.headers)) return false;
  const headers = profile.headers;
  return headers["x-appid"] === settings.appId && typeof headers["x-token"] === "string" &&
    headers["x-token"].trim() !== "" && accountId(headers) !== "" && profile.account === accountId(headers) &&
    hasCampaign(profile.queryBody) && hasCampaign(profile.signBody) && validCardId(profile.signBody.cardId) &&
    String(profile.queryBody.campaignId) === profile.campaignId &&
    String(profile.signBody.campaignId) === profile.campaignId &&
    (!headers.campaignid || String(headers.campaignid) === profile.campaignId);
}

function capture(request) {
  const path = String(request.url || "").split("?")[0];
  const endpoint = path === settings.baseUrl + "records-and-incentives" ? "query" :
    path === settings.baseUrl + "participate" ? "sign" : "";
  if (!endpoint || String(request.method).toUpperCase() !== "POST") return;
  const headers = cleanHeaders(request.headers);
  if (headers["x-appid"] !== settings.appId || !headers["x-token"] || !headers["x-token"].trim() || !accountId(headers)) return;
  const body = parseObject(request.body);
  if (!hasCampaign(body) || (endpoint === "sign" && !validCardId(body.cardId))) return;
  if (headers.campaignid && String(headers.campaignid) !== String(body.campaignId)) return;

  if (typeof $response !== "undefined" && $response) {
    const status = Number($response.status);
    if (!(status >= 200 && status < 300)) return;
    const response = parseObject($response.body);
    if (!(response.code === 0 && response.success === true) && !(endpoint === "sign" && response.code === 90600)) return;
  }

  const previous = $persistentStore.read(settings.profileKey);
  let profile = {};
  if (previous) {
    try { profile = parseObject(previous); } catch (_) { profile = {}; }
  }
  const wasReady = isReady(profile);
  const oldToken = profile.headers && profile.headers["x-token"];
  // 账号或活动变化时，禁止把旧 cardId 与新凭证拼接。
  if (profile.account !== accountId(headers) || profile.campaignId !== String(body.campaignId)) profile = {};
  profile.version = 1;
  profile.account = accountId(headers);
  profile.campaignId = String(body.campaignId);
  profile.headers = headers;
  profile[endpoint === "query" ? "queryBody" : "signBody"] = body;
  profile.updatedAt = new Date().toISOString();
  if (!$persistentStore.write(JSON.stringify(profile), settings.profileKey)) throw new Error("Storage failed");
  if (isReady(profile) && (!wasReady || oldToken !== headers["x-token"])) {
    notify("已更新本机签到凭证；每天 9 点执行时会先查询签到状态。");
  }
}

function signIn() {
  const raw = $persistentStore.read(settings.profileKey);
  const profile = raw ? parseObject(raw) : null;
  if (!isReady(profile)) {
    finish("缺少完整凭证。请在周成芝打开签到页并手动签到一次，采集查询和签到模板。");
    return;
  }
  queryState(profile, function (error, signed) {
    if (error) { finish(error); return; }
    if (signed) { finish("今天已签到（已由服务端确认）。"); return; }
    post(profile, "participate", profile.signBody, function (error, payload) {
      if (error) { finish(error + " 未自动重试签到，请在小程序核对状态。"); return; }
      const duplicate = payload.code === 90600;
      if (!duplicate && !(payload.code === 0 && payload.success === true)) {
        finish("签到未完成（业务码 " + businessCode(payload) + "），请打开小程序检查凭证或活动。");
        return;
      }
      queryState(profile, function (error, signed) {
        if (error || !signed) {
          finish("接口已返回，但未确认今日签到记录。请在小程序核对；不会盲目重试。");
          return;
        }
        if (duplicate) { finish("今天已签到（重复请求码 90600，已核验记录）。"); return; }
        const points = typeof payload.issuedPointAmount === "number" && Number.isFinite(payload.issuedPointAmount) ? "，获得 " + payload.issuedPointAmount + " 积分" : "";
        finish("签到成功" + points + "（已核验今日记录）。");
      });
    });
  });
}

function queryState(profile, callback) {
  const now = new Date();
  const body = Object.assign({}, profile.queryBody, {
    startTime: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
    endTime: new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime() - 1000,
    queryOnlySignInRecordInRange: false,
  });
  post(profile, "records-and-incentives", body, function (error, payload) {
    if (error) { callback(error); return; }
    if (payload.code !== 0 || payload.success !== true || typeof payload.alreadySignedInToday !== "boolean") {
      callback("无法确认签到状态（业务码 " + businessCode(payload) + "），请重新打开签到页更新凭证。");
      return;
    }
    callback(null, payload.alreadySignedInToday);
  });
}

function post(profile, endpoint, body, callback) {
  const options = {
    url: settings.baseUrl + endpoint,
    headers: cleanHeaders(profile.headers),
    body: JSON.stringify(body),
    timeout: settings.timeout,
    "auto-redirect": false,
    "auto-cookie": false,
  };
  try {
    $httpClient.post(options, function (error, response, data) {
      if (ended) return;
      if (error || !response) { callback("网络请求失败。"); return; }
      const status = Number(response.status);
      if (status === 401 || status === 403) { callback("凭证失效或请求被拒绝（HTTP " + status + "），请重新打开签到页。"); return; }
      if (!(status >= 200 && status < 300)) { callback("接口请求失败（HTTP " + status + "）。"); return; }
      let payload;
      try { payload = parseObject(data); } catch (_) { callback("接口未返回有效 JSON。"); return; }
      callback(null, payload);
    });
  } catch (_) {
    callback("Loon 无法发起请求。");
  }
}

function businessCode(payload) {
  const code = payload.code;
  return (typeof code === "number" || (typeof code === "string" && /^\d{1,10}$/.test(code))) ? String(code) : "未知";
}

function notify(message) {
  try { $notification.post(title, "", message); } catch (_) { /* 不阻断网络和 $done */ }
}

function finish(message) {
  if (ended) return;
  ended = true;
  try {
    console.log("[" + title + "] " + message);
    notify(message);
  } finally {
    $done();
  }
}
