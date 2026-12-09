# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-09 · 基准规则：所有涉及 IISH 范围、结构、条款内容的结论，一律以站长已存档的五份草案全文（约145万字）为准，网络二手结论与草案冲突时草案赢；状态表和时间线节点逐步改为以草案/官方平台可核验信息为准，标注观察日期。 — owner's words: "五份草案全文（约145万字）已交给我存档，是关于 IISH 范围、结构、条款内容的一手最高事实基准：研究、条款库扩充以及涉及 IISH 是什么/包含什么/进度如何的结论一律以草案为准，网络二手结论冲突时草案赢；状态表和时间线节点逐步改为草案/官方平台可核验信息并标注观察日期。" — why: 站长明确要求；草案是未发布强制国标的一手素材，比任何二手网络资料权威。 (from dijiang:turn_05ab9a866a8946779df2)
- 2026-12-09 · iish.homes 域名处置授权：删除 Cloudflare 上旧项目的 DNS 记录（A 记录 104.21.25.192 / 172.67.134.126，含 www），把域名腾给新站绑定；旧项目 GitHub 仓库 langxing08/iish-devkit 保持原样绝不改动；绑定后把站内 canonical/OG/sitemap/llms.txt 从 workers.dev 换成 https://iish.homes — owner's words: "站长对旧项目很不满意，授权你在 Cloudflare 上把这个旧项目删掉，腾出域名给新站绑定。边界要划清楚：1）只删 Cloudflare 上的旧项目/其 DNS 记录（旧项目对应 A 记录 104.21.25.192 / 172.67.134.126，含 www 如有）；2）旧项目的 GitHub 仓库 https://github.com/langxing08/iish-devkit 保持原样，绝对不要动（不删、不改、不推送）" — examples, not rules: 只删 Cloudflare DNS A 记录; iish-devkit 仓库不动 — why: dns_conflict 的根源是旧项目占用的 A 记录；站长已明确授权删除并划定了不得触碰的边界 (from dijiang:turn_060440954d1245fa9ead)
- 2026-12-09 · 强制标准国标号未定：站点中五个强制部分一律用 "GB XXXXX" 占位并注明编号待定，不得安任何具体国标号。（2026-12-09 后续纠正：IISH 与 GB/T 46456 完全无关，GB/T 46456 的编号、链接与状态节点一律不得出现在站点。） — owner's words: "强制标准的国标号还没定下来，站点里凡是把具体国标号当「强制标准编号」展示的地方，请改用 ”GB XXXXX” 占位（并注明编号待定）……五个强制性部分（含强制 Part 1）的编号都未定，不要给它们安任何具体编号。" (from dijiang:turn_9673914068dd4a90826d)

## Never do
- 2026-12-09 · IISH（互联互通）与 GB/T 46456 完全无关，全站和研究结论不得出现 GB/T 46456 及其编号、链接、状态节点；五个强制部分一律用 GB XXXXX 占位（编号待定），条款来源标注写对应草案部分 — why: 站长明确纠正：此前调研把 GB/T 46456.1-2025 误当作 IISH 体系的已发布推荐性标准，是错误关联 (from dijiang:turn_b53bf0c62e054979be52)

## Product decisions
- 2026-12-09 · 【草案条款结构·第1部分·续】存档要点：①配置关联M1–M8：M1{Flag(bit0=1),CipherSuite,C_PubKey,OOBMethod}；ACL满→ERR_ACL_FULL；ECDH协商secret；M2{ErrorCode,D_PubKey,Sign}并验证证书链（根→中间→设备）与VendorID；OOB：静态=生产写入16字节随机值二维码/NFC，动态=6位PIN按ASCII转6字节、一次一密、失败即废(ERR — why: 站长分五部分粘贴的标准草案是条款库扩充与英文解读的唯一事实基准；网络二手结论与草案冲突时以草案为准。此为第1部分续段的收讫存档。 (from dijiang:turn_a3537ed9eb034548be83)
- 2026-12-09 · 存档·草案第1部分条款结构（站长整理版·段C）：◆04 接口要求-产品发现至产品关联——产品发现（基于IP协议的执行单元发现）分四种接口：1) NS-WLAN AP发现（配置单元扫描识别待配网IP执行单元广播的规定格式WLAN名称，提取产品基础标识与能力；流程图8-1；含流程步骤与接口参数表8-1）；2) NS-WLAN STA发现（产品处于未连网NS-WLAN STA模式，配置单元经具有NS-WLAN能力的入口发现；含辅助配网热点要求 (from dijiang:turn_75eda46b065e48b7971b)
- 2026-12-09 · 存档·草案第1部分条款结构（站长整理版·段A）：◆00 前言引言——按GB/T 1.1-2020起草；引言用GB XXXXX占位。◆01 范围与术语——范围：规定家庭局域网中智能家居产品各逻辑单元接入的基本原则、系统架构、通信协议和接口要求；规范性引用文件（注日期引用按该版本，不注日期按最新版本）；术语：智能家居 smart home；缩略语：IISH=智能家居互联互通（Interconnection and interoperabil (from dijiang:turn_75eda46b065e48b7971b)
- 2026-12-09 · 存档·草案第1部分条款结构（站长整理版·段B）：◆02 系统架构——三层：云服务层（云端，为管理层和执行层提供证书、产品信息、物模型、软件升级等基础服务，接口均采用HTTPS类标准协议）；管理层（配置单元、代理单元、控制单元，功能见表6-2）；执行层（接收执行管理层指令，上报状态和故障，见表6-3）；系统接口：接口列表（表6-4）＋接口矩阵（表6-5，接口具体定义见第8章）。◆03 局域网通信协议——直连应用通信协议位于协议栈应用层；应 (from dijiang:turn_75eda46b065e48b7971b)
- 2026-12-09 · 标准草案第1部分（局域网接入要求）已再次粘贴收到并通读：含逻辑单元（配置/控制/代理/桥/执行单元）定义、控制凭证与配置/凭证/取消关联、基本原则（开放/兼容/安全/可靠/完备）、三层架构（云服务层/管理层/执行层）与接口列表 IF-01 产品发现等。五部分草案原文均不公开上网，仅作条款解读与英文内容的一手素材。 — why: 站长分5条贴入草案全文供统一整理进条款库和英文解读；页面不得出现草案原文。 (from dijiang:turn_27816564b70d48b189d3)
- 2026-12-09 · 标准草案第2部分（局域网接入测试方法）全文已于2026-12-09由站长粘贴收档（第2/5部分）。结构：范围/引用文件/术语（服务云、DUT、StdD、CDT、TT）/缩略语/环境条件（温度15-35℃、湿度5-75%、平台时延≤300ms、带宽≥0.5Mbit/s、WLAN/BLE/SLE信号≥-50dBm）/测试环境与StdD要求（TRP/EIRP表）/DUT要求/测试原则（最小化、独立性、完整性、可重用、可追溯、充分性、结果一致判 (from dijiang:turn_f56b0d9d5f434b778063)
- 2026-12-09 · 标准草案第3部分（公共指令集 20261120 新版）原文已由站长粘贴收档（2026-12-09，会话存档）：范围（公共属性/方法/事件集合，适用于执行层产品，覆盖家电/家具/照明/五金/安防/环测/音视频/健康/中控等品类）、规范性引用文件（引用第1、4部分）、概述（指令分通用/品类通用/自定义三类；属性方法事件类型标识分配规则：每产品小类各分配100个取值，可共用、可复用同标识）、表1 类型标识取值分配（通用指令1～2000；家电5 — why: 站长分5条消息粘贴未发布的IISH国标草案原文作为本站独家付费内容素材；第3部分已收，避免与后续合并处理脱节。 (from dijiang:turn_3de75c3fefb1471cbb8a)
- 2026-12-09 · 标准草案第4部分（物模型 V5.0）原文已由站长粘贴收档（2026-12-09，会话存档）：含前言、范围、规范性引用文件、术语和定义（物模型/功能集/属性/方法/事件）、缩略语（CID/PID/AID/EID）、物模型结构、标识（≤32字节，版本+厂商+品类）、功能集定义规范（表1）、属性定义规范（表2，含format/access/valueRange/valueList/unit/maxLength/bitmap）、方法定义规范（表 — why: 站长分5条消息粘贴未发布的IISH国标草案原文作为本站独家付费内容素材；第4部分已收，避免与后续合并处理脱节。 (from dijiang:turn_eeedb0403f144010b0ab)
- 2026-12-08 · 本站设计定位「咬合台账 Clause Interlock」：全站唯一母题是中文短摘｜英文解读对照卡＋Official 青绿章/Draft 赭黄章＋核对日期；首屏是输入式条款查询卡（客户端 dataset-query），手机端工具卡 order:-1 置首屏上半部。首页只画一次，渲染测得的修正必须写回 visual_recipe/组件规格（输入边线 #6E8680、无静息阴影、无表格外细线、.table-wrap、五级字阶）。 — why: draft-render measured_broken 是按渲染实测返回的；文档是工程师的唯一样式来源，不写回去构建还会复现。 (from run_16785f25-d0b-design)
- 2026-12-08 · IISH 是智能家居互联互通国家强制标准（中国家用电器研究院牵头、即将发布）的英文缩写，内容对标海外 Matter 标准。 — why: 网站面向欧美读者，用「中国的 IISH ↔ 海外的 Matter」对比讲解最易懂，是核心内容支柱和站内搜索入口，规划、文案、设计各阶段都按这个定位走。 (from dijiang:turn_35d90718cb044d8e89cc)

## Open issues
- 2026-12-09 · QA keeps finding: honest-selling:price-shown-not-charged: /pricing/: "Professional 5 seats, one shared interpretation Coming soon then $79/month, cancel any time Dr" shows Professional at $79 a month, but the approved pl — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_26084eaf-9ab-infra-qa)

## Lessons
- 2026-12-09 · 首页实测修正已写回 visual_recipe：sr-only 必须用 clip 矩形写法（left:-9999px 会把手机页宽撑到 412px 造成横向滚动）；中文长串需 overflow-wrap:anywhere；手机端 .tool-card order:-1 + width:100%。h1 必须用冻结标题「China Smart Home Interoperability Standards, Explained in Eng — why: render 实测 measured_broken：手机端横向溢出（div#lookup、label.sr-only）；h1 被拒因为丢了主关键词。不写回构建还会复现。 (from run_29ee4b55-6ff-design)
- 2026-12-09 · On this site: a purely presentational paid-intent element (the UpgradeCard link aside) must NOT carry data-capability without data-operation — the tool-surface rule treats it as a tool control and fails 6 blocking checks — why: An earlier UpgradeCard draft with data-capability="upgrade-intent" and no data-operation tripped blocking tool-surface violations in quick_check; removing the attribute cleared them. (from run_124e7bb4-07a)
- 2026-12-08 · On this site: the dev Worker is shipsite-prj-f7e29e40-a1c-dev (https://shipsite-prj-f7e29e40-a1c-dev.dennis-donght.workers.dev) because $SHIPSITE_DEV_WORKER is empty in the shell; record_fix only accepts ids A1–A30, so f — why: Discovered in run fixing the missing /api/_site/events route: empty-env deploy failed silently, record_fix("B1") rejected, and the smoke ignored migrations/, costing several rounds. (from run_eec4dcd9-e21)
- 2026-12-08 · asset_plan 里 source/license "open-collection" 不被确定性检查接受；可用的图片链是同一路径两条目：第一条 ai-image-generated（带 fallback_query 与 generation_prompt），第二条 ai-generated-original（带 generated_svg，fallback:true，路径须 .png）。 — why: 本工作区没有画图 key，ai-image-generated 在构建期退化为图库搜索；直接写 open-collection 会被打回。 (from run_16785f25-d0b-design)
