# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-08 · 本站设计定位「咬合台账 Clause Interlock」：全站唯一母题是中文短摘｜英文解读对照卡＋Official 青绿章/Draft 赭黄章＋核对日期；首屏是输入式条款查询卡（客户端 dataset-query），手机端工具卡 order:-1 置首屏上半部。首页只画一次，渲染测得的修正必须写回 visual_recipe/组件规格（输入边线 #6E8680、无静息阴影、无表格外细线、.table-wrap、五级字阶）。 — why: draft-render measured_broken 是按渲染实测返回的；文档是工程师的唯一样式来源，不写回去构建还会复现。 (from run_16785f25-d0b-design)
- 2026-12-08 · IISH 是智能家居互联互通国家强制标准（中国家用电器研究院牵头、即将发布）的英文缩写，内容对标海外 Matter 标准。 — why: 网站面向欧美读者，用「中国的 IISH ↔ 海外的 Matter」对比讲解最易懂，是核心内容支柱和站内搜索入口，规划、文案、设计各阶段都按这个定位走。 (from dijiang:turn_35d90718cb044d8e89cc)

## Open issues
_(none yet)_

## Lessons
- 2026-12-08 · On this site: the dev Worker is shipsite-prj-f7e29e40-a1c-dev (https://shipsite-prj-f7e29e40-a1c-dev.dennis-donght.workers.dev) because $SHIPSITE_DEV_WORKER is empty in the shell; record_fix only accepts ids A1–A30, so f — why: Discovered in run fixing the missing /api/_site/events route: empty-env deploy failed silently, record_fix("B1") rejected, and the smoke ignored migrations/, costing several rounds. (from run_eec4dcd9-e21)
- 2026-12-08 · asset_plan 里 source/license "open-collection" 不被确定性检查接受；可用的图片链是同一路径两条目：第一条 ai-image-generated（带 fallback_query 与 generation_prompt），第二条 ai-generated-original（带 generated_svg，fallback:true，路径须 .png）。 — why: 本工作区没有画图 key，ai-image-generated 在构建期退化为图库搜索；直接写 open-collection 会被打回。 (from run_16785f25-d0b-design)
