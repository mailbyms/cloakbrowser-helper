#!/bin/bash
# 加速下载 CloakBrowser 隐身 Chromium 二进制
# 用法: bash install_browser.sh [镜像地址]
#
# 原理：cloakbrowser 内置下载器用 Node 原生 fetch（单线程、不走系统代理），
#       官方源 cloakbrowser.dev 最终重定向到 GitHub Releases，国内直连很慢。
#       通过 CLOAKBROWSER_DOWNLOAD_URL 把下载源（含校验文件）整体指向 GitHub 加速镜像。

# 默认镜像 ghfast.top；可用第一个参数覆盖
MIRROR="${1:-https://ghfast.top}"
BASE="${MIRROR%/}/https://github.com/CloakHQ/cloakbrowser/releases/download"

echo "使用镜像: $MIRROR"
echo "下载源:   $BASE"
echo ""

CLOAKBROWSER_DOWNLOAD_URL="$BASE" npx cloakbrowser install
