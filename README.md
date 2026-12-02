# Loon-Plugin

Loon 签到插件与脚本合集。每个签到项目独立维护，图标统一放在根目录 `icon/`。

## 签到项目

| 项目 | 安装 | 使用说明 |
|---|---|---|
| 周成芝签到 | [导入 Loon](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Frational-stars%2FLoon-Plugin%2Fmain%2Fzhouchengzhi%2Fzhouchengzhi.plugin%3Fv%3D3) | [初始化、运行方式与验证范围](./zhouchengzhi/README.md) |

## 目录结构

```text
Loon-Plugin/
├── README.md
├── icon/                    # 所有项目共享的图标目录
│   └── README.md
└── zhouchengzhi/             # 周成芝签到
    ├── README.md
    ├── zhouchengzhi.js
    └── zhouchengzhi.plugin
```

## 新增项目约定

- 每个签到项目使用独立目录，项目专属脚本、插件和说明放在该目录下。
- 图标统一放在根目录 `icon/`，使用项目标识命名，避免重名；当前尚未添加图标素材。
- 插件中的脚本地址必须指向对应项目目录，图标地址必须指向真实存在的文件。
- 新增项目时更新上方项目索引，并写明初始化方式、验证结果与尚未验证的范围。
- token、个人请求模板、抓包、持久化数据、证书私钥和本地诊断备份不得提交到仓库。

## 旧地址迁移

周成芝脚本和插件已从根目录迁移至 `zhouchengzhi/`。已安装根目录旧订阅地址的用户，请使用上方新地址替换旧插件订阅，避免重复启用旧、新两个任务。

具体配置与运行限制请查看各项目说明。仅在自己的账号上使用，并遵守相关服务的使用规则。
