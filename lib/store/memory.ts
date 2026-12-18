import type { FulfillmentTask, TaskStatus } from "../orders/types";
import type { AliExpressTokenRecord, AuditEntry, KoFilter, KoLasning, ProductMappingRecord, Store } from "./index";
import { arGranskad, arIKon, koOrdning, matcharKoFilter, nyastForst } from "./granskningsko";
import { harSku, SKU_FALT, valjFalt, type MappningFalt } from "./mappningsfalt";

// In-memory-implementation. Bra för tester och lokal utveckling; byt mot en
// Wix Data-/DB-backad implementation innan produktion (se store/index.ts).

export class MemoryStore implements Store {
  private seenEvents = new Set<string>();
  private mappings = new Map<string, ProductMappingRecord>();
  private tasks = new Map<string, FulfillmentTask>();
  private audit: AuditEntry[] = [];
  private aliExpressTokens: AliExpressTokenRecord | null = null;

  async hasSeenEvent(eventId: string): Promise<boolean> {
    return this.seenEvents.has(eventId);
  }

  async markEventSeen(eventId: string): Promise<void> {
    this.seenEvents.add(eventId);
  }

  async saveMapping(record: ProductMappingRecord): Promise<void> {
    this.mappings.set(record.wixProductId, record);
  }

  async getMappingByWixProductId(wixProductId: string): Promise<ProductMappingRecord | null> {
    return this.mappings.get(wixProductId) ?? null;
  }

  async getMappingsByWixProductIds(wixProductIds: string[]): Promise<Map<string, ProductMappingRecord>> {
    const ut = new Map<string, ProductMappingRecord>();
    for (const id of wixProductIds) {
      const m = this.mappings.get(id);
      if (m) ut.set(id, m);
    }
    return ut;
  }

  async saveMappings(records: ProductMappingRecord[]): Promise<{ fel: { wixProductId: string; fel: string }[] }> {
    for (const r of records) this.mappings.set(r.wixProductId, r);
    return { fel: [] };
  }

  async listMappings(): Promise<ProductMappingRecord[]> {
    return [...this.mappings.values()];
  }

  async listMappingFalt<K extends keyof ProductMappingRecord>(
    falt: readonly K[],
    opts: { forsta?: number } = {},
  ): Promise<MappningFalt<K>[]> {
    const rader = [...this.mappings.values()];
    const urval = opts.forsta === undefined ? rader : rader.slice(0, Math.max(0, opts.forsta));
    return urval.map((m) => valjFalt(m, falt));
  }

  async mappningarMedSku(sku: string): Promise<MappningFalt<(typeof SKU_FALT)[number]>[]> {
    return [...this.mappings.values()].filter((m) => harSku(m, sku)).map((m) => valjFalt(m, SKU_FALT));
  }

  async countPendingReview(filter: KoFilter = {}): Promise<number> {
    let antal = 0;
    for (const m of this.mappings.values()) if (arIKon(m) && matcharKoFilter(m, filter)) antal++;
    return antal;
  }

  async listPendingReview({ filter = {}, sort = "date", limit }: KoLasning): Promise<ProductMappingRecord[]> {
    const rader = [...this.mappings.values()]
      .filter((m) => arIKon(m) && matcharKoFilter(m, filter))
      .sort(koOrdning(sort));
    return limit === undefined ? rader : rader.slice(0, Math.max(0, limit));
  }

  async listReviewedNewestFirst(limit: number): Promise<ProductMappingRecord[]> {
    return [...this.mappings.values()].filter(arGranskad).sort(nyastForst).slice(0, Math.max(0, limit));
  }

  async deleteMapping(wixProductId: string): Promise<void> {
    this.mappings.delete(wixProductId);
  }

  async listMappingsMedPrefix(prefix: string): Promise<ProductMappingRecord[]> {
    return [...this.mappings.values()].filter((m) => (m.supplierProductId ?? "").startsWith(prefix));
  }

  async mappningarForLeverantorsId(ids: string[]): Promise<ProductMappingRecord[]> {
    const sokta = new Set(ids);
    return [...this.mappings.values()].filter(
      (m) =>
        sokta.has(m.supplierProductId) ||
        (m.importSparr !== undefined && sokta.has(m.importSparr)) ||
        (m.vevorArtiklar ?? []).some((a) => sokta.has(a)),
    );
  }

  async upsertTask(task: FulfillmentTask): Promise<void> {
    this.tasks.set(task.taskId, task);
  }

  async createTaskIfAbsent(task: FulfillmentTask): Promise<boolean> {
    if (this.tasks.has(task.taskId)) return false;
    this.tasks.set(task.taskId, task);
    return true;
  }

  async listTasks(status?: TaskStatus): Promise<FulfillmentTask[]> {
    const all = [...this.tasks.values()];
    return status ? all.filter((t) => t.status === status) : all;
  }

  async listTasksByOrderId(orderId: string): Promise<FulfillmentTask[]> {
    return [...this.tasks.values()].filter((t) => t.orderId === orderId);
  }

  async getTaskByTrackingNumber(trackingNumber: string): Promise<FulfillmentTask | null> {
    if (!trackingNumber) return null;
    const sökt = trackingNumber.toUpperCase();
    return [...this.tasks.values()].find((t) => t.trackingNumber?.toUpperCase() === sökt) ?? null;
  }

  async setTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
    const task = this.tasks.get(taskId);
    if (task) this.tasks.set(taskId, { ...task, status });
  }

  async updateTask(taskId: string, patch: Partial<FulfillmentTask>): Promise<void> {
    const task = this.tasks.get(taskId);
    if (task) this.tasks.set(taskId, { ...task, ...patch });
  }

  // CAS-lås: synkron get+set är atomiskt inom EN process (ingen await emellan), så
  // detta speglar wix-data-semantiken (ej beställd OCH ej claimad → vinn). I prod är
  // det wix-data:s conditional PATCH som ger atomiciteten mellan processer/instanser.
  async claimTask(taskId: string, token: string): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task || task.aliexpressOrderId || task.claimToken) return false;
    this.tasks.set(taskId, { ...task, claimToken: token });
    return true;
  }

  async releaseTask(taskId: string, token: string): Promise<void> {
    const task = this.tasks.get(taskId);
    if (task && task.claimToken === token) {
      const { claimToken: _drop, ...rest } = task;
      this.tasks.set(taskId, rest);
    }
  }

  // CAS: avbryt bara om varken claimad eller beställd (samma villkor som claimTask).
  // Synkron get+set → atomiskt i en process; speglar wix-data:s conditional PATCH.
  async cancelTaskIfFree(taskId: string): Promise<"applied" | "blocked" | "not-found"> {
    const task = this.tasks.get(taskId);
    if (!task) return "not-found";
    if (task.aliexpressOrderId || task.claimToken) return "blocked";
    this.tasks.set(taskId, { ...task, status: "cancelled" });
    return "applied";
  }

  async appendAudit(entry: AuditEntry): Promise<void> {
    this.audit.push(entry);
  }

  async listAudit(limit = 100): Promise<AuditEntry[]> {
    return this.audit.slice(-limit).reverse();
  }

  async pruneAuditOlderThan(days: number, nowMs = Date.now()): Promise<string> {
    const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
    const before = this.audit.length;
    // Rader med oparsbart `at` behålls med flit: hellre en kvarglömd rad än en
    // raderad som vi inte kunde datera.
    this.audit = this.audit.filter((e) => {
      const t = Date.parse(e.at);
      return Number.isNaN(t) || t >= cutoff;
    });
    return `${before - this.audit.length} rader`;
  }

  async getAliExpressTokens(): Promise<AliExpressTokenRecord | null> {
    return this.aliExpressTokens;
  }

  async saveAliExpressTokens(record: AliExpressTokenRecord): Promise<void> {
    this.aliExpressTokens = record;
  }
}

// Singleton för utveckling (delas mellan route-anrop i samma process).
let singleton: MemoryStore | null = null;
export function getMemoryStore(): MemoryStore {
  if (!singleton) singleton = new MemoryStore();
  return singleton;
}
