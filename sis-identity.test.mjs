import test from "node:test";
import assert from "node:assert/strict";

import {
  WORDS,
  PHRASE_LENGTH,
  createIdentity,
  identityFromPhrase,
  identityFromSeed,
  identityFromShares,
  phraseOf,
  seedFromPhrase,
  phraseFromSeed,
  checkPhrase,
  verificationCodeFromKeys,
  signBytes,
  verifyBytes,
  sharedSecret,
  contactLink,
  parseContactLink,
  isContactLink,
  createRoom,
  rotateRoomKey,
  roomInviteLink,
  parseRoomLink,
  signRoomInvite,
  verifyRoomInvite,
  createShortCode,
  matchesShortCode,
  splitSecret,
  combineShares,
  fromBase64Url,
  PUBLIC_ORIGIN,
  storyLink,
  pseudoFromInput
} from "./sis-identity.js";

test("la liste de mots contient 256 mots uniques", () => {
  assert.equal(WORDS.length, 256);
  assert.equal(new Set(WORDS).size, 256);
  for (const word of WORDS) assert.match(word, /^[a-z]+$/);
});

test("la phrase fait 12 mots et se relit dans les deux sens", () => {
  const seed = new Uint8Array(12).map((_, i) => (i * 21) % 256);
  const phrase = phraseFromSeed(seed);
  assert.equal(phrase.length, PHRASE_LENGTH);
  assert.deepEqual([...seedFromPhrase(phrase)], [...seed]);
  assert.deepEqual([...seedFromPhrase(phrase.join(" ").toUpperCase())], [...seed]);
});

test("un mot inconnu est signalé", () => {
  assert.throws(() => seedFromPhrase("arbre fleur"), /12 mots/);
  const bad = [...phraseFromSeed(new Uint8Array(12))];
  bad[3] = "zzzz";
  assert.throws(() => seedFromPhrase(bad), /Mot inconnu/);
});

test("la vérification mot par mot guide la saisie", () => {
  const result = checkPhrase("arbre fleur zzzz");
  assert.equal(result[0].valid, true);
  assert.equal(result[2].valid, false);
});

test("même graine = mêmes clés", () => {
  const seed = new Uint8Array(12).fill(7);
  const a = identityFromSeed(seed, "awa_cotonou");
  const b = identityFromSeed(seed, "awa_cotonou");
  assert.equal(a.edPub, b.edPub);
  assert.equal(a.xPub, b.xPub);
  assert.equal(a.verificationCode, b.verificationCode);
});

test("graines différentes = clés différentes", () => {
  const a = identityFromSeed(new Uint8Array(12).fill(1), "awa");
  const b = identityFromSeed(new Uint8Array(12).fill(2), "awa");
  assert.notEqual(a.edPub, b.edPub);
  assert.notEqual(a.verificationCode, b.verificationCode);
});

test("le pseudo est normalisé et validé", () => {
  const id = createIdentity("Awa_Cotonou");
  assert.equal(id.pseudo, "awa_cotonou");
  assert.throws(() => createIdentity("ab"), /Pseudo invalide/);
  assert.throws(() => createIdentity("a b c"), /Pseudo invalide/);
});

test("récupération par les 12 mots", () => {
  const created = createIdentity("kofi_calavi");
  const phrase = phraseOf(created);
  const restored = identityFromPhrase(phrase, "kofi_calavi");
  assert.equal(restored.edPub, created.edPub);
  assert.equal(restored.xPub, created.xPub);
  assert.equal(restored.verificationCode, created.verificationCode);
});

test("signature vérifiée, altération détectée", () => {
  const id = createIdentity("awa_cotonou");
  const sig = signBytes(id, "bonjour kofi");
  assert.equal(verifyBytes(id.edPub, "bonjour kofi", sig), true);
  assert.equal(verifyBytes(id.edPub, "bonjour kofy", sig), false);

  const other = createIdentity("autre_personne");
  assert.equal(verifyBytes(other.edPub, "bonjour kofi", sig), false);
});

test("le secret partagé est identique des deux côtés", () => {
  const awa = createIdentity("awa_cotonou");
  const kofi = createIdentity("kofi_calavi");
  const s1 = sharedSecret(awa, kofi.xPub);
  const s2 = sharedSecret(kofi, awa.xPub);
  assert.equal(s1, s2);
  assert.notEqual(s1, sharedSecret(awa, createIdentity("tiers_x").xPub));
});

test("le code de vérification tient en 4 groupes de 4", () => {
  const id = createIdentity("awa_cotonou");
  assert.match(id.verificationCode, /^[0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4}$/);
  assert.equal(
    id.verificationCode,
    verificationCodeFromKeys(fromBase64Url(id.edPub), fromBase64Url(id.xPub))
  );
});

test("lien de contact : tout reste dans le fragment", () => {
  const id = createIdentity("awa_cotonou");
  const link = contactLink(id);
  assert.ok(link.includes("#i="));
  assert.ok(link.includes("n=awa_cotonou"));
  assert.equal(link.split("#")[0], "https://sis.app/");

  const parsed = parseContactLink(link);
  assert.equal(parsed.pseudo, "awa_cotonou");
  assert.equal(parsed.xPub, id.xPub);
  assert.equal(parsed.edPub, id.edPub);
  assert.equal(parsed.verificationCode, id.verificationCode);
  assert.equal(isContactLink(link), true);
  assert.equal(isContactLink("sis.app/#j=abc&k=def"), false);
});

test("salon : lien, changement de serrure", () => {
  const room = createRoom("Famille");
  const link = roomInviteLink(room);
  const parsed = parseRoomLink(link);
  assert.equal(parsed.id, room.id);
  assert.equal(parsed.key, room.key);

  const { room: rotated, previousKey } = rotateRoomKey(room);
  assert.equal(previousKey, room.key);
  assert.notEqual(rotated.key, room.key);
  assert.notEqual(rotated.id, room.id);
  assert.equal(rotated.name, "Famille");
});

test("invitation de salon signée et infalsifiable", () => {
  const awa = createIdentity("awa_cotonou");
  const room = createRoom("Famille");
  const invite = signRoomInvite(awa, room);
  assert.equal(verifyRoomInvite(invite), true);

  const tampered = { ...invite, payload: { ...invite.payload, k: "autrecle" } };
  assert.equal(verifyRoomInvite(tampered), false);
});

test("code court à 6 chiffres : valide puis expiré", () => {
  const now = 1_700_000_000_000;
  const { code, hash, expiresAt } = createShortCode(now);
  assert.match(code, /^\d{6}$/);
  assert.equal(matchesShortCode(code, hash, expiresAt, now), true);
  assert.equal(matchesShortCode("000000", hash, expiresAt, now), false);
  assert.equal(matchesShortCode(code, hash, expiresAt, now + 6 * 60 * 1000), false);
});

test("partage 2 sur 3 : toutes les paires reconstruisent le secret", () => {
  const secret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const shares = splitSecret(secret, 2, 3);
  assert.equal(shares.length, 3);

  const pairs = [
    [shares[0], shares[1]],
    [shares[0], shares[2]],
    [shares[1], shares[2]]
  ];
  for (const pair of pairs) {
    assert.deepEqual([...combineShares(pair)], [...secret]);
  }
  // Une seule part ne suffit pas : la reconstruction est refusée.
  assert.throws(() => combineShares([shares[0]]), /au moins 2 parts/);
});

test("récupération par 2 amis sur 3", () => {
  const awa = createIdentity("awa_cotonou");
  const shares = splitSecret(fromBase64Url(awa.seed), 2, 3);
  const restored = identityFromShares([shares[0], shares[2]], "awa_cotonou");
  assert.equal(restored.edPub, awa.edPub);
  assert.equal(restored.verificationCode, awa.verificationCode);
});

test("le lien de story ne contient que le pseudo", () => {
  assert.equal(storyLink("gandxo"), `${PUBLIC_ORIGIN}/?to=gandxo`);
  assert.equal(storyLink("@Gandxo"), `${PUBLIC_ORIGIN}/?to=gandxo`);
  assert.equal(storyLink("gandxo", "https://sis.app/"), "https://sis.app/?to=gandxo");
  assert.throws(() => storyLink("vent.doux"), /Pseudo invalide/);
});

test("on peut coller un lien complet à la place du pseudo", () => {
  assert.equal(pseudoFromInput("gandxo"), "gandxo");
  assert.equal(pseudoFromInput("  @Gandxo "), "gandxo");
  assert.equal(pseudoFromInput(`${PUBLIC_ORIGIN}/?to=gandxo`), "gandxo");
  assert.equal(pseudoFromInput("https://exemple.test/?user=Awa_Cotonou#x"), "awa_cotonou");
  assert.equal(pseudoFromInput("https://exemple.test/to/vent_doux"), "vent_doux");
  assert.equal(pseudoFromInput("https://sis.app/?to=@gandxo"), "gandxo");
});

test("une entrée sans pseudo valide ne passe pas", () => {
  assert.equal(pseudoFromInput(""), "");
  assert.equal(pseudoFromInput("ab"), "");
  assert.equal(pseudoFromInput("vent.doux"), "");
  assert.equal(pseudoFromInput("sis.app/#i=abc&e=def&n=gandxo"), "");
  assert.equal(pseudoFromInput("https://exemple.test/?to="), "");
  assert.equal(pseudoFromInput("https://exemple.test/?to=" + "x".repeat(21)), "");
});
