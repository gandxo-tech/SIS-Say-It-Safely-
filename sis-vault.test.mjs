import test from "node:test";
import assert from "node:assert/strict";

import {
  createVault,
  memoryStorage,
  memoryKeyStore,
  emptyState,
  addContact,
  removeContact,
  findContact,
  upsertRoom,
  removeRoom,
  findRoom
} from "./sis-vault.js";

function makeVault(overrides = {}) {
  return createVault({
    storage: memoryStorage(),
    keyStore: memoryKeyStore(),
    ...overrides
  });
}

const identity = {
  version: 1,
  pseudo: "vent_doux",
  seed: "AAAA",
  edPriv: "priv",
  edPub: "pub",
  xPriv: "xpriv",
  xPub: "xpub",
  verificationCode: "1111 2222 3333 4444",
  createdAt: "2026-01-01T00:00:00.000Z"
};

test("un coffre vide renvoie un état vide", async () => {
  const vault = makeVault();
  const state = await vault.loadState();
  assert.deepEqual(state, emptyState());
  assert.equal(vault.has(), false);
});

test("l'identité est enregistrée puis relue", async () => {
  const vault = makeVault();
  await vault.saveState({ ...emptyState(), identity });
  const state = await vault.loadState();
  assert.equal(state.identity.pseudo, "vent_doux");
  assert.equal(state.identity.verificationCode, identity.verificationCode);
  assert.equal(vault.has(), true);
});

test("le contenu rangé ne laisse pas le pseudo en clair", async () => {
  const storage = memoryStorage();
  const vault = makeVault({ storage });
  await vault.saveState({ ...emptyState(), identity });
  const raw = storage.getItem("sis_vault_v1");
  assert.ok(raw, "un enregistrement doit exister");
  assert.equal(raw.includes("vent_doux"), false);
  assert.equal(raw.includes(identity.verificationCode), false);
});

test("chaque écriture utilise un nonce différent", async () => {
  const storage = memoryStorage();
  const vault = makeVault({ storage });
  await vault.saveState({ ...emptyState(), identity });
  const first = JSON.parse(storage.getItem("sis_vault_v1"));
  await vault.saveState({ ...emptyState(), identity });
  const second = JSON.parse(storage.getItem("sis_vault_v1"));
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.data, second.data);
});

test("une clé perdue rend le coffre illisible avec un message clair", async () => {
  const storage = memoryStorage();
  const first = makeVault({ storage });
  await first.saveState({ ...emptyState(), identity });

  const second = createVault({ storage, keyStore: memoryKeyStore() });
  await assert.rejects(() => second.loadState(), /12 mots/);
});

test("update modifie l'état sans le perdre", async () => {
  const vault = makeVault();
  await vault.saveState({ ...emptyState(), identity });
  await vault.update((state) => ({ ...state, settings: { theme: "sombre" } }));
  const state = await vault.loadState();
  assert.equal(state.settings.theme, "sombre");
  assert.equal(state.identity.pseudo, "vent_doux");
});

test("clear efface le contenu et la clé", async () => {
  const vault = makeVault();
  await vault.saveState({ ...emptyState(), identity });
  await vault.clear();
  assert.equal(vault.has(), false);
  const state = await vault.loadState();
  assert.equal(state.identity, null);
});

test("info indique la date d'enregistrement", async () => {
  const vault = makeVault();
  await vault.saveState({ ...emptyState(), identity });
  const info = vault.info();
  assert.equal(info.hasVault, true);
  assert.ok(Number.isFinite(info.savedAt));
  assert.equal(info.secure, true);
});

test("les contacts s'ajoutent, se remplacent et se retirent", () => {
  let state = emptyState();
  state = addContact(state, { pseudo: "Fatou", xPub: "a", edPub: "b" });
  state = addContact(state, { pseudo: "fatou", xPub: "c", edPub: "d" });
  assert.equal(state.contacts.length, 1);
  assert.equal(findContact(state, "FATOU").xPub, "c");

  state = addContact(state, { pseudo: "kofi", xPub: "e", edPub: "f" });
  assert.equal(state.contacts.length, 2);

  state = removeContact(state, "fatou");
  assert.equal(state.contacts.length, 1);
  assert.equal(findContact(state, "fatou"), null);
});

test("les salons s'ajoutent, se remplacent et se retirent", () => {
  const room = { id: "r1", key: "k1", name: "Fac" };
  let state = upsertRoom(emptyState(), room);
  state = upsertRoom(state, { ...room, name: "Fac 2" });
  assert.equal(state.rooms.length, 1);
  assert.equal(findRoom(state, "r1").name, "Fac 2");

  state = upsertRoom(state, { id: "r2", key: "k2", name: "Famille" });
  assert.equal(state.rooms.length, 2);

  state = removeRoom(state, "r1");
  assert.equal(state.rooms.length, 1);
  assert.equal(findRoom(state, "r1"), null);
});

test("un état corrompu est nettoyé au chargement", async () => {
  const vault = makeVault();
  await vault.saveState({ version: 1, identity, contacts: "pas un tableau", rooms: [null], settings: null });
  const state = await vault.loadState();
  assert.deepEqual(state.contacts, []);
  assert.deepEqual(state.rooms, []);
  assert.deepEqual(state.settings, {});
});
