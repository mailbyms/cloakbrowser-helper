# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

通过 CloakBrowser 隐身 Chromium 获取网页 HTML 内容的工具，支持命令行、API 服务和本地调试三种方式。

## 技术栈

- **运行时**: Node.js + Bash
- **依赖**: `cloakbrowser` 0.6.5（免密钥，内置 Playwright + 免费 Chromium 二进制）
- **特性**: C++ 源码级指纹伪装，自动通过 Cloudflare 等反机器人检测

## 代码结构

- `fetch_core.js`：共享抓取核心（`fetchOnce` / `fetchPage` / `navigateWithRetry` / `waitForReady`），三种入口共用，改抓取逻辑优先改这里。
  - 用 `domcontentloaded` 导航（非 `networkidle`）；标题轮询识别中英文质询页；验证后缓冲 5 秒等异步渲染；卡住自动重试（最多 3 次）。
- `fetch_url.sh` → `fetchPage`；`server.js` → `fetchPage`；`debug_fetch.js` → `navigateWithRetry`（保持浏览器打开）。
- `install_browser.sh`：走 GitHub 加速镜像下载二进制（国内网络）。

## 使用

```bash
# 命令行方式
bash fetch_url.sh "https://example.com"

# API 服务方式（headless）
npm start
# 然后调用: GET http://localhost:3000/fetch?url=https://example.com

# 本地调试（弹出浏览器窗口）
npm run debug -- "https://example.com"
```

返回完整 HTML，自动处理 Cloudflare 验证等待。
