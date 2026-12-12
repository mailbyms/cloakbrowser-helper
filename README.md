# CloakBrowser Helper

通过 CloakBrowser 隐身 Chromium 获取网页内容的工具，支持命令行、API 服务和本地调试三种方式。

## 快速开始（Docker 一键部署）

```bash
docker-compose up -d
```

启动后访问 `http://localhost:3000/fetch?url=https://example.com`

## 单独使用

### 安装依赖

```bash
npm install
```

首次运行会自动下载 CloakBrowser 隐身 Chromium 二进制（~140MB）。

### 加速下载二进制（国内网络）

cloakbrowser 内置下载器用 Node 原生 `fetch`（单线程、不走系统代理），官方源 `cloakbrowser.dev` 最终重定向到 GitHub Releases，国内直连可能很慢。可用 GitHub 加速镜像整体替换下载源（含校验文件）：

```bash
# 默认走 ghfast.top 镜像（实测约比直连快 4~5 倍）
bash install_browser.sh

# 或换其他镜像
bash install_browser.sh https://gh-proxy.com
```

也可直接设环境变量后用任意方式触发安装：

```bash
export CLOAKBROWSER_DOWNLOAD_URL="https://ghfast.top/https://github.com/CloakHQ/cloakbrowser/releases/download"
npx cloakbrowser install
```

> 速度参考（实测 140MB 包）：GitHub 直连约 44 KB/s；ghfast.top 单线程约 200 KB/s；
> 用 curl 多线程分段下载（`-r` Range 请求）可达 4 线程并发。二进制只需下载一次，
> 缓存在 `~/.cloakbrowser/`。若镜像无法访问，去掉环境变量即可回退官方源。

### 命令行方式

```bash
bash fetch_url.sh "https://example.com"
```

### API 服务方式

```bash
npm start
```

服务启动后监听 `http://localhost:3000`，调用接口：

```bash
curl "http://localhost:3000/fetch?url=https://example.com"
```

### 本地调试（弹出浏览器窗口）

```bash
npm run debug -- "https://example.com"
```

### 抓取策略（三种方式共用）

命令行、API、调试三种方式共用 `fetch_core.js` 的健壮等待逻辑：

1. 用 `domcontentloaded` 导航（不用 `networkidle`——反爬站点的持续请求会导致其永远超时）
2. 轮询页面标题，同时识别中英文质询页（`Just a moment...` / `请稍候…` / Cloudflare Turnstile 等）
3. 验证通过后缓冲 5 秒，等前端 JS 异步渲染出结果再取 HTML
4. 验证卡住时自动重新导航重试（默认最多 3 次），应对站点侧随机对抗

参数可在调用 `fetchOnce(url, opts)` 时覆盖：`navTimeout`(60000)、`maxChecks`(24)、
`checkInterval`(1500)、`settleMs`(5000)、`maxAttempts`(3)、`headless`、`humanize`。

> 实测：抓取 `https://uindex.org/search.php?search=wildwood`（带 Cloudflare 验证），
> 三种方式均成功拿到 32 条结果，耗时约 15~80 秒（视验证是否一次通过）。

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3000` | API 服务监听端口 |
| `CLOAKBROWSER_DOWNLOAD_URL` | — | 二进制下载镜像前缀（如 `https://ghfast.top/https://github.com/CloakHQ/cloakbrowser/releases/download`），仅影响 `install`；Docker 构建可通过同名 build-arg 传入，CI 可设仓库变量 `vars.CLOAKBROWSER_DOWNLOAD_URL` |

## 依赖

- Node.js >= 20.19（推荐 22.12+）
- [cloakbrowser](https://www.npmjs.com/package/cloakbrowser) 0.6.5（免密钥，使用免费 Chromium 二进制）

## 外网访问（FRP 内网穿透）

项目集成了 frpc 客户端，可将本地服务通过 frps 服务器暴露到公网。

```bash
# 启动全部服务（含 frpc）
docker-compose up -d

# 查看 frpc 连接状态
docker logs -f frpc
```

### 配置

编辑 `frpc.toml`，修改服务器地址和认证 token：

```toml
serverAddr = "frp.你的域名.com"
serverPort = 8443
auth.token = "你的token"
```

### 服务端部署

服务端（frps）配置文件在 `frps/` 目录下，详见 [DEPLOY.md](./DEPLOY.md)。

### 架构

```
frpc 控制通道:  frpc → frp.域名.com:8443(WSS) → Nginx → frps:7000
外部访问:      外部 → 服务器IP:3005 → frps → frpc → helper-api:3000
管理面板:      浏览器 → 服务器IP:7500（直连）
```
