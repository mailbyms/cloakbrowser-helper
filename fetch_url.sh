#!/bin/bash
# 通过 CloakBrowser 获取网页 HTML
# 用法: bash fetch_url.sh <url>

URL="$1"

if [ -z "$URL" ]; then
    echo "用法: bash fetch_url.sh <url>"
    exit 1
fi

# 通过环境变量传 URL，避免特殊字符（?、&、引号）破坏内联脚本
TARGET_URL="$URL" node -e "
const { fetchPage } = require('./fetch_core');
const log = (m) => console.error('[fetch] ' + m);
fetchPage(process.env.TARGET_URL, log)
    .then(html => { console.log(html); process.exit(0); })
    .catch(e => { console.error('错误:', e.message); process.exit(1); });
"
