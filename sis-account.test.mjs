import test from "node:test";
import assert from "node:assert/strict";

import { purgeAccountForReregister, isAccountPseudo } from "./sis-account.js";

// Faux Firestore : note l'ordre exact des opérations.
function fakeApi({ failOn = "" } = {}) {
  const calls = [];
  return {
    calls,
    async deleteUserDoc(uid) {
      calls.push("user:" + uid);
      if (failOn === "user") throw new Error("réseau");
    },
    async deletePseudoDocs(pseudo) {
      calls.push("pseudo:" + pseudo);
      if (failOn === "pseudo") throw new Error("règles");
    },
    async deleteMessagesTo(pseudo) {
      calls.push("messages:" + pseudo);
    }
  };
}

test("le compte de la base est supprimé avant les entrées publiques", async () => {
  const api = fakeApi();
  const report = await purgeAccountForReregister(
    "uid-1",
    { pseudo: "gandxo", legacyPseudo: "ancien_pseudo" },
    api
  );

  assert.deepEqual(api.calls, ["user:uid-1", "pseudo:gandxo", "pseudo:ancien_pseudo"]);
  assert.equal(report.account, true);
  assert.deepEqual(report.pseudos, ["gandxo", "ancien_pseudo"]);
  assert.equal(report.ok, true);
  assert.equal(report.messages, false);
});

test("un pseudo identique n'est supprimé qu'une fois", async () => {
  const api = fakeApi();
  const report = await purgeAccountForReregister(
    "uid-2",
    { pseudo: "@Gandxo", legacyPseudo: "gandxo" },
    api
  );
  assert.deepEqual(api.calls, ["user:uid-2", "pseudo:gandxo"]);
  assert.deepEqual(report.pseudos, ["gandxo"]);
});

test("les messages reçus ne sont pas touchés par défaut", async () => {
  const api = fakeApi();
  await purgeAccountForReregister("uid-3", { pseudo: "gandxo" }, api);
  assert.equal(api.calls.some((c) => c.startsWith("messages:")), false);

  const api2 = fakeApi();
  const report = await purgeAccountForReregister(
    "uid-3",
    { pseudo: "gandxo", removeMessages: true },
    api2
  );
  assert.equal(report.messages, true);
  assert.deepEqual(api2.calls, ["user:uid-3", "pseudo:gandxo", "messages:gandxo"]);
});

test("un échec n'empêche pas le reste et reste visible", async () => {
  const api = fakeApi({ failOn: "user" });
  const report = await purgeAccountForReregister("uid-4", { pseudo: "gandxo" }, api);

  assert.equal(report.account, false);
  assert.deepEqual(report.pseudos, ["gandxo"]);
  assert.equal(report.errors.length, 1);
  assert.equal(report.errors[0].step, "account");
  assert.equal(report.ok, false);
});

test("les garde-fous refusent une reprise incomplète", async () => {
  await assert.rejects(() => purgeAccountForReregister("", { pseudo: "x" }, fakeApi()), /uid manquant/);
  await assert.rejects(() => purgeAccountForReregister("uid-5", {}, {}), /api\.deleteUserDoc/);
});

test("le pseudo de compte suit la règle de l'annuaire", () => {
  assert.equal(isAccountPseudo("gandxo"), true);
  assert.equal(isAccountPseudo("@gandxo"), true);
  assert.equal(isAccountPseudo("vent.doux"), false);
  assert.equal(isAccountPseudo("ab"), false);
  assert.equal(isAccountPseudo("x".repeat(21)), false);
});
