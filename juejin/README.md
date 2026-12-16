# 掘金签到与免费抽奖 · Loon 插件（手机测试版）

<img src="../icon/juejin.png" width="96" height="96" alt="掘金 Logo" />

每天按设备本地时间 **09:05** 运行，默认仅查询。无需 MITM。已验证部分只读接口，尚未验证 Loon 定时签到和免费抽奖。

## iPhone 免填会话（网页辅助）

[Safari 测试说明](../tools/juejin/safari/README.md) · 另需安装网页助手。会话留空时，Loon 只发送提醒；点击通知后由 Safari 使用官网登录状态核验本人账号。默认仅查询签到状态。首次绑定和切换账号需在官网本人主页确认。不是 App 自动续期，不能锁屏执行。

## 安装和账号核验

**可选：Mac 本机预览。** 在仓库根目录运行 `node tools/juejin/preview.cjs`，用同一台 Mac 打开 [本地预览](http://127.0.0.1:49864/) 导入。保持预览服务运行，测试结束停用预览插件并用 Ctrl+C 关闭服务。手机的 127.0.0.1 不指向 Mac。

[一键导入 Loon](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Frational-stars%2FLoon-Plugin%2Fmain%2Fjuejin%2Fjuejin.plugin%3Fv%3D3) · 需要支持新版 Script 的 Loon 3.5.1 (983) 或兼容版本。手机请直接使用此链接，首次运行保持「仅查询」开启。

- 原生 Loon 仍使用本人在本机提供的 sessionid。请勿分享或同步含参数的配置。留空时不发匿名请求，改为官网提醒。
- 先保留「仅查询」运行一次。使用不带目标用户 ID 的个人主页接口核验当前账号，将账号 ID 存在本机。不保存主页正文；绑定 ID 不等于登录凭证。自动执行时账号变化、会话无效或未绑定会停止。切换账号后需重新运行仅查询。
- 不想输入 sessionid，可使用[独立 Chrome 助手](../tools/juejin/browser/README.md)，它使用浏览器自己的登录状态，不会登录手机 Loon。

## 自动执行（已填本机会话）

- **签到**：关闭「仅查询」后，未签到才提交一次，并再次查询确认。提交前记录北京时间日期，同一天超时也不自动重试。
- **尝试抽一次**：默认关闭，建议保持关闭。两次查询均确认有相同的免费次数才会尝试，并记录当天操作。通用抽奖接口可能扣矿石，不要与其他设备同时操作。费用和次数只能事后核对，不能保证免费。
- **停用**：清空登录参数，移除插件和本地脚本。

## 验证范围

手机 App 抓包已确认签到和抽奖响应格式。2026-12-16 在 Mac 上通过 Node 模拟 Loon 请求，个人主页、签到状态、余额和签到天数查询成功，抽奖配置返回 HTTP 200 空正文。未通过插件提交签到或抽奖。

[可选 Chrome 官网助手](../tools/juejin/browser/README.md) 独立运行，不要与自动抽奖同时使用。

在仓库根目录运行离线测试：

```sh
node tests/juejin/plugin.test.cjs
node tests/juejin/browser.test.cjs
node tests/juejin/schedule.test.cjs
node tests/juejin/safari.test.cjs
```
