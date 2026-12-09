# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-09 · iish.homes 域名处置授权：删除 Cloudflare 上旧项目的 DNS 记录（A 记录 104.21.25.192 / 172.67.134.126，含 www），把域名腾给新站绑定；旧项目 GitHub 仓库 langxing08/iish-devkit 保持原样绝不改动；绑定后把站内 canonical/OG/sitemap/llms.txt 从 workers.dev 换成 https://iish.homes — owner's words: "站长对旧项目很不满意，授权你在 Cloudflare 上把这个旧项目删掉，腾出域名给新站绑定。边界要划清楚：1）只删 Cloudflare 上的旧项目/其 DNS 记录（旧项目对应 A 记录 104.21.25.192 / 172.67.134.126，含 www 如有）；2）旧项目的 GitHub 仓库 https://github.com/langxing08/iish-devkit 保持原样，绝对不要动（不删、不改、不推送）" — examples, not rules: 只删 Cloudflare DNS A 记录; iish-devkit 仓库不动 — why: dns_conflict 的根源是旧项目占用的 A 记录；站长已明确授权删除并划定了不得触碰的边界 (from dijiang:turn_060440954d1245fa9ead)
- 2026-12-09 · 强制标准国标号未定：站点中五个强制部分一律用 "GB XXXXX" 占位并注明编号待定，不得安任何具体国标号；已发布的推荐性 GB/T 46456 系列编号可保留。 — owner's words: "强制标准的国标号还没定下来，站点里凡是把具体国标号当「强制标准编号」展示的地方，请改用 ”GB XXXXX” 占位（并注明编号待定）……五个强制性部分（含强制 Part 1）的编号都未定，不要给它们安任何具体编号。" (from dijiang:turn_9673914068dd4a90826d)

## Never do
_(none yet)_

## Product decisions
- 2026-12-08 · 本站设计定位「咬合台账 Clause Interlock」：全站唯一母题是中文短摘｜英文解读对照卡＋Official 青绿章/Draft 赭黄章＋核对日期；首屏是输入式条款查询卡（客户端 dataset-query），手机端工具卡 order:-1 置首屏上半部。首页只画一次，渲染测得的修正必须写回 visual_recipe/组件规格（输入边线 #6E8680、无静息阴影、无表格外细线、.table-wrap、五级字阶）。 — why: draft-render measured_broken 是按渲染实测返回的；文档是工程师的唯一样式来源，不写回去构建还会复现。 (from run_16785f25-d0b-design)
- 2026-12-08 · IISH 是智能家居互联互通国家强制标准（中国家用电器研究院牵头、即将发布）的英文缩写，内容对标海外 Matter 标准。 — why: 网站面向欧美读者，用「中国的 IISH ↔ 海外的 Matter」对比讲解最易懂，是核心内容支柱和站内搜索入口，规划、文案、设计各阶段都按这个定位走。 (from dijiang:turn_35d90718cb044d8e89cc)

## Open issues
_(none yet)_

## Lessons
- 2026-12-09 · On this site: a purely presentational paid-intent element (the UpgradeCard link aside) must NOT carry data-capability without data-operation — the tool-surface rule treats it as a tool control and fails 6 blocking checks — why: An earlier UpgradeCard draft with data-capability="upgrade-intent" and no data-operation tripped blocking tool-surface violations in quick_check; removing the attribute cleared them. (from run_124e7bb4-07a)
- 2026-12-08 · On this site: the dev Worker is shipsite-prj-f7e29e40-a1c-dev (https://shipsite-prj-f7e29e40-a1c-dev.dennis-donght.workers.dev) because $SHIPSITE_DEV_WORKER is empty in the shell; record_fix only accepts ids A1–A30, so f — why: Discovered in run fixing the missing /api/_site/events route: empty-env deploy failed silently, record_fix("B1") rejected, and the smoke ignored migrations/, costing several rounds. (from run_eec4dcd9-e21)
- 2026-12-08 · asset_plan 里 source/license "open-collection" 不被确定性检查接受；可用的图片链是同一路径两条目：第一条 ai-image-generated（带 fallback_query 与 generation_prompt），第二条 ai-generated-original（带 generated_svg，fallback:true，路径须 .png）。 — why: 本工作区没有画图 key，ai-image-generated 在构建期退化为图库搜索；直接写 open-collection 会被打回。 (from run_16785f25-d0b-design)
