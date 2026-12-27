import {
  BRAND_PRESETS,
  CURRENT_BRAND_GUIDELINE_VERSION,
  DEFAULT_BRAND_CONFIG,
  applyBrandPreset,
  type AssetRecord,
  type BrandConfig,
  type ProjectRecord,
} from '@/types/studio';

const DB_NAME = 'campus-content-studio-db';
const DB_VERSION = 1;

const STORE_PROJECTS = 'projects';
const STORE_BRAND = 'brand';
const STORE_ASSETS = 'assets';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const store = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_BRAND)) {
        db.createObjectStore(STORE_BRAND, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        const store = db.createObjectStore(STORE_ASSETS, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Gagal membuka IndexedDB'));
    };
  });

  return dbPromise;
}

function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = operation(store);

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Operasi IndexedDB gagal'));
      })
  );
}

// --- PROJECTS ---

export async function listProjects(): Promise<ProjectRecord[]> {
  const all = await runTransaction<ProjectRecord[]>(STORE_PROJECTS, 'readonly', (store) =>
    store.getAll()
  );
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<ProjectRecord | undefined> {
  return runTransaction<ProjectRecord | undefined>(STORE_PROJECTS, 'readonly', (store) =>
    store.get(id)
  );
}

export async function saveProject(project: ProjectRecord): Promise<ProjectRecord> {
  const toSave: ProjectRecord = {
    ...project,
    updatedAt: Date.now(),
    autosaveState: 'saved',
  };
  await runTransaction(STORE_PROJECTS, 'readwrite', (store) => store.put(toSave));
  return toSave;
}

export async function deleteProject(id: string): Promise<void> {
  await runTransaction(STORE_PROJECTS, 'readwrite', (store) => store.delete(id));
}

// --- BRAND ---

export async function getBrandConfig(): Promise<BrandConfig> {
  const existing = await runTransaction<BrandConfig | undefined>(
    STORE_BRAND,
    'readonly',
    (store) => store.get('default')
  );
  if (existing) {
    // Sync outdated cached BrandConfig to UBSI Surakarta 2026 Guideline
    // while preserving any uploaded custom logos
    if ((existing.guidelineVersion ?? 0) < CURRENT_BRAND_GUIDELINE_VERSION) {
      const upgraded: BrandConfig = {
        ...DEFAULT_BRAND_CONFIG,
        logoAssetId: existing.logoAssetId ?? null,
        accreditationLogoAssetId: existing.accreditationLogoAssetId ?? null,
        taglineLogoAssetId: existing.taglineLogoAssetId ?? null,
        guidelineVersion: CURRENT_BRAND_GUIDELINE_VERSION,
        updatedAt: Date.now(),
      };
      await saveBrandConfig(upgraded);
      return upgraded;
    }

    // Migrate old UBSI Surakarta default WhatsApp number (0813-8555-0851 -> 085799203851)
    if (existing.shortName === 'UBSI' && existing.whatsapp === '0813-8555-0851') {
      const migrated: BrandConfig = {
        ...DEFAULT_BRAND_CONFIG,
        ...existing,
        whatsapp: DEFAULT_BRAND_CONFIG.whatsapp,
        updatedAt: Date.now(),
      };
      await saveBrandConfig(migrated);
      return migrated;
    }

    // Sync older Joyo Alkes / CumanGitu.com saved presets to exact logo-matched colors & public logos
    if (
      existing.shortName === 'JOYO' &&
      existing.primaryColor.toUpperCase() === '#0062B3' &&
      !existing.defaultLogoUrl
    ) {
      const joyoPreset = BRAND_PRESETS.find((p) => p.id === 'joyo-alkes');
      if (joyoPreset) {
        const migrated = applyBrandPreset(joyoPreset, existing);
        await saveBrandConfig(migrated);
        return migrated;
      }
    }
    if (
      existing.shortName === 'CGCOM' &&
      existing.primaryColor.toUpperCase() === '#FFC800' &&
      !existing.defaultLogoUrl
    ) {
      const cgPreset = BRAND_PRESETS.find((p) => p.id === 'cumangitucom');
      if (cgPreset) {
        const migrated = applyBrandPreset(cgPreset, existing);
        await saveBrandConfig(migrated);
        return migrated;
      }
    }

    return { ...DEFAULT_BRAND_CONFIG, ...existing };
  }
  await saveBrandConfig(DEFAULT_BRAND_CONFIG);
  return { ...DEFAULT_BRAND_CONFIG };
}

export async function saveBrandConfig(config: BrandConfig): Promise<BrandConfig> {
  const toSave: BrandConfig = {
    ...config,
    id: 'default',
    updatedAt: Date.now(),
  };
  await runTransaction(STORE_BRAND, 'readwrite', (store) => store.put(toSave));
  return toSave;
}

// --- ASSETS (Blob Storage — Zero Base64 Bloat) ---

export async function saveAsset(asset: AssetRecord): Promise<AssetRecord> {
  await runTransaction(STORE_ASSETS, 'readwrite', (store) => store.put(asset));
  return asset;
}

export async function getAsset(id: string): Promise<AssetRecord | undefined> {
  return runTransaction<AssetRecord | undefined>(STORE_ASSETS, 'readonly', (store) =>
    store.get(id)
  );
}

export async function deleteAsset(id: string): Promise<void> {
  await runTransaction(STORE_ASSETS, 'readwrite', (store) => store.delete(id));
}

export async function listAssets(): Promise<AssetRecord[]> {
  const all = await runTransaction<AssetRecord[]>(STORE_ASSETS, 'readonly', (store) =>
    store.getAll()
  );
  return all.sort((a, b) => b.createdAt - a.createdAt);
}
