# 丑角斗地主 1.0.0-rc.2

> 在线试玩：https://wdq11111.github.io/choujiao-doudizhu/ 。离线试玩包：release/Choujiao-1.0.0-rc.2.html（下载后用浏览器打开）。

打开 dist/Choujiao.html 离线试玩。静态目录以 dist/index.html 为入口，保留 assets。访问时会在当前来源清除识别为 v1 和 v2 的旧进度。若需保留 rc.1 进度，请使用不同浏览器配置或独立来源。没有新增玩法或上线。

## 复验

Node 20。运行以下命令。最后两批验收种子均与调参批次隔离。首批仅复现原样本。

    npm ci
    npm run build
    npm test
    npm run sim -- --runs 1000
    npm run sim -- --runs 1000 --offset 50000
    npm run sim -- --gifts
    node --import tsx scripts/proof.ts
    python scripts/serve.py

普通 sim 默认 offset 0。赠送测试固定 60001–61000，random 各跑 1000 次。赠送在创建挑战后进第一关前发生，占一格，仍有初始 4 枚铜钱，后续正常购物。开局丑角会改变后续货架和可用槽位。差值同时包含这些影响。

静态服务仅监听 127.0.0.1:8178，在浏览器中打开 /dist/。另开终端运行以下可选检查，需要 Python Playwright 和 Chromium，或设置 CHROME_PATH 指定浏览器可执行文件。独立文件回放仅在测试进程中把 AI 等待从 500ms 缩为 1ms。开局赠送与普通 sim 均不依赖浏览器。

    python scripts/rc2-browser.py
    python scripts/browser_full.py
    curl -sI -H 'Accept-Encoding: gzip' http://127.0.0.1:8178/dist/
    npx lighthouse@12.8.2 http://127.0.0.1:8178/dist/ --only-categories=performance,accessibility --output=json --output-path=./evidence/lighthouse.json --quiet

evidence 中提供原始日志。BALANCE.md 为 rc.1 历史记录，未随本轮重新调参。scripts/legacy 仅用于旧版本。浏览器正式读写使用 loadRunSave 和 saveRun，保留 v1 单局接口供第一轮回归测试。预生成的六张响应式小图已包含在 public/assets，常规构建不需要图像工具。
