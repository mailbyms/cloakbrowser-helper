const http = require('http');
const { URL } = require('url');
const { fetchPage } = require('./fetch_core');

const PORT = process.env.PORT || 3000;

const ts = () => new Date().toLocaleString('sv-SE', { hour12: false });
const log = (msg) => console.log(`[${ts()}] ${msg}`);
const logError = (msg) => console.error(`[${ts()}] ${msg}`);

const server = http.createServer(async (req, res) => {
    const reqStart = Date.now();
    const parsed = new URL(req.url, `http://localhost:${PORT}`);

    log(`收到请求: ${req.method} ${req.url}`);

    if (parsed.pathname !== '/fetch') {
        log(`404 - 路径不存在: ${parsed.pathname}`);
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not Found' }));
        return;
    }

    const targetUrl = parsed.searchParams.get('url');
    if (!targetUrl) {
        log('400 - 缺少 url 参数');
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: '缺少 url 参数' }));
        return;
    }

    try {
        log(`开始处理: ${targetUrl}`);
        const html = await fetchPage(targetUrl, log);
        const elapsed = Date.now() - reqStart;
        log(`响应完成, 总耗时: ${elapsed}ms, 返回 ${html.length} 字符`);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
    } catch (err) {
        const elapsed = Date.now() - reqStart;
        logError(`请求失败, 耗时: ${elapsed}ms`);
        logError(`  错误: ${err.message}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
    }
});

server.listen(PORT, () => {
    log(`CloakBrowser Helper API 运行于 http://localhost:${PORT}`);
    log('用法: GET /fetch?url=https://example.com');
});
