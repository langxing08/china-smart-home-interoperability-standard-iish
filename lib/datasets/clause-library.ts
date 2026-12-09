// Curated clause-level library of the five IISH draft parts (draft basis; the officially published text prevails).
// Import this module, not the JSON.
import raw from "./clause-library.json";

export type DatasetRecord = { name: string; fields: Record<string, string | undefined>; sourceUrl: string };
export type Dataset = { collection: string; observedAt: string; recordCount: number; records: DatasetRecord[] };

export const data = raw as unknown as Dataset;
export default data;
