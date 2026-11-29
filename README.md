# SportsFlow

> 极速、克制、信息高密度的跨赛事实时比分与深度数据流应用 —— 一站式覆盖 **NBA**、**欧洲足球（欧冠 & 五大联赛）** 与 **英雄联盟电竞（LPL / LCK / 国际赛事）**。

![Version](https://img.shields.io/badge/version-2.0.0-18181b?style=flat-square)
![Runtime](https://img.shields.io/badge/runtime-Bun-f472b6?style=flat-square)
![Frontend](https://img.shields.io/badge/React-19-0ea5e9?style=flat-square)
![Backend](https://img.shields.io/badge/Hono-SQLite_SSE-f59e0b?style=flat-square)

---

## 界面预览

![SportsFlow NBA 看板与当日高光球星](./docs/screenshots/nba-scoreboard.png)

| NBA 球星六维雷达 PK & 比赛详情 | 足球 90 分钟攻防动量轴 & 实况回放 |
| :---: | :---: |
| ![NBA 球星六维雷达 PK](./docs/screenshots/nba-star-radar.png) | ![足球 90 分钟攻防动量轴](./docs/screenshots/soccer-momentum.png) |
| **LoL 电竞经济差曲线 & 战略资源对比** | **深色模式 & `Cmd+K` 跨赛事全局检索** |
| ![LoL 电竞经济差曲线](./docs/screenshots/lol-gold-curve.png) | ![深色模式与全局检索](./docs/screenshots/dark-command-search.png) |

---

## 项目简介

**SportsFlow** 是一个基于 **Bun + Hono + SQLite + SSE + React 19 + Tailwind CSS v4** 构建的全栈实时体育与电竞看板。项目面向希望以高效率追踪多项目赛况、补看比赛回放和查阅深度可视化数据的观赛用户：

- **全链路低延迟推流**：后端内置 `StreamHub` 实现 SSE（Server-Sent Events）主题多路复用，多个客户端共享同一上游轮询通道，配合内容哈希去重与动态刷新频率。
- **分级持久化缓存**：L1 内存 LRU + L2 `bun:sqlite`（WAL 模式）快照存储，支持并发请求合并（single-flight）、陈旧数据降级兜底，以及完赛历史快照永久不可变缓存（`immutable`）。
- **零私人密钥开箱即用**：聚合公开的 ESPN 与 LoL Esports 数据接口并内置中文化词典（队名、球星、伤病部位、足球俱乐部与联赛、电竞别名），拉取代码即可本地运行。

---

## 核心功能

### 跨赛事全局体验

- **我的关注（跨赛事统一信息流）**：在一个视图中聚合追踪你关注的 NBA 球队、足球俱乐部与 LoL 战队；支持游客模式本地保存，注册登录后自动将本地关注合并至服务端 SQLite 实现多端同步。
- **`Cmd+K` / `Ctrl+K` 全局极速检索**：秒级搜索 NBA / 足球 / LoL 球队与选手，支持中英文及常见球迷昵称/别名模糊匹配。
- **跨赛事关键时刻提醒（Clutch Alert）**：全局 `/api/pulse/stream` SSE 通道实时监听焦灼战局，出现末节/决胜阶段关键比分时自动在顶部弹出提醒横幅，一键直达比赛详情。
- **全局防剧透模式 & 无剧透精彩度评级**：一键隐藏比分、分节小分与胜负状态，支持单卡偷看与从 `0 : 0` 启动互动回放；后端零额外请求计算比赛精彩度徽章（`神仙打架`、`末节决战`、`飙分大战`、`激烈交锋`）。
- **实时翻牌比分与深链分享**：`RollingNumber` 翻牌动效与分级得分特效、浅色/深色主题切换、URL 参数同步当前项目/日期/比赛抽屉，支持移动端响应式浏览。

### NBA

- **赛程时间流与无跳动历史回溯**：默认「即将进行」多日赛程流（置顶直播场次、遇休赛日自动顺延），顶部上推/下拉逐日加载历史完赛记录，同时保留 7 日快捷条与日历选择器。
- **实时中文文字直播 & 完赛互动回放**：支持 `1x / 2x / 4x` 倍速回放、节奏筛选（进球实况 / 高光集锦 / 全量回合）、末节决战直达与高光进度锚点；内置 6 类得分特效舞台与半场抛物线轨迹，并与顶部大比分、投篮图、分差流向图实时联动。
- **赛前前瞻与伤病报告**：未开赛直达赛前前瞻面板，提供胜率预测、全中文实时伤病与出战状态、核心球星赛季场均对位、近 5 场走势与本季交手记录。
- **深度数据可视化**：半场投篮落点与三区热力图、球星六维雷达 PK、分差流向与攻击波、球员近 10 场趋势抽屉、东西部排名 / 攻防效率四象限 / 季后赛与附加赛对阵树、联盟数据王榜单、每日「今日之星」及球队专属主页。

### 足球（欧冠 & 欧洲五大联赛）

- **赛事覆盖**：欧冠（UEFA Champions League）、英超、西甲、意甲、德甲、法甲。
- **沉浸式比赛详情**：实时比分、进球/红黄牌/换人关键事件时间线、比赛攻势动能图（Momentum）、双方首发阵型图与球员评分、技术统计对比条与中文实况解说。
- **积分榜、俱乐部与球员档案**：各联赛积分榜（含欧冠区/欧战区/降级区标识）、俱乐部主页（近期战绩/赛程/阵容）与球员档案抽屉（各赛事拆分数据与近期出场记录）。

### 英雄联盟电竞（LoL Esports）

- **赛事覆盖**：LPL、LCK、全球总决赛（Worlds）、MSI 季中赛、全球先锋赛（First Stand）、德玛西亚杯、KeSPA 杯。
- **深度对局数据**：BO3 / BO5 小局切换、全局 BP（Fearless Draft）记录、峡谷实时总览（经济差曲线、小龙/大龙/防御塔资源）、15 分钟对位数据（@15m）、装备/符文/技能加点与比赛 VOD 链接。
- **选手与战队分析**：选手六维能力雷达图、赛前前瞻与历史交手、各赛区积分榜与淘汰赛对阵图、战队主页与选手近况趋势。

---

## 技术栈与架构

| 层级 | 技术选型 | 说明 |
| :--- | :--- | :--- |
| **前端框架** | React 19 + TypeScript 5.7 | 组件化抽屉与响应式布局 |
| **构建与样式** | Vite 6 + Tailwind CSS v4 + Motion + Lucide | 快速 HMR 与轻量动效 |
| **服务端运行时** | Bun + Hono | 单进程同时承载 REST API、SSE 推流与生产静态资源 |
| **持久化存储** | `bun:sqlite`（WAL 模式） | 存储用户账号、会话、关注列表与 L2 缓存快照 |
| **实时通信** | Server-Sent Events（SSE） | `StreamHub` 主题复用 + 心跳保活 + 按需启停轮询 |

### 目录结构

```text
.
├── index.html                 # HTML 入口
├── package.json               # 依赖与脚本定义
├── vite.config.ts             # Vite 配置与 /api 开发代理
├── scripts/
│   └── dev.ts                 # 开发环境并发启动后端 + Vite
├── server/
│   ├── index.ts               # Hono API / SSE 网关与生产静态资源服务
│   ├── db.ts                  # SQLite 初始化、表结构迁移与定期清理
│   ├── cache.ts               # L1 内存 LRU + L2 SQLite 分级缓存
│   ├── stream-hub.ts          # SSE 主题多路复用与内容哈希去重
│   ├── auth.ts                # 注册/登录/Session Cookie 与关注列表同步
│   ├── search-directory.ts    # 全局搜索索引（含别名）与跨赛事脉搏聚合
│   ├── nba-dict.ts            # NBA 球队/球员/伤病中文词典
│   ├── soccer-dict.ts         # 足球联赛/俱乐部/球员中文词典
│   └── adapters/
│       ├── espn-nba.ts        # NBA 数据适配器
│       ├── espn-soccer.ts     # 足球数据适配器
│       └── riot-lol.ts        # LoL Esports 数据适配器
├── src/
│   ├── App.tsx                # 主应用状态、导航、防剧透与深链协调
│   ├── components/            # 各赛事卡片、详情抽屉、图表与交互组件
│   ├── hooks/                 # SSE 订阅与前端数据管理 Hooks
│   └── types/                 # 前后端共享 TypeScript 类型定义
└── docs/
    ├── nba-roadmap.md         # NBA 模块演进记录
    └── screenshots/           # README 界面预览截图
```

---

## 开发方式

### 环境要求

- [Bun](https://bun.sh/) `>= 1.2`（项目使用内置 `bun:sqlite` 和 `Bun.password` / `Bun.hash`，需使用 Bun 运行后端）

### 快速启动

```bash
# 1. 克隆仓库
git clone git@github.com:sddpljx/SportsFlow.git
cd SportsFlow

# 2. 安装依赖
bun install

# 3. 同时启动后端 API (3001) 与前端 Vite (5173)
bun run dev
```

启动后访问 `http://127.0.0.1:5173`，所有 `/api/*` 请求会由 Vite 自动代理至 `http://127.0.0.1:3001`。

### 常用开发命令

| 命令 | 用途 |
| :--- | :--- |
| `bun run dev` | 并发启动后端热重载与前端 Vite 开发服务器 |
| `bun run dev:server` | 仅启动 Hono 后端（`bun --watch server/index.ts`） |
| `bun run dev:client` | 仅启动 Vite 前端（端口 `5173`） |
| `bun x tsc --noEmit` | 全量 TypeScript 类型检查 |
| `bun run build` | 构建前端生产静态产物至 `dist/` |
| `bun run start` | 以生产模式运行单进程服务（托管 API + `dist/`） |

### 开发注意事项

1. **本地数据库**：开发模式下默认自动在 `./data/newsflow.db` 初始化 SQLite 数据库（已在 `.gitignore` 中排除），无需额外安装外部数据库。
2. **缓存键版本规范**：已完赛比赛与历史快照在 SQLite `cache_snapshots` 中可能被标记为 `immutable = 1`。修改 `server/adapters/*` 中任意缓存数据的 TypeScript 返回结构时，请务必同步递增对应的缓存键版本号（例如 `nba:detail:v5:...` -> `nba:detail:v6:...`），避免读到旧结构的永久缓存。
3. **模拟实时流调试**：部分赛程与详情接口支持 `?simulate=1` 参数，可在无真实直播比赛时快速验证 SSE 推送与比分翻牌动效。

---

## 部署方式

生产环境下，Hono 后端会自动托管 `bun run build` 生成的 `./dist` 静态文件，只需运行**单个 Bun 进程**即可提供完整的前后端服务。

### 环境变量

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | 生产部署请设为 `production`（开启静态资源托管与 `Secure` Cookie） |
| `PORT` | `3001` | HTTP 服务监听端口 |
| `DATA_DIR` | `./data` | SQLite 数据目录，**建议指向代码目录外的独立持久化路径**，防止发版覆盖数据 |

### 方式一：直接构建并启动

```bash
# 安装依赖并检查类型
bun install --frozen-lockfile
bun x tsc --noEmit

# 构建前端静态产物
bun run build

# 启动生产服务（建议指定独立的 DATA_DIR）
NODE_ENV=production PORT=3001 DATA_DIR=/var/lib/sportsflow bun server/index.ts
```

验证服务状态：

```bash
curl -fsS http://127.0.0.1:3001/api/health
```

### 方式二：Linux `systemd` 守护进程部署

1. 准备应用目录与独立数据目录（示例路径，可按需调整）：

```bash
sudo mkdir -p /opt/sportsflow /var/lib/sportsflow
sudo chown -R www-data:www-data /var/lib/sportsflow
```

2. 将项目代码放置到 `/opt/sportsflow`，安装依赖并构建：

```bash
cd /opt/sportsflow
bun install --frozen-lockfile
bun run build
```

3. 创建 `/etc/systemd/system/sportsflow.service`：

```ini
[Unit]
Description=SportsFlow Real-Time Sports Gateway
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/sportsflow
Environment=NODE_ENV=production
Environment=PORT=3001
Environment=DATA_DIR=/var/lib/sportsflow
ExecStart=/usr/local/bin/bun /opt/sportsflow/server/index.ts
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

4. 启动并设置开机自启：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sportsflow.service
sudo systemctl status sportsflow.service
```

### 反向代理与 SSE 配置建议

> **重要提示**：当 `NODE_ENV=production` 时，用户登录 Session Cookie（`nf_session`）会启用 `Secure` 标记，因此生产环境请通过 **HTTPS** 访问，以确保账号登录和跨设备关注同步正常工作。同时，由于项目依赖 SSE 长连接推送实时赛况，反向代理需关闭响应缓冲并适当放宽超时时间。

#### Nginx 示例

```nginx
server {
    listen 443 ssl http2;
    server_name sports.example.com;

    # ssl_certificate / ssl_certificate_key ...

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE 长连接关键配置
        proxy_set_header Connection "";
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
        chunked_transfer_encoding on;
    }
}
```

#### Caddy 示例

```caddyfile
sports.example.com {
    reverse_proxy 127.0.0.1:3001 {
        flush_interval -1
    }
}
```

---

## 免责声明

本项目仅用于个人学习、技术交流与实时数据可视化展示。所有赛事数据、队标及球员头像均来源于公开的第三方体育/电竞接口（ESPN、LoL Esports），相关商标与版权归各自官方所有。
