// Coffre-fort local de SIS.
//
// Ce module garde l'identité (les 12 mots, les clés), les contacts et les
// salons SUR le téléphone. Rien n'est envoyé nulle part.
//
// Comment c'est rangé, en mots simples :
//   - une clé de coffre est fabriquée par le téléphone et gardée dans le
//     magasin de clés du navigateur (IndexedDB). Elle ne peut pas être lue
//     par du code, seulement utilisée pour ouvrir/fermer ;
//   - le contenu (identité, contacts, salons) est chiffré avec cette clé
//     (AES-GCM, un nonce neuf à chaque écriture) puis rangé dans le stockage
//     local de la page.
//
// Conséquence assumée : sur un même téléphone, l'app s'ouvre sans mot de
// passe. Si le trousseau du navigateur est effacé, le contenu chiffré devient
// illisible : c'est pour cela que la phrase de 12 mots existe.

const RECORD_KEY = "sis_vault_v1";
const FALLBACK_KEY = "sis_vault_cle_v1";
const DB_NAME = "sis-vault";
const DB_STORE = "cles";
const DB_KEY = "appareil";

export const VAULT_VERSION = 1;

export function emptyState() {
  return { version: VAULT_VERSION, identity: null, contacts: [], rooms: [], settings: {} };
}

/* ------------------------------------------------------------------ */
/* Encodage binaire (autonome : ce module n'importe rien)              */
/* ------------------------------------------------------------------ */

function bytesToB64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64ToBytes(text) {
  const padded = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "===".slice((padded.length + 3) % 4));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function randomBytes(n) {
  const out = new Uint8Array(n);
  globalThis.crypto.getRandomValues(out);
  return out;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/* ------------------------------------------------------------------ */
/* Adaptateurs (remplaçables, pour les tests)                          */
/* ------------------------------------------------------------------ */

export function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

export function memoryKeyStore() {
  let current = null;
  return {
    extractable: false,
    get: async () => current,
    set: async (key) => { current = key; },
    delete: async () => { current = null; }
  };
}

function defaultStorage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch (e) {
    return null;
  }
}

function indexedDbAvailable() {
  return typeof indexedDB !== "undefined" && Boolean(indexedDB);
}

function openKeyDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DB_STORE)) {
        request.result.createObjectStore(DB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Magasin de clés indisponible"));
  });
}

function idbKeyStore() {
  const withStore = async (mode, run) => {
    const db = await openKeyDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, mode);
        const store = tx.objectStore(DB_STORE);
        const request = run(store);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  };
  return {
    extractable: false,
    get: () => withStore("readonly", (store) => store.get(DB_KEY)).then((key) => key || null),
    set: (key) => withStore("readwrite", (store) => store.put(key, DB_KEY)),
    delete: () => withStore("readwrite", (store) => store.delete(DB_KEY))
  };
}

// Repli quand IndexedDB n'est pas là : la clé est rangée dans le stockage
// local. Moins solide (un script de la page pourrait la lire), donc
// `info().secure` le signale et l'écran l'affiche.
function storageKeyStore(storage) {
  return {
    extractable: true,
    async get() {
      const raw = storage.getItem(FALLBACK_KEY);
      if (!raw) return null;
      return crypto.subtle.importKey("raw", b64ToBytes(raw), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
    },
    async set(key) {
      const raw = await crypto.subtle.exportKey("raw", key);
      storage.setItem(FALLBACK_KEY, bytesToB64(new Uint8Array(raw)));
    },
    async delete() {
      storage.removeItem(FALLBACK_KEY);
    }
  };
}

/* ------------------------------------------------------------------ */
/* Le coffre                                                           */
/* ------------------------------------------------------------------ */

export function createVault(adapters = {}) {
  const storage = adapters.storage || defaultStorage();
  const subtle = adapters.subtle || (globalThis.crypto && globalThis.crypto.subtle);
  let keyStore = adapters.keyStore || null;
  let resolvedKind = adapters.keyStore ? "fourni" : null;

  async function store() {
    if (keyStore) return keyStore;
    if (indexedDbAvailable()) {
      const candidate = idbKeyStore();
      try {
        await candidate.get();
        keyStore = candidate;
        resolvedKind = "indexeddb";
        return keyStore;
      } catch (e) {
        // IndexedDB disponible mais bloqué (mode privé strict) : repli.
      }
    }
    keyStore = storageKeyStore(storage);
    resolvedKind = "local";
    return keyStore;
  }

  function requireTools() {
    if (!storage) throw new Error("Le stockage du téléphone est indisponible. Ouvre SIS normalement (pas en navigation privée).");
    if (!subtle) throw new Error("Le chiffrement n'est pas disponible ici. Mets à jour ton navigateur ou ton app SIS.");
  }

  // Fabrique la clé de l'appareil une seule fois, même si deux onglets
  // l'ouvrent au même instant : sans ce verrou, le second écraserait la clé
  // du premier et le contenu déjà chiffré deviendrait illisible.
  async function deviceKey() {
    const ks = await store();
    const existing = await ks.get();
    if (existing) return existing;

    const create = async () => {
      const again = await ks.get();
      if (again) return again;
      const key = await subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        Boolean(ks.extractable),
        ["encrypt", "decrypt"]
      );
      await ks.set(key);
      // On relit : si un autre onglet a gagné la course, sa clé est la bonne.
      return (await ks.get()) || key;
    };

    if (navigator && navigator.locks && typeof navigator.locks.request === "function") {
      return navigator.locks.request("sis-vault-key", create);
    }
    return create();
  }

  function readRecord() {
    if (!storage) return null;
    try {
      const raw = storage.getItem(RECORD_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  async function loadState() {
    const record = readRecord();
    if (!record) return emptyState();
    requireTools();
    const key = await deviceKey();
    let plain;
    try {
      plain = await subtle.decrypt(
        { name: "AES-GCM", iv: b64ToBytes(record.iv) },
        key,
        b64ToBytes(record.data)
      );
    } catch (e) {
      throw new Error("Le coffre ne s'ouvre plus sur cet appareil. Utilise tes 12 mots pour retrouver ton identité.");
    }
    const parsed = JSON.parse(decoder.decode(plain));
    return normalizeState(parsed);
  }

  async function saveState(state) {
    requireTools();
    const key = await deviceKey();
    const iv = randomBytes(12);
    const payload = encoder.encode(JSON.stringify(normalizeState(state)));
    const cipher = await subtle.encrypt({ name: "AES-GCM", iv }, key, payload);
    storage.setItem(RECORD_KEY, JSON.stringify({
      v: VAULT_VERSION,
      iv: bytesToB64(iv),
      data: bytesToB64(new Uint8Array(cipher)),
      savedAt: Date.now()
    }));
    return true;
  }

  // Lit, modifie, réécrit. La fonction reçoit une copie de l'état.
  async function update(mutator) {
    const state = await loadState();
    const next = await mutator(state);
    await saveState(next || state);
    return next || state;
  }

  async function clear() {
    if (storage) storage.removeItem(RECORD_KEY);
    try {
      const ks = await store();
      await ks.delete();
    } catch (e) {
      // clé déjà absente : rien à faire
    }
  }

  function has() {
    return Boolean(readRecord());
  }

  function info() {
    const record = readRecord();
    return {
      hasVault: Boolean(record),
      savedAt: record && Number.isFinite(record.savedAt) ? record.savedAt : null,
      secure: resolvedKind !== "local"
    };
  }

  return { loadState, saveState, update, clear, has, info, storageKind: () => resolvedKind };
}

function normalizeState(input) {
  const base = emptyState();
  if (!input || typeof input !== "object") return base;
  return {
    version: VAULT_VERSION,
    identity: input.identity && typeof input.identity === "object" ? input.identity : null,
    contacts: Array.isArray(input.contacts) ? input.contacts.filter((c) => c && c.pseudo) : [],
    rooms: Array.isArray(input.rooms) ? input.rooms.filter((r) => r && r.id && r.key) : [],
    settings: input.settings && typeof input.settings === "object" ? input.settings : {}
  };
}

// Un coffre par page : les écrans se partagent le même objet.
let shared = null;
export function openVault(adapters) {
  if (!shared || adapters) shared = createVault(adapters);
  return shared;
}

/* ------------------------------------------------------------------ */
/* Aides sur l'état : contacts et salons                               */
/* ------------------------------------------------------------------ */

export function addContact(state, contact) {
  const pseudo = String(contact && contact.pseudo || "").toLowerCase();
  if (!pseudo) throw new Error("Contact sans pseudo");
  const others = state.contacts.filter((c) => c.pseudo !== pseudo);
  return {
    ...state,
    contacts: [...others, { ...contact, pseudo, addedAt: contact.addedAt || new Date().toISOString() }]
  };
}

export function removeContact(state, pseudo) {
  const target = String(pseudo || "").toLowerCase();
  return { ...state, contacts: state.contacts.filter((c) => c.pseudo !== target) };
}

export function findContact(state, pseudo) {
  const target = String(pseudo || "").toLowerCase();
  return state.contacts.find((c) => c.pseudo === target) || null;
}

export function upsertRoom(state, room) {
  if (!room || !room.id) throw new Error("Salon invalide");
  const others = state.rooms.filter((r) => r.id !== room.id);
  return { ...state, rooms: [...others, room] };
}

export function removeRoom(state, id) {
  return { ...state, rooms: state.rooms.filter((r) => r.id !== id) };
}

export function findRoom(state, id) {
  return state.rooms.find((r) => r.id === id) || null;
}
