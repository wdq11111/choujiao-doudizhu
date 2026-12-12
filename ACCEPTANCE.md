# 丑角斗地主 1.0.0-rc.2 · 验收

## 一、做了什么

完成 v3 存档、J05 封顶、开局赠送测试、种子偏移和首屏分级加载。目标分表保持不变。无新增玩法，未上线。22 组各 1000 次模拟，0 异常，0 非法。

## 二、障碍

两批都未满足全部难度指标，按任务包不调参。旧测试要求 v2 序列化结果，与正式 v3 冲突，保留旧 v2 编码作为拒读样本，新增对正式 v3 结构的断言。原 J05 相关胜局分数因封顶而降低，种子与操作未变。J05 的总过牌历史保留，结算时单卡封顶。大图低优先级 preload，缩略图先显示并用 CSS 模糊，完整图解码后切换。

## 三、自检

1. 通过。构建无 TS 错误，239/239。J05 相关变更为 tests/run.test.ts 种子 425 末局由 ≥16000 改为精确 13166，scripts/browser_full.py 同局由 18976 改为 13166。其他分数期望未改。版本测试改动见 evidence/tests.diff。
2. 通过。旧版本提示、返回 null、主备槽清空、v3 往返及备份恢复有单测，另有 Chromium 浏览器验证。
3. 通过。已过 6、9、100 次时 J05 领出 KK 均得 240。
4. 通过。赠送测试基线 12.1%，J07、J11、J12 低于 −5 个百分点。仅标记，不调整。
5. 不通过。1–1000 的 greedy 首底注 94.9%，低 0.1 个百分点，通关 18.7%，低 1.3 个百分点。50001–51000 的 greedy 通关 19.2%，低 0.8 个百分点。两批 random 擂台极差分别为 16.81 和 16.76 个百分点，均超出 15 个百分点。nobuy 首底注 70.8% 和 74%，任务包只给出约 70%，未指定容差。
6. 通过。Lighthouse 12.8.2 移动端，Chromium 131，本地 gzip 静态服务。性能 99，可访问性 100，LCP 2164.1965 ms，FCP 1260.131 ms。小图 790 字节。原始 JSON 收录在 evidence/lighthouse.json。
7. 通过。grep 退出码 1，0 字节输出。

### 累计通过率（%）

| 种子 | 策略 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 通关 |
|---|---|---|---|---|---|---|---|---|---|
| 1–1000 | nobuy | 70.8 | 15 | 0.5 | 0 | 0 | 0 | 0 | 0 |
| 1–1000 | random | 90.9 | 86.8 | 76.3 | 51.6 | 35.6 | 23.5 | 15.9 | 11.2 |
| 1–1000 | greedy | 94.9 | 90.1 | 83.2 | 69 | 51.3 | 38.7 | 27.2 | 18.7 |
| 50001–51000 | nobuy | 74 | 14.2 | 0.1 | 0 | 0 | 0 | 0 | 0 |
| 50001–51000 | random | 92.5 | 87.1 | 75.7 | 52.6 | 35.3 | 24.1 | 17.2 | 12.4 |
| 50001–51000 | greedy | 96.6 | 91.3 | 84.7 | 69.4 | 54.8 | 39.5 | 27.7 | 19.2 |

### 开局赠送测试，种子 60001–61000

| 丑角 | 通关率 | 差值（百分点） | 标记 |
|---|---|---|---|
| J01 算盘先生 | 13% | +0.9 |  |
| J02 对联书生 | 13% | +0.9 |  |
| J03 桃园三兄弟 | 10.5% | -1.6 |  |
| J04 顺风镖师 | 12.9% | +0.8 |  |
| J05 记牌老太 | 20.3% | +8.2 |  |
| J06 跟屁虫 | 14% | +1.9 |  |
| J07 爆竹匠 | 6.3% | -5.8 | 越界 |
| J08 压轴名角 | 7.7% | -4.4 |  |
| J09 春风得意 | 15.5% | +3.4 |  |
| J10 抢庄二叔 | 9.1% | -3.0 |  |
| J11 长龙 | 5% | -7.1 | 越界 |
| J12 四喜临门 | 6.2% | -5.9 | 越界 |
| J13 歪对 | 7.8% | -4.3 |  |
| J14 偷梁换柱 | 9.2% | -2.9 |  |
| J15 变脸 | 9.2% | -2.9 |  |

~~~text
$ npm run build
> choujiao-ddz@1.0.0-rc.2 build
> tsc --noEmit && vite build --base=./ && node scripts/inline.mjs

vite v6.4.6 building for production...
transforming...
✓ 56 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.58 kB │ gzip:  0.38 kB
dist/assets/index-Bg0GKSo0.css   38.74 kB │ gzip: 10.84 kB
dist/assets/index-BGayJDvx.js   200.23 kB │ gzip: 67.98 kB
✓ built in 1.23s
~~~

~~~text
$ npm test
> choujiao-ddz@1.0.0-rc.2 test
> vitest run


 RUN  v3.2.7 /workspace/scratch/73d7607d1f7f/r4

 ✓ tests/save.test.ts (13 tests) 33ms
 ✓ tests/rules.test.ts (91 tests) 54ms
 ✓ tests/rc2.test.ts (8 tests) 32ms
 ✓ tests/effects.test.ts (44 tests) 105ms
 ✓ tests/run.test.ts (26 tests) 414ms
 ✓ tests/round.test.ts (41 tests) 393ms
 ✓ tests/rc.test.ts (16 tests) 482ms
   ✓ same 24 stages at 1x, 2x and skip  469ms

 Test Files  7 passed (7)
      Tests  239 passed (239)
   Start at  10:07:05
   Duration  1.34s (transform 1.16s, setup 0ms, collect 2.45s, tests 1.51s, environment 2ms, prepare 930ms)
~~~

~~~text
$ npm run sim -- --runs 1000
> choujiao-ddz@1.0.0-rc.2 sim
> node --import tsx scripts/sim.ts --runs 1000

seeds 1 .. 1000
nobuy runs=1000 exceptions=0 illegal=0 checked=88306 wins=0
ante cumulative % 70.8 | 15 | 0.5 | 0 | 0 | 0 | 0 | 0
random runs=1000 exceptions=0 illegal=0 checked=242163 wins=112
ante cumulative % 90.9 | 86.8 | 76.3 | 51.6 | 35.6 | 23.5 | 15.9 | 11.2
greedy runs=1000 exceptions=0 illegal=0 checked=284229 wins=187
ante cumulative % 94.9 | 90.1 | 83.2 | 69 | 51.3 | 38.7 | 27.2 | 18.7
boss % (passed/entered) | nobuy | random | greedy
duanlong 30.92 (81/262) | 79.16 (600/758) | 86.26 (772/895)
baiban 49.33 (111/225) | 88.94 (627/705) | 91.37 (783/857)
yapao 63.83 (150/235) | 91.78 (681/742) | 94.69 (802/847)
gaoshou 80.52 (186/231) | 95.94 (686/715) | 96.8 (817/844)
jinhuan 83.19 (188/226) | 95.97 (714/744) | 96.11 (841/875)
danbao 63.09 (147/233) | 81.88 (610/745) | 82.11 (716/872)
~~~

~~~text
$ npm run sim -- --runs 1000 --offset 50000
> choujiao-ddz@1.0.0-rc.2 sim
> node --import tsx scripts/sim.ts --runs 1000 --offset 50000

seeds 50001 .. 51000
nobuy runs=1000 exceptions=0 illegal=0 checked=89871 wins=0
ante cumulative % 74 | 14.2 | 0.1 | 0 | 0 | 0 | 0 | 0
random runs=1000 exceptions=0 illegal=0 checked=244867 wins=124
ante cumulative % 92.5 | 87.1 | 75.7 | 52.6 | 35.3 | 24.1 | 17.2 | 12.4
greedy runs=1000 exceptions=0 illegal=0 checked=289501 wins=192
ante cumulative % 96.6 | 91.3 | 84.7 | 69.4 | 54.8 | 39.5 | 27.7 | 19.2
boss % (passed/entered) | nobuy | random | greedy
duanlong 36.96 (95/257) | 78.72 (603/766) | 86.45 (785/908)
baiban 50.22 (116/231) | 90.31 (680/753) | 91.64 (800/873)
yapao 63.64 (140/220) | 90.24 (666/738) | 93.74 (808/862)
gaoshou 78.46 (193/246) | 94.74 (703/742) | 96.19 (858/892)
jinhuan 84.89 (191/225) | 95.48 (697/730) | 95.89 (840/876)
danbao 59.92 (148/247) | 85.64 (620/724) | 84.2 (741/880)
~~~

~~~text
$ npm run sim -- --gifts
> choujiao-ddz@1.0.0-rc.2 sim
> node --import tsx scripts/sim.ts --gifts

seeds 60001 .. 61000
completed baseline 121
completed J05 203
completed J03 105
completed J02 130
completed J01 130
completed J04 129
completed J06 140
completed J07 63
completed J08 77
completed J10 91
completed J11 50
completed J12 62
completed J09 155
completed J14 92
completed J13 78
completed J15 92
baseline 12.1% 0pp  exceptions=0 illegal=0
J01 算盘先生 13% 0.9pp  exceptions=0 illegal=0
J02 对联书生 13% 0.9pp  exceptions=0 illegal=0
J03 桃园三兄弟 10.5% -1.6pp  exceptions=0 illegal=0
J04 顺风镖师 12.9% 0.8pp  exceptions=0 illegal=0
J05 记牌老太 20.3% 8.2pp  exceptions=0 illegal=0
J06 跟屁虫 14% 1.9pp  exceptions=0 illegal=0
J07 爆竹匠 6.3% -5.8pp FLAG exceptions=0 illegal=0
J08 压轴名角 7.7% -4.4pp  exceptions=0 illegal=0
J09 春风得意 15.5% 3.4pp  exceptions=0 illegal=0
J10 抢庄二叔 9.1% -3pp  exceptions=0 illegal=0
J11 长龙 5% -7.1pp FLAG exceptions=0 illegal=0
J12 四喜临门 6.2% -5.9pp FLAG exceptions=0 illegal=0
J13 歪对 7.8% -4.3pp  exceptions=0 illegal=0
J14 偷梁换柱 9.2% -2.9pp  exceptions=0 illegal=0
J15 变脸 9.2% -2.9pp  exceptions=0 illegal=0
~~~

~~~text
$ python scripts/rc2-browser.py
full blocked: preview displayed
v1 notice visible; both slots empty
v2 notice visible; both slots empty
full table decoded; v3 persisted and resumed; errors=0
~~~

~~~text
$ python scripts/browser_full.py
clean file:// seed=425, AI timer accelerated 500ms -> 1ms, storage initially empty
step 76 826 / 300 game select 2 铜钱
step 145 547 / 500 game select 1 铜钱
step 203 938 / 820 game select 4 铜钱
step 258 1502 / 850 game select 5 铜钱
step 326 1994 / 1050 game select 2 铜钱
step 401 2405 / 1100 game select 3 铜钱
step 445 1709 / 1350 game select 5 铜钱
step 503 4635 / 1600 game select 6 铜钱
step 554 4623 / 1650 game select 14 铜钱
step 612 5005 / 2050 game select 15 铜钱
step 667 9262 / 2250 game select 23 铜钱
step 722 3270 / 2300 game select 28 铜钱
step 783 5481 / 2500 game select 32 铜钱
step 836 6087 / 2700 game select 40 铜钱
step 914 6187 / 2750 game select 49 铜钱
step 981 7377 / 2850 game select 58 铜钱
step 1048 7287 / 3100 game select 63 铜钱
step 1126 9791 / 3250 game select 71 铜钱
step 1193 10213 / 3450 game select 80 铜钱
step 1263 13650 / 3650 game select 90 铜钱
step 1341 12045 / 3700 game select 99 铜钱
step 1397 7613 / 3900 game select 106 铜钱
step 1464 12931 / 4100 game select 116 铜钱
step 1527 13166 / 4200 game won 130 铜钱
24/24 screens reached, 23 shops, 1527 actions, both slots cleared, page errors=0
~~~

~~~text
$ Lighthouse mobile / gzip
Content-Encoding: gzip
Vary: Accept-Encoding
12.8.2 undefined [ [ 'performance', 0.99 ], [ 'accessibility', 1 ] ]
uses-long-cache-ttl 0.5 9 resources found
render-blocking-resources 0 Est savings of 150 ms
unused-javascript 0 Est savings of 31 KiB
uses-responsive-images 0 Est savings of 98 KiB
cache-insight 0 Est savings of 374 KiB
image-delivery-insight 0 Est savings of 206 KiB
lcp-discovery-insight 0 
network-dependency-tree-insight 0 
render-blocking-insight 0 Est savings of 150 ms
~~~

~~~text
$ evidence/lighthouse.json 摘录，毫秒
{
  "lighthouseVersion": "12.8.2",
  "formFactor": "mobile",
  "performance": 0.99,
  "accessibility": 1,
  "FCP": 1260.131,
  "LCP": 2164.1965
}
~~~

~~~text
$ grep -rE "from 'react'|document\.|window\.|Math\.random" src/engine

~~~

## 四、完整代码或文件

Choujiao-R4.zip 包含源码、静态构建、锁文件和证据，完整文件清单见 FILES.txt。独立试玩版为 dist/Choujiao.html。

## 五、不确定的地方

本轮没有 Safari 真机验证。Lighthouse 为本地移动模拟，线上性能未验证。模拟通过率不能推算真人胜率。
