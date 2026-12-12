# 阶段一：下载并解压 CloakBrowser 二进制
FROM node:22-slim AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --production

# 下载隐身 Chromium（压缩包 + 解压后的文件都在此阶段）
# CLOAKBROWSER_DOWNLOAD_URL 为可选构建参数，走 GitHub 加速镜像可显著提速（国内网络）
ARG CLOAKBROWSER_DOWNLOAD_URL=""
RUN CLOAKBROWSER_DOWNLOAD_URL="${CLOAKBROWSER_DOWNLOAD_URL}" npx cloakbrowser install

# 阶段二：运行时镜像（不包含压缩包，体积更小）
FROM node:22-slim

WORKDIR /app

# 安装 Chromium 运行时系统依赖
RUN npx playwright install-deps chromium

# 从阶段一复制应用和 CloakBrowser 二进制
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /root/.cloakbrowser /root/.cloakbrowser
COPY server.js fetch_core.js fetch_url.sh ./

EXPOSE 3000

CMD ["node", "server.js"]
