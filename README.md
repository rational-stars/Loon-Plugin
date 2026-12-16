# Loon-Plugin

Loon 签到插件与脚本合集。每个签到项目独立维护，图标统一放在根目录 `icon/`。

## 签到项目

| 图标 | 项目 | 安装 | 使用说明 |
|---|---|---|---|
| <img src="./icon/zhouchengzhi.png" width="40" height="40" alt="周成芝" /> | 周成芝签到 | [导入 Loon](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Frational-stars%2FLoon-Plugin%2Fmain%2Fzhouchengzhi%2Fzhouchengzhi.plugin%3Fv%3D5) | [初始化、运行方式与验证范围](./zhouchengzhi/README.md) |
| <img src="./icon/juejin.png" width="40" height="40" alt="掘金" /> | 掘金签到与免费抽奖（测试版） | [一键导入](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Frational-stars%2FLoon-Plugin%2Fmain%2Fjuejin%2Fjuejin.plugin%3Fv%3D2) | [初始化、官网辅助及验证限制](./juejin/README.md) |

## 目录结构

```text
Loon-Plugin/
├── README.md
├── icon/                    # 所有项目共享的图标目录
│   ├── README.md
│   ├── juejin.png
│   └── zhouchengzhi.png
├── juejin/                   # 掘金签到与免费抽奖（测试版）
│   ├── README.md
│   ├── juejin.js
│   └── juejin.plugin
├── tests/juejin/             # 离线测试
├── tools/juejin/browser/     # 可选 Chrome 助手
└── zhouchengzhi/             # 周成芝签到
    ├── README.md
    ├── zhouchengzhi.js
    └── zhouchengzhi.plugin
```

## 新增项目约定

- 每个签到项目使用独立目录，项目专属脚本、插件和说明放在该目录下。
- 图标统一放在根目录 `icon/`，使用项目标识命名，避免重名。
- 插件中的脚本地址必须指向对应项目目录，图标地址必须指向真实存在的文件。
- 新增项目时更新上方项目索引，并写明初始化方式、验证结果与尚未验证的范围。
- token、个人请求模板、抓包、持久化数据、证书私钥和本地诊断备份不得提交到仓库。

## 免责声明

- 本项目为个人维护的非官方自动化工具，与掘金、周成芝、美团、Loon 及其他相关服务运营方无隶属关系，不代表其官方立场或认可。
- 请仅在本人或已获授权的账号上使用，并遵守相关平台协议、活动规则及适用法规；不要滥用脚本或规避活动限制。
- 接口、活动规则、网络或系统变化可能导致功能失效；本项目不保证签到成功、定时任务准点执行或奖励发放。使用前请审阅代码、自行评估风险，并妥善保护账号凭证。
- 项目中出现的品牌名称、商标和 Logo 相关权利归各权利人所有，仅用于识别对应服务，不表示官方关联或授权。如对素材权属有异议，可通过仓库 Issues 联系处理。

具体初始化方式、验证结果及尚未验证的范围，请查看各项目说明。
