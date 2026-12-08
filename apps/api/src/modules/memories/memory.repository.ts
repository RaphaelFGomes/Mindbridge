import { and, asc, count, eq, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { memories, type MemoryRow, type NewMemoryRow } from '../../db/schema.js';
import type {
  ListMemoriesQuery,
  MemoryIndexQuery,
  MemorySummaryRow,
  UpdateMemoryBody,
} from './memory.schemas.js';

/** By name, then global before project memories, then id: stable across pages. */
const ORDER = [asc(memories.name), sql`${memories.project} asc nulls first`, asc(memories.id)];

/** The index's columns: the content stays in the database. */
const SUMMARY = {
  id: memories.id,
  project: memories.project,
  type: memories.type,
  name: memories.name,
  description: memories.description,
  updatedAt: memories.updatedAt,
};

/** Which memories a listing or the index covers: a project (with or without the global ones), a type. */
function visible(query: ListMemoriesQuery | MemoryIndexQuery): SQL | undefined {
  const conditions: (SQL | undefined)[] = [];
  if (query.project !== undefined) {
    const inProject = eq(memories.project, query.project);
    conditions.push(query.includeGlobal ? or(inProject, isNull(memories.project)) : inProject);
  }
  if (query.type !== undefined) {
    conditions.push(eq(memories.type, query.type));
  }
  return and(...conditions);
}

export class MemoryRepository {
  constructor(private readonly db: Database) {}

  async create(input: NewMemoryRow): Promise<MemoryRow> {
    const [row] = await this.db.insert(memories).values(input).returning();
    if (!row) throw new Error('Insert returned no row');
    return row;
  }

  async findById(id: string): Promise<MemoryRow | null> {
    const [row] = await this.db.select().from(memories).where(eq(memories.id, id));
    return row ?? null;
  }

  async list(query: ListMemoriesQuery): Promise<{ items: MemoryRow[]; total: number }> {
    const where = visible(query);
    const [items, total] = await Promise.all([
      this.db
        .select()
        .from(memories)
        .where(where)
        .orderBy(...ORDER)
        .limit(query.limit)
        .offset(query.offset),
      this.count(where),
    ]);
    return { items, total };
  }

  /** The same memories as `list`, without their content. */
  async index(query: MemoryIndexQuery): Promise<{ items: MemorySummaryRow[]; total: number }> {
    const where = visible(query);
    const [items, total] = await Promise.all([
      this.db
        .select(SUMMARY)
        .from(memories)
        .where(where)
        .orderBy(...ORDER)
        .limit(query.limit)
        .offset(query.offset),
      this.count(where),
    ]);
    return { items, total };
  }

  private async count(where: SQL | undefined): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(memories).where(where);
    return row?.total ?? 0;
  }

  async update(id: string, patch: UpdateMemoryBody): Promise<MemoryRow | null> {
    const [row] = await this.db.update(memories).set(patch).where(eq(memories.id, id)).returning();
    return row ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(memories)
      .where(eq(memories.id, id))
      .returning({ id: memories.id });
    return deleted.length > 0;
  }
}
