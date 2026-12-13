# 部署与开发

## 运行环境

使用 Python 3.10 或更高版本，保留标准库 SQLite、SSL 和压缩支持。生产应用不依赖 npm、外部翻译服务或第三方 Python 包。运行时从本地读取脚本、样式、图标和语言包。

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DQ_PORT` | `8765` | 监听回环地址的端口 |
| `DQ_DATA` | 项目下的 `private/` | 可设置为独立、可持久化的绝对路径 |
| `SURVEY_TRUSTED_PROXY` | 未设置 | 仅当直连地址与此 IP 相同，才读取代理设置的 `X-Real-IP` |
| `SURVEY_SECURE_COOKIE` | 未设置 | HTTPS 生产环境设为 `1`，为登录 Cookie 开启 Secure |

在仓库根目录执行 `python -B server.py`。首次启动会创建数据目录、SQLite 数据库与管理员初始登录文件。首次登录后修改密码并妥善处理初始文件。普通用户从首页登录，平台管理员使用单独的 `/admin` 入口。

全新安装没有默认答卷。需要使用旧版配套工作簿的既有站点，应保留原数据目录、工作簿及其编号关联。文件名后缀分别为 ` 216份.xlsx` 和 ` 54份.xlsx`，前面有半角空格。它们是特定历史结构的兼容输入，不是通用 Excel 导入入口。缺表时请恢复匹配的文件，避免重建生产库。

## 反向代理与宝塔

1. 建立单独的运行用户及 Python 项目，入口为根目录 `server.py`，工作目录为仓库根目录。让运行用户独占数据目录的读写权限。
2. 将整个站点的请求代理到回环端口，包含静态资源。启用 HTTPS。不要将仓库根目录、数据目录、备份、Git 文件或源码直接作为静态站点提供。
3. 由可信代理设置客户端地址，覆盖外部传入的转发头。按部署环境调整上传大小、日志脱敏和超时。账号找回、邮件服务和微信签名相关配置见 `backend/platform/identity.py` 与 `backend/surveys/distribute.py`，按需在服务端配置。
4. 在后台设置站名、域名、图标和真实备案资料。上线后用独立测试问卷检查登录、分享、权限撤销、到期提示和下载。

## 升级及回退

先使用 SQLite 在线备份或在停服时备份数据库，连同工作簿、附件和服务配置保存于受限位置。在隔离副本验证升级，再切换应用文件。1.13 将根目录模块迁入 `backend/`，将前端移入 `public/` 子目录。请整体替换应用文件，避免把新旧版本混用。保留原数据目录和启动方式。

核对数据库完整性、答卷数、编号关联及授权后再开放使用。若需回退，优先恢复兼容的应用代码，保留新增答卷，对有冲突的数据另行核对。

## 在本地开发

| 目录 | 维护范围 |
| --- | --- |
| `backend/platform/` | 账号、运营、站点设置、公告、静态资源清单 |
| `backend/surveys/` | 问卷结构、编辑器、题库、发布、填写及多语言问卷 |
| `backend/reporting/` | 报表、复核、历史数据兼容、Excel |
| `backend/collaboration/` | 团队授权、活动、共享筛选及修订 |
| `public/core/` | 页面路由、主题和基础组件 |
| `public/features/` | 官网、工作台、问卷、报表与协作 |
| `public/i18n/` | 界面翻译和区域设置 |
| `public/assets/`、`public/vendor/` | 图标和第三方前端依赖 |

新增静态模块时，在 `backend/platform/assets.py` 登记目录和资源名，避免同名文件，并在 `public/index.html` 加入对应引用。浏览器继续使用原有的短路径。用户原文和答卷内容请使用 `data-raw` 标记，避免被界面翻译覆盖。

### 不依赖历史工作簿的检查

```sh
python -B tests/check_source.py
python -B tests/standalone.py
python -B tests/teams.py
python -B tests/revisions.py
npm install --no-save --package-lock=false playwright@1.49.1
npx playwright install chromium
node tests/teams.cjs
node tests/revisions.cjs
```

源码检查需要 Git 与 Node.js。可通过 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指定兼容的浏览器。历史兼容套件如 `tests/transfer.py`、`tests/locale_audit.cjs` 需配置隔离的配套工作簿目录。不要在生产数据目录运行测试，也不要将工作簿、凭据或含有真实答卷的测试输出提交到 Git。

## 1.14 定期报告

标准入口 `python -B server.py` 在初始化后启动后台线程，每 5 分钟检查一次北京时间的上一完整周期。无需外部任务队列或邮件服务。重启时仅补最近一期。默认关闭，开启后在 `brief_settings` 保存配置，在 `brief_editions` 存储聚合快照。问卷、类型和周期起日构成唯一键。更新代码前用 SQLite 备份接口复制数据库。回滚应用代码时保留当前数据库。

运行 `python -B tests/teams.py` 检查权限和定期报告，运行 `node tests/teams.cjs` 检查看板、手机布局和 PDF 下载。两项测试均使用临时数据库。

## 1.19 升级与验收

升级前备份代码、数据库、工作簿和附件，确认系统时钟准确。首次启动自动创建配额计数、登录环境和二次验证绑定记录。请限制数据库和备份读取权限，验证器密钥存储在数据库内。新环境识别只保存浏览器类别、平台及网段组合的带密钥摘要，按账号登录时清理超过 90 天的记录。

在隔离目录运行 `python -B tests/security119.py`、`python -B tests/logic119.py`、`node tests/logic119.cjs`、`node tests/editor119.cjs` 与 `node tests/teams.cjs`。历史工作簿场景再用副本执行 `node tests/analysis_119.cjs`。回退前确认上线后是否已有问卷采用组合条件、随机或选项配额，旧版无法执行这些新规则。

## 1.18 升级与验收

升级前备份数据库、工作簿、上传目录和当前代码。首次启动自动建立分类、订阅、讨论和任务所需的数据表与索引，无需新增服务。报告沿用原有调度，仅发送站内通知。

在隔离目录运行 `python -B tests/organize.py`、`python -B tests/design118.py`、`python -B tests/teams.py` 和 `node tests/teams.cjs`。升级后核对问卷与答卷数量、订阅权限，以及运营数据中按月汇总的回收量。

## 1.17 升级与验收

本版无需迁移业务数据。定期报告复用已生成的快照，收集期对比按提交日期只读汇总。大屏展示偏好保存在浏览器本地，仅包含布局、配色和计时选项。团队活动按事件编号向前分页，每页重新校验成员资格。

运行 `python -B tests/teams.py` 检查汇总边界和活动权限，运行 `node tests/teams.cjs` 验证对比切换、逻辑试走、大屏设置和团队动态定位。升级前保留数据库及代码备份，检查发布后的页面资源均使用同一版本号。

## 1.16 升级与验收

启动时自动创建日志事件索引。仅与当前版本号匹配的静态脚本、样式、图标启用长期缓存，变更这些文件时应同步更新版本号。HTML 和接口响应保持 `no-store`。反向代理应保留 `Vary: Accept-Encoding`，不要重复压缩。

运行 `python -B tests/standalone.py` 验证缓存和压缩，运行 `node tests/teams.cjs` 检查大屏、发布检查、答卷提示、渠道与语言，以及模拟微信 SDK 的分享路径。微信真机验收还需在授权域名下确认公众号签名和好友、朋友圈卡片。

## 1.15 升级与验收

启动时自动建立团队模板、收藏、提醒配置表和答卷时间索引。提醒复用 1.14 的定时线程，目标达成也会在新答卷提交时检查。默认不发提醒，不需要配置邮件服务。

使用 `python -B tests/teams.py` 和 `node tests/teams.cjs` 测试合成账号的模板权限、封面、分支作答、消息及样本分析。具备两份历史工作簿的维护者可另设隔离的 `DQ_DATA` 目录后执行 `node tests/responsive_115.cjs`，检查 26 个页面或视图、7 种语言、4 种宽度下的横向溢出。该测试依赖本地工作簿，不在公开 CI 上运行。测试数据库由 `tests/view.py` 临时创建。
