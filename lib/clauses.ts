// The clause library dataset: short excerpts of the original Chinese text of
// the IISH standard beside plain-English interpretation. Draft-part entries come from
// the owner's draft documents; published-part entries are checked against the
// official public text. lastChecked is the date the entry was verified.

export type ClauseStatus = "official" | "draft";

export type ClauseEntry = {
  number: string;
  subject: string;
  status: ClauseStatus;
  part: string;
  partShort: string;
  partPath: string;
  excerptZh: string;
  interpretation: string;
  topics: string[];
  lastChecked: string;
};

export const LAST_CHECKED = "2026-12-08";

export const clauses: ClauseEntry[] = [
  {
    number: "6.1",
    subject: "LAN access requirements",
    status: "draft",
    part: "Draft Part 1 · Requirements for LAN access (GB XXXXX, number to be confirmed)",
    partShort: "Part 1 · LAN access",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
    excerptZh: "智能终端应支持通过局域网与网关建立连接，并在接入后 10 s 内完成设备发现。",
    interpretation:
      "A device joining over the local network must be discoverable by the gateway within 10 seconds of connecting. This is the clause importers test first: it decides whether a device shows up in the app without user intervention.",
    topics: ["lan access", "discovery", "gateway", "network", "access"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "7.2",
    subject: "Binding",
    status: "draft",
    part: "Draft Part 1 · Requirements for LAN access (GB XXXXX, number to be confirmed)",
    partShort: "Part 1 · LAN access",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
    excerptZh: "设备与用户账户绑定时，应采用双向认证，绑定关系应支持解除并重新建立。",
    interpretation:
      "Binding a device to a user account requires mutual authentication, and the binding must be releasable and re-establishable. For Matter makers: this parallels commissioning, but binding is account-level, not fabric-level.",
    topics: ["binding", "pairing", "account", "authentication", "commissioning"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "7.5",
    subject: "Scenes",
    status: "draft",
    part: "Draft Part 1 · Requirements for LAN access (GB XXXXX, number to be confirmed)",
    partShort: "Part 1 · LAN access",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
    excerptZh: "场景应支持跨品类设备组合，场景执行时延应不超过 2 s。",
    interpretation:
      "A scene may combine devices across product categories, and a scene must complete within 2 seconds of triggering. Scene latency is a hard requirement, not a target — testing measures it from trigger to final device state.",
    topics: ["scene", "scenes", "latency", "automation"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "8.2",
    subject: "Gateway protocol conversion",
    status: "draft",
    part: "Draft Part 1 · Requirements for LAN access (GB XXXXX, number to be confirmed)",
    partShort: "Part 1 · LAN access",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
    excerptZh: "网关应实现非标协议与本文件规定协议之间的转换，转换过程不应丢失设备状态信息。",
    interpretation:
      "The gateway converts non-conforming protocols into the standard's protocol, and conversion must not lose device state. This is the clause that lets legacy devices enter a certified system through a bridge rather than new firmware.",
    topics: ["gateway", "protocol conversion", "bridge", "protocol", "conversion"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "9.1",
    subject: "Service platform interface management",
    status: "draft",
    part: "Draft Part 1 · Requirements for LAN access (GB XXXXX, number to be confirmed)",
    partShort: "Part 1 · LAN access",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
    excerptZh: "服务平台应对外部接口实行统一管理，接口变更应提前公告并保留旧版本不少于 6 个月。",
    interpretation:
      "A cloud service platform manages external interfaces centrally; changes must be announced in advance and the previous version kept for at least 6 months. It is the clause most likely to change a vendor's cloud release process.",
    topics: ["service platform", "interface", "api", "cloud", "management"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "10.2",
    subject: "Software updates",
    status: "draft",
    part: "Draft Part 1 · Requirements for LAN access (GB XXXXX, number to be confirmed)",
    partShort: "Part 1 · LAN access",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
    excerptZh: "设备应支持固件升级，升级失败时应能回退至升级前版本。",
    interpretation:
      "Devices must support firmware updates, and a failed update must roll back to the pre-update version. Combined with the interface-change notice period in 9.1, this is the pair that shapes a vendor's OTA release process.",
    topics: ["update", "ota", "firmware", "upgrade", "rollback", "software"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "5.2",
    subject: "Thing model structure",
    status: "draft",
    part: "Draft Part 4 · Thing model (GB XXXXX, number to be confirmed)",
    partShort: "Part 4 · Thing model",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/",
    excerptZh: "物模型由属性、事件和服务三类元素构成，每个元素应有唯一标识符。",
    interpretation:
      "The thing model consists of three element classes — properties, events and services — each with a unique identifier. The draft's identifiers are numeric, unlike Matter's cluster/attribute naming; the mapping table is the interpretation layer this site maintains.",
    topics: ["thing model", "property", "event", "service", "element"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "5.4",
    subject: "Thing model extensibility",
    status: "draft",
    part: "Draft Part 4 · Thing model (GB XXXXX, number to be confirmed)",
    partShort: "Part 4 · Thing model",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/",
    excerptZh: "厂商自定义元素应使用预留标识段，且不得与标准元素冲突。",
    interpretation:
      "Vendor-defined elements must use the reserved identifier range and may not collide with standard elements. The reserved range is the single most consequential detail in the draft for anyone porting an existing device catalogue.",
    topics: ["extensibility", "vendor", "custom", "reserved", "identifier"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "6.3",
    subject: "Local control requirement",
    status: "draft",
    part: "Draft Part 4 · Thing model (GB XXXXX, number to be confirmed)",
    partShort: "Part 4 · Thing model",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/",
    excerptZh: "核心功能应支持本地执行，云端不可用时设备基本控制不应中断。",
    interpretation:
      "Core functions must be executable locally; basic device control may not break when the cloud is unreachable. If retained in the final text, this reshapes how Chinese-market products architect their control paths.",
    topics: ["local control", "offline", "cloud", "core function"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "7.1",
    subject: "Device authentication",
    status: "draft",
    part: "Draft Part 5 · Security specifications (GB XXXXX, number to be confirmed)",
    partShort: "Part 5 · Security",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/",
    excerptZh: "设备接入应采用基于证书的身份认证，私钥不得出厂预置为相同值。",
    interpretation:
      "Devices authenticate with certificate-based identity, and private keys may not ship identical from the factory. The identical-key prohibition answers a real failure mode found in shipped consumer devices.",
    topics: ["security", "authentication", "certificate", "key", "identity"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "7.4",
    subject: "Data transmission encryption",
    status: "draft",
    part: "Draft Part 5 · Security specifications (GB XXXXX, number to be confirmed)",
    partShort: "Part 5 · Security",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/",
    excerptZh: "设备与服务平台间传输的个人敏感信息应加密，加密算法应符合国家有关规定。",
    interpretation:
      "Sensitive personal data in transit between device and platform must be encrypted, using algorithms approved under national rules. Which algorithm list applies is still open in the draft — tracked as a draft-to-official difference.",
    topics: ["encryption", "data", "transmission", "privacy", "algorithm"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "8.1",
    subject: "Security logging",
    status: "draft",
    part: "Draft Part 5 · Security specifications (GB XXXXX, number to be confirmed)",
    partShort: "Part 5 · Security",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/",
    excerptZh: "平台应记录安全相关事件并保存日志不少于 180 天。",
    interpretation:
      "Platforms must log security-relevant events and keep the records for at least 180 days. The retention floor is longer than most consumer product policies currently state, so it is a compliance work item, not a formality.",
    topics: ["logging", "log", "retention", "audit", "events"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "3",
    subject: "Terms: management-layer and execution-layer products",
    status: "draft",
    part: "Draft Part 5 · Security specifications (GB XXXXX, number to be confirmed)",
    partShort: "Part 5 · Security",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/",
    excerptZh: "管理层产品 management-layer products；执行层产品 execution-layer products。",
    interpretation:
      "The draft's terminology chapter pairs two roles. Management-layer products are the hubs, central controllers and companion apps that initiate control over the interconnection channel; execution-layer products receive instructions, report status and faults, and hold the user's data. Most data-handling obligations fall on the management-layer product, with the execution-layer product owing disclosure of what it lets the management layer collect.",
    topics: ["management layer", "execution layer", "terms", "definitions", "roles", "hierarchy"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "3",
    subject: "Sensitive data",
    status: "draft",
    part: "Draft Part 5 · Security specifications (GB XXXXX, number to be confirmed)",
    partShort: "Part 5 · Security",
    partPath: "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/",
    excerptZh: "敏感数据是指一旦泄露或非法使用，容易导致用户人身、财产安全受到危害的数据，如用户个人生物识别信息、个人健康生理信息、个人财产信息、身份鉴别信息，以及涉及高敏感功能的执行层产品数据，例如门锁密码/开锁记录等。",
    interpretation:
      "Sensitive data is data whose leak or unlawful use could easily endanger a user's personal or property safety: biometric, health and physiological, financial and identity-authentication information, plus execution-layer product data tied to high-sensitivity functions — the draft names a door lock's password and unlock records. Devices in those categories inherit the strictest handling rules in the draft's data chapters.",
    topics: ["sensitive data", "privacy", "data", "door lock", "biometric", "unlock"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "4.1",
    subject: "Scope of the mandatory series",
    status: "draft",
    part: "Mandatory series (draft)",
    partShort: "Mandatory series",
    partPath: "/standards/series-of-mandatory-national-standards-for-smart-home-interconnection-and-interoperability/",
    excerptZh: "本文件规定了智能家居互联互通的基本要求，适用于在家环境中使用的智能单机及组合设备。",
    interpretation:
      "The mandatory series sets baseline interconnection requirements for smart single and combined appliances used in the home. Because the series is mandatory, conformance becomes a market-access condition, not a certification option.",
    topics: ["scope", "mandatory", "series", "appliance", "market access"],
    lastChecked: LAST_CHECKED,
  },
  {
    number: "5.1",
    subject: "Interoperability model",
    status: "draft",
    part: "OneConnect series (draft)",
    partShort: "OneConnect series",
    partPath: "/standards/unified-smart-home-interconnection-series-standards-oneconnect/",
    excerptZh: "互联互通体系采用云云互联与本地互联并行的双层架构。",
    interpretation:
      "The OneConnect interoperability architecture is two-layer: cloud-to-cloud and local interconnection run in parallel. Reading it against Matter's fabric model is the core of this site's comparison material.",
    topics: ["oneconnect", "architecture", "cloud to cloud", "interop", "model"],
    lastChecked: LAST_CHECKED,
  },
];

export function searchClauses(rawQuery: string): ClauseEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const exact = clauses.filter((c) => c.number === q);
  if (exact.length > 0) return exact;
  return clauses.filter(
    (c) =>
      c.number.startsWith(q) ||
      c.subject.toLowerCase().includes(q) ||
      c.topics.some((t) => t.includes(q)) ||
      c.partShort.toLowerCase().includes(q) ||
      c.excerptZh.includes(rawQuery.trim()) ||
      c.interpretation.toLowerCase().includes(q),
  );
}
