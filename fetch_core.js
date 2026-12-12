/**
 * 共享抓取核心 —— 统一三种入口（命令行 / API / 调试）的健壮等待逻辑
 *
 * 关键点：
 *  1. 用 domcontentloaded 而非 networkidle —— 反爬站点常因持续请求/验证脚本
 *     导致 networkidle 永远不触发，最终超时。
 *  2. Cloudflare 等质询页标题有中英文两种（"Just a moment..." / "请稍候…"），
 *     必须都识别，否则会误判验证已通过、抓到空壳页面。
 *  3. 验证通过后结果往往由前端 JS 异步渲染，需再缓冲几秒再取 content()。
 */

// 质询页标题特征（中英文）
const CHALLENGE_TITLE_RE = /just a moment|cloudflare|attention required|请稍候|正在进行安全验证|checking your browser|verifying you are human|one moment/i;

const DEFAULTS = {
    headless: true,
    humanize: true,
    navTimeout: 60000,       // 导航超时
    maxChecks: 24,           // 单次验证检查次数上限（24 × 1.5s = 36s）
    checkInterval: 1500,     // 每次检查间隔 ms
    settleMs: 5000,          // 验证通过后再等待渲染 ms
    maxAttempts: 3,          // 验证超时后重新导航重试次数
};

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * 等待页面通过质询并完成渲染。
 * @param {Page} page Playwright page
 * @param {object} opts
 * @param {function} log 日志回调
 * @returns {Promise<{title: string, cleared: boolean}>}
 */
async function waitForReady(page, opts = {}, log = () => {}) {
    const cfg = { ...DEFAULTS, ...opts };

    let cleared = false;
    for (let i = 0; i < cfg.maxChecks; i++) {
        await sleep(cfg.checkInterval);
        const title = await page.title().catch(() => '');
        if (i % 4 === 0) log(`验证检查 ${i + 1}/${cfg.maxChecks}, 标题: ${title.slice(0, 80)}`);
        if (!CHALLENGE_TITLE_RE.test(title)) {
            cleared = true;
            log('质询验证已通过');
            break;
        }
    }
    if (!cleared) log(`警告: ${cfg.maxChecks} 次检查后仍停留在质询页`);

    // 验证通过后，前端 JS 异步渲染结果需要时间
    if (cfg.settleMs > 0) {
        log(`等待渲染缓冲 ${cfg.settleMs}ms...`);
        await sleep(cfg.settleMs);
    }

    return { title: await page.title().catch(() => ''), cleared };
}

/**
 * 导航 + 等待质询验证，带重试。质询验证有随机性（站点侧对抗），
 * 偶尔会一直卡在验证页；超时后重新导航，显著提升成功率。
 * 调试模式与命令行/API 共用同一套逻辑。
 * @returns {Promise<{title: string, cleared: boolean}>}
 */
async function navigateWithRetry(page, targetUrl, cfg, log) {
    let result;
    for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
        log(`第 ${attempt}/${cfg.maxAttempts} 次尝试`);
        log(`导航到: ${targetUrl} (domcontentloaded, 超时 ${cfg.navTimeout}ms)`);
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: cfg.navTimeout });
        log('DOM 加载完成');

        result = await waitForReady(page, cfg, log);
        if (result.cleared) break;
        if (attempt < cfg.maxAttempts) log('验证未通过，重新导航重试...');
    }
    return result;
}

/**
 * 一次完整抓取：启动浏览器 -> 导航 -> 等验证与渲染 -> 取 HTML -> 关闭。
 * 供命令行与 API 使用；调试模式因需保持浏览器打开，单独组合调用。
 * @returns {Promise<{html: string, title: string, cleared: boolean}>}
 */
async function fetchOnce(targetUrl, opts = {}, log = () => {}) {
    const cfg = { ...DEFAULTS, ...opts };
    const { launch } = await import('cloakbrowser');
    log('启动 CloakBrowser...');
    const browser = await launch({ headless: cfg.headless, humanize: cfg.humanize });
    try {
        const page = await browser.newPage();
        const { title, cleared } = await navigateWithRetry(page, targetUrl, cfg, log);
        const html = await page.content();
        log(`获取完成, 标题: ${title}, HTML ${html.length} 字符`);
        await page.close();
        return { html, title, cleared };
    } finally {
        await browser.close();
        log('浏览器已关闭');
    }
}

/**
 * 便捷封装：只取 HTML 字符串。日志回调由调用方传入以沿用各自格式。
 */
async function fetchPage(targetUrl, log = () => {}) {
    const start = Date.now();
    log(`开始请求: ${targetUrl}`);
    const { html, title, cleared } = await fetchOnce(targetUrl, {}, log);
    log(`完成, 标题: ${title}, 质询通过: ${cleared}, 耗时 ${Date.now() - start}ms`);
    return html;
}

module.exports = { CHALLENGE_TITLE_RE, DEFAULTS, waitForReady, navigateWithRetry, fetchOnce, fetchPage };
