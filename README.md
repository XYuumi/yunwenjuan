<p align="center">
  <img src="public/assets/logo.png" width="96" height="96" alt="云问卷标识">
</p>

<h1 align="center">云问卷 · Yunwenjuan</h1>

<p align="center"><strong>开源、自托管的问卷设计与数据分析平台</strong></p>
<p align="center">可视化设计 · 多渠道收集 · 答卷复核 · 实时看板 · 团队协作</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-4764cf"></a>
  <a href="CHANGELOG.md"><img alt="Version 1.19.0" src="https://img.shields.io/badge/Version-v1.19.0-269663"></a>
  <img alt="Python 3.10+" src="https://img.shields.io/badge/Python-3.10%2B-3977ab">
  <img alt="SQLite 3" src="https://img.shields.io/badge/SQLite-3-07889b">
  <img alt="7 languages" src="https://img.shields.io/badge/Languages-7-805bc4">
  <a href="https://github.com/XYuumi/yunwenjuan/actions/workflows/source.yml"><img alt="Source checks" src="https://github.com/XYuumi/yunwenjuan/actions/workflows/source.yml/badge.svg?branch=main"></a>
</p>

<p align="center">
  <a href="#本版亮点">本版亮点</a> ·
  <a href="#功能特性">功能特性</a> ·
  <a href="#界面预览">界面预览</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#部署">部署</a> ·
  <a href="#许可">许可</a>
</p>
<p align="center">
  <a href="https://wj.kejiqiu.com/">官网</a> ·
  <a href="docs/guide.md">使用文档</a> ·
  <a href="docs/deployment.md">开发与运维手册</a> ·
  <a href="CHANGELOG.md">更新日志</a>
</p>

---

云问卷把问卷设计、收集和分析放在同一个工作台里。用一条 Python 命令就能启动，数据保存在自己的服务器上。无需安装 npm 包或单独部署数据库。

## 本版亮点

| 发布前 | 收集中 | 回收后 |
| :--- | :--- | :--- |
| **批量编排** · 拖动题组，从题库多选插入，用多个条件决定题目是否显示 | **精细收集** · 随机题序和选项，按选项限制人数，切换问卷语言同步翻译界面 | **分组分析** · 按第三个字段筛选，比较组间差异，组合图表并导出 CSV |

管理员可以为登录页、问卷和提交成功页设置品牌文案。所有账号都可开启二次验证、核对登录设备并单独退出其他会话。

[查看完整更新日志](CHANGELOG.md) · [反馈问题](https://github.com/XYuumi/yunwenjuan/issues)

## 功能特性

| 场景 | 可以做什么 |
| --- | --- |
| 设计问卷 | 40 个模板、17 种题型、跳题与条件显示、封面与字体、题库、自动保存和移动预览 |
| 收集反馈 | 链接与渠道二维码、目标与截止提醒、开放时间、问卷口令、断点续填、重复提交和修改策略 |
| 定期报告 | 自选看板题目、按周或按月生成快照、站内通知、受权限控制的 PDF 导出 |
| 分析数据 | 回收趋势、按题统计、交叉分析、时长与地区分布、时间对比、筛选方案和答卷复核 |
| 团队协作 | 项目模板库、分类与收藏、定向邀请、成员到期提醒、共享草稿、冲突保护、历史版本和项目活动 |
| 分享与下载 | 免登录统计链接，分别控制单份答卷、开放题原文、IP 和 Excel 导出 |
| 管理站点 | 独立管理端、账号管理、品牌及备案设置、版本公告和运行状态 |

简体中文 · 繁體中文 · English · 日本語 · 한국어 · Français · Español

## 界面预览

### 主题设计

![选择松林主题，实时预览标题对齐、选项圆角和题目间距](docs/images/theme.png)

### 数据大屏

![云问卷数据大屏，左侧为最近 14 个收集日的回收趋势，右侧为当前题目的回答分布](docs/images/wall.png)

<p align="center"><sub>按设定间隔刷新汇总结果，可自动轮播题目。图中数据为演示样本。</sub></p>

<details>
<summary><strong>查看手机端逻辑视图和大屏设置</strong></summary>

<p align="center">
  <img alt="试走问卷跳题路径" src="docs/images/flow.png" width="42%">
  <img alt="设置大屏布局、配色和轮播间隔" src="docs/images/wall-mobile.png" width="42%">
</p>

</details>

### 团队项目

![云问卷团队项目界面，展示问卷、成员、共享筛选和修订历史](docs/images/team.png)

<p align="center"><sub>团队项目 · 使用虚构的项目、问卷和成员演示</sub></p>

## 快速开始

安装 **Python 3.10+** 和 Git，在终端执行以下命令。若系统使用 `python3`，请相应替换最后一行的 `python`。

```sh
git clone https://github.com/XYuumi/yunwenjuan.git
cd yunwenjuan
python -B server.py
```

1. 打开 [本地首页](http://127.0.0.1:8765/)，注册普通账号。Windows 用户也可以双击 `启动网站.cmd` 启动服务。
2. 在模板中心选一份问卷，修改题目并预览，完成发布前检查后发布。
3. 用另一个浏览器打开填写链接并提交，再回到工作台查看统计。局域网或公网访问请先完成[部署](#部署)。

> [!TIP]
> 全新安装可从空库启动，无需示例 Excel。管理员从 [独立入口](http://127.0.0.1:8765/admin) 登录。初始登录文件在首次启动时写入数据目录，默认位于 `private/`。请妥善保管并及时更改密码。

## 部署

服务默认监听 `127.0.0.1:8765`。可通过 `DQ_PORT` 修改端口，通过 `DQ_DATA` 指定独立数据目录。公网部署建议使用 HTTPS 反向代理，并为运行用户设置独立的数据目录权限。

> [!IMPORTANT]
> 请勿将仓库根目录设为静态站点，也不要提交数据库、密钥、答卷、附件或备份。旧版升级请先阅读[部署与回退说明](docs/deployment.md)。

<details>
<summary><strong>查看项目结构</strong></summary>

```text
yunwenjuan/
├── server.py                 HTTP 入口与路由
├── backend/
│   ├── platform/             账号、运营、站点设置与操作审计
│   ├── surveys/              问卷设计、发布与填写
│   ├── reporting/            统计、复核与工作簿
│   ├── collaboration/        项目、授权与版本恢复
│   └── audio/                语音验证码资源
├── public/
│   ├── core/                 页面导航、主题、基础组件
│   ├── features/             按业务组织的脚本和样式
│   ├── i18n/                 界面语言包
│   ├── assets/               图标与品牌资源
│   └── vendor/               第三方浏览器组件
├── tests/                    后端和浏览器回归
├── docs/                     使用指南、运维文档及预览
└── licenses/                 第三方许可声明
```

</details>

## 开发与测试

在仓库根目录执行以下检查。它们使用临时目录和测试账号，无需生产数据。

```sh
python -B tests/check_source.py
python -B tests/standalone.py
python -B tests/teams.py
python -B tests/revisions.py
```

源码检查需要 Node.js。浏览器回归还需要 Playwright 与 Chromium，安装步骤和运行命令见 [CI 工作流](.github/workflows/source.yml)。提交问题时，请给出操作步骤、浏览器和版本号，截图中请遮盖个人信息。

## 许可

自 **v1.16.0** 起，云问卷采用 [MIT 许可证](LICENSE)。允许商用、修改、闭源集成和再分发。分发软件副本或其实质性部分时，请保留版权与许可声明。历史版本请参阅对应标签中的许可证。

[Lucide](licenses/Lucide-LICENSE.txt)、[二维码组件](licenses/QR-LICENSE.txt) 和 [Flatpickr](public/vendor/flatpickr.js) 分别保留原有许可。
