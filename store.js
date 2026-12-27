import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'visits.json');
const MAX_RECORDS = 200;

const DEFAULT_STATE = {
  totalVisits: 0,
  totalNotes: 0,
  uniqueVisitors: [],
  records: [],
};

/**
 * Storage adapter interface.
 * Currently uses a local JSON file (`data/visits.json`) for zero-dependency local & initial Cloud Run testing.
 *
 * NOTE for Cloud Run (Starter Tier):
 * Local disk storage inside a container is ephemeral and resets when the instance scales to zero.
 * In Antigravity Remote Agents, ask the agent to swap this adapter in `store.js` to Cloud Firestore
 * while keeping the exported functions (`getSummary`, `recordEntry`, `clearEntries`, `getStorageInfo`).
 */
let writeQueue = Promise.resolve();
let stateCache = null;

async function ensureLoaded() {
  if (stateCache) return stateCache;
  try {
    const raw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    stateCache = {
      totalVisits: Number(parsed.totalVisits) || 0,
      totalNotes: Number(parsed.totalNotes) || 0,
      uniqueVisitors: Array.isArray(parsed.uniqueVisitors) ? parsed.uniqueVisitors.slice(-500) : [],
      records: Array.isArray(parsed.records) ? parsed.records.slice(0, MAX_RECORDS) : [],
    };
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('[store] Failed to load data file, starting fresh:', err.message);
    }
    stateCache = {
      totalVisits: DEFAULT_STATE.totalVisits,
      totalNotes: DEFAULT_STATE.totalNotes,
      uniqueVisitors: [],
      records: [],
    };
  }
  return stateCache;
}

async function persist(state) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function enqueue(fn) {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

export function getStorageInfo() {
  return {
    type: process.env.K_SERVICE ? 'local-json-ephemeral' : 'local-json',
    label: process.env.K_SERVICE
      ? '本地 JSON（Cloud Run 临时存储，冷启动会重置）'
      : '本地 JSON 文件（data/visits.json）',
    persistentAcrossColdStarts: false,
    environment: process.env.K_SERVICE ? 'cloud-run' : 'local',
    cloudService: process.env.K_SERVICE || null,
  };
}

export async function recordEntry(entry) {
  return enqueue(async () => {
    const state = await ensureLoaded();

    if (entry.type === 'note') {
      state.totalNotes += 1;
    } else {
      state.totalVisits += 1;
    }

    if (entry.visitorTag && !state.uniqueVisitors.includes(entry.visitorTag)) {
      state.uniqueVisitors.push(entry.visitorTag);
      if (state.uniqueVisitors.length > 500) {
        state.uniqueVisitors = state.uniqueVisitors.slice(-500);
      }
    }

    state.records.unshift(entry);
    if (state.records.length > MAX_RECORDS) {
      state.records = state.records.slice(0, MAX_RECORDS);
    }

    await persist(state);
    return buildSummary(state, entry);
  });
}

export async function getSummary() {
  const state = await ensureLoaded();
  return buildSummary(state);
}

export async function clearEntries() {
  return enqueue(async () => {
    stateCache = {
      totalVisits: 0,
      totalNotes: 0,
      uniqueVisitors: [],
      records: [],
    };
    await persist(stateCache);
    return buildSummary(stateCache);
  });
}

function buildSummary(state, latestEntry = null) {
  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const recent24hVisits = state.records.filter(
    (r) => r.type !== 'note' && now - Date.parse(r.timestamp) <= oneDayMs
  ).length;

  return {
    stats: {
      totalVisits: state.totalVisits,
      totalNotes: state.totalNotes,
      uniqueVisitors: state.uniqueVisitors.length,
      recent24hVisits,
      storedRecords: state.records.length,
    },
    storage: getStorageInfo(),
    latestEntry,
    records: state.records.slice(0, 50),
    serverTime: new Date().toISOString(),
  };
}
