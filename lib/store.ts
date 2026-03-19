import fs from "fs/promises";
import path from "path";
import { logger } from "./logger";

const DATA_DIR = path.join(process.cwd(), ".data");

async function ensureDataDir(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (err) {
    logger.error("Failed to create data directory", { error: String(err) });
    throw err;
  }
}

function collectionPath(collection: string): string {
  return path.join(DATA_DIR, `${collection}.json`);
}

export async function loadCollection<T>(collection: string): Promise<T[]> {
  await ensureDataDir();
  const filePath = collectionPath(collection);

  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as T[];
  } catch {
    return [];
  }
}

export async function saveCollection<T>(collection: string, items: T[]): Promise<void> {
  await ensureDataDir();
  const filePath = collectionPath(collection);
  await fs.writeFile(filePath, JSON.stringify(items, null, 2), "utf-8");
}

export async function appendToCollection<T>(collection: string, item: T): Promise<void> {
  const items = await loadCollection<T>(collection);
  items.push(item);
  await saveCollection(collection, items);
}

export async function updateInCollection<T extends { id: string }>(
  collection: string,
  id: string,
  updater: (item: T) => T,
): Promise<T | null> {
  const items = await loadCollection<T>(collection);
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  items[index] = updater(items[index]);
  await saveCollection(collection, items);
  return items[index];
}
