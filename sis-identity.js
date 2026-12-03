// Cœur du Lot 1 de SIS : identité anonyme.
//
// Une identité = un pseudo + une paire de clés dérivée de 12 mots.
// Aucune adresse email, aucun numéro, aucun identifiant d'appareil.
// Tout est calculé localement : ces fonctions ne font AUCUNE requête réseau.
//
// Les clés privées ne doivent jamais sortir du téléphone en clair ; ce module
// se contente de les produire et de les rendre à l'appelant, qui les confie au
// coffre-fort (voir sis-vault.js).
import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { sha256 } from "@noble/hashes/sha2.js";

export const IDENTITY_VERSION = 1;

// 256 mots sans accents ni espaces : faciles à recopier sur un papier.
// Chaque mot vaut 8 bits, donc 12 mots = 96 bits d'aléa, largement suffisant
// pour dériver des clés (l'attaque par force brute reste hors de portée).
export const WORDS = [
  // nature
  "arbre", "fleur", "riviere", "montagne", "sable", "plage", "vent", "pluie",
  "soleil", "lune", "etoile", "nuage", "orage", "neige", "foret", "colline",
  // mer
  "ocean", "vague", "port", "bateau", "poisson", "crabe", "coquillage", "sel",
  "ecume", "marais", "source", "cascade", "lac", "ile", "phare", "ancre",
  // animaux
  "chat", "chien", "oiseau", "lion", "tigre", "elephant", "singe", "chevre",
  "mouton", "cheval", "poule", "canard", "serpent", "tortue", "lapin", "fourmi",
  // maison
  "maison", "porte", "fenetre", "toit", "mur", "table", "chaise", "lit",
  "coussin", "lampe", "miroir", "tapis", "cle", "serrure", "placard", "escalier",
  // cuisine
  "pain", "riz", "mais", "haricot", "tomate", "oignon", "piment", "poivre",
  "huile", "sucre", "miel", "cafe", "the", "lait", "tasse", "assiette",
  // objets
  "cuillere", "marmite", "couteau", "bol", "panier", "bouteille", "boite", "sac",
  "corde", "clou", "marteau", "aiguille", "fil", "bouton", "papier", "crayon",
  // corps
  "main", "pied", "tete", "oeil", "oreille", "nez", "bouche", "dent",
  "doigt", "genou", "epaule", "dos", "coeur", "sang", "os", "peau",
  // vetements
  "chemise", "pantalon", "robe", "chapeau", "soulier", "ceinture", "poche", "manche",
  "tissu", "soie", "coton", "laine", "cuir", "fermeture", "echarpe", "gant",
  // ville
  "rue", "marche", "boutique", "ecole", "hopital", "temple", "place", "pont",
  "gare", "route", "chemin", "quartier", "village", "ville", "tour", "jardin",
  // temps
  "matin", "midi", "soir", "nuit", "semaine", "mois", "annee", "heure",
  "minute", "seconde", "hier", "demain", "saison", "hiver", "ete", "automne",
  // personnes
  "ami", "frere", "soeur", "pere", "mere", "enfant", "oncle", "tante",
  "voisin", "maitre", "eleve", "chef", "garde", "guide", "hote", "jumeau",
  // verbes
  "courir", "marcher", "sauter", "dormir", "manger", "boire", "ecrire", "lire",
  "parler", "ecouter", "voir", "tenir", "ouvrir", "fermer", "donner", "prendre",
  // adjectifs
  "grand", "petit", "long", "court", "chaud", "froid", "doux", "dur",
  "clair", "sombre", "rapide", "lent", "plein", "vide", "neuf", "vieux",
  // couleurs et matieres
  "rouge", "bleu", "vert", "jaune", "blanc", "noir", "gris", "brun",
  "or", "argent", "cuivre", "fer", "bois", "pierre", "verre", "cire",
  // abstrait
  "paix", "joie", "force", "calme", "espoir", "reve", "chance", "verite",
  "silence", "memoire", "histoire", "secret", "promesse", "destinee", "lumiere", "ombre",
  // divers
  "tambour", "guitare", "chant", "danse", "fete", "jeu", "rire", "larme",
  "sourire", "cadeau", "lettre", "mot", "phrase", "nombre", "signe", "carte"
];

const WORD_INDEX = new Map(WORDS.map((w, i) => [w, i]));
const PHRASE_WORDS = 12;
const SEED_BYTES = PHRASE_WORDS; // 1 octet par mot
export const PHRASE_LENGTH = PHRASE_WORDS;

/* ------------------------------------------------------------------ */
/* Outils binaires                                                     */
/* ------------------------------------------------------------------ */

function randomBytes(n) {
  const out = new Uint8Array(n);
  globalThis.crypto.getRandomValues(out);
  return out;
}

export function toBase64Url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text) {
  const padded = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "===".slice((padded.length + 3) % 4));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function concatBytes(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

const utf8 = (text) => new TextEncoder().encode(text);

/* ------------------------------------------------------------------ */
/* Phrase de secours : 12 mots <-> 12 octets                           */
/* ------------------------------------------------------------------ */

// Normalise ce que l'user tape : accents, majuscules, espaces, tirets.
export function normalizeWord(word) {
  return String(word)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]/g, "");
}

export function phraseFromSeed(seed) {
  if (!(seed instanceof Uint8Array) || seed.length !== SEED_BYTES) {
    throw new Error(`La graine doit faire ${SEED_BYTES} octets`);
  }
  return [...seed].map((byte) => WORDS[byte]);
}

export function seedFromPhrase(phrase) {
  const words = Array.isArray(phrase) ? phrase : String(phrase).split(/[\s,;]+/);
  const clean = words.map(normalizeWord).filter(Boolean);
  if (clean.length !== PHRASE_WORDS) {
    throw new Error(`Il faut ${PHRASE_WORDS} mots, reçu ${clean.length}`);
  }
  const seed = new Uint8Array(SEED_BYTES);
  clean.forEach((word, i) => {
    const index = WORD_INDEX.get(word);
    if (index === undefined) throw new Error(`Mot inconnu : « ${word} »`);
    seed[i] = index;
  });
  return seed;
}

// Vérifie mot par mot et renvoie l'état de chaque case, pour l'écran de saisie.
export function checkPhrase(phrase) {
  const words = (Array.isArray(phrase) ? phrase : String(phrase).split(/[\s,;]+/))
    .map(normalizeWord);
  return words.slice(0, PHRASE_WORDS).map((word, index) => ({
    index,
    word,
    valid: word !== "" && WORD_INDEX.has(word)
  }));
}

/* ------------------------------------------------------------------ */
/* Clés                                                                */
/* ------------------------------------------------------------------ */

// Les 12 mots ne sont PAS les clés : on en dérive deux graines distinctes.
// Séparer les domaines évite qu'une clé de signature et une clé d'échange
// puissent coïncider.
export function deriveKeys(seed) {
  const edSeed = sha256(concatBytes(seed, utf8("sis:ed25519:v1")));
  const xSeed = sha256(concatBytes(seed, utf8("sis:x25519:v1")));
  return {
    edPriv: edSeed,
    edPub: ed25519.getPublicKey(edSeed),
    xPriv: xSeed,
    xPub: x25519.getPublicKey(xSeed)
  };
}

// Code de vérification affiché à l'user : 8 octets, en 4 groupes de 4.
export function verificationCodeFromKeys(edPub, xPub) {
  const digest = sha256(concatBytes(edPub, xPub));
  const hex = toHex(digest.slice(0, 8)).toUpperCase();
  return [hex.slice(0, 4), hex.slice(4, 8), hex.slice(8, 12), hex.slice(12, 16)].join(" ");
}

// Même règle que l'annuaire de SIS (Firestore `usernames`) : 3 à 20
// caractères, lettres minuscules, chiffres et tiret bas. Un pseudo plus
// exotique ne pourrait pas être réservé côté base, donc l'inscription
// échouerait après coup — on refuse avant.
export function normalizePseudo(pseudo) {
  return String(pseudo || "").trim().replace(/^@+/, "").toLowerCase();
}

export function isValidPseudo(pseudo) {
  return /^[a-z0-9_]{3,20}$/.test(normalizePseudo(pseudo));
}

function buildIdentity(pseudo, seed) {
  const keys = deriveKeys(seed);
  return {
    version: IDENTITY_VERSION,
    pseudo: normalizePseudo(pseudo),
    seed: toBase64Url(seed),
    edPriv: toBase64Url(keys.edPriv),
    edPub: toBase64Url(keys.edPub),
    xPriv: toBase64Url(keys.xPriv),
    xPub: toBase64Url(keys.xPub),
    verificationCode: verificationCodeFromKeys(keys.edPub, keys.xPub),
    createdAt: new Date().toISOString()
  };
}

export function createIdentity(pseudo) {
  if (!isValidPseudo(pseudo)) {
    throw new Error("Pseudo invalide : 3 à 24 caractères, lettres, chiffres, _ ou .");
  }
  return buildIdentity(pseudo, randomBytes(SEED_BYTES));
}

// Retrouve une identité à partir de ses 12 mots (nouveau téléphone).
export function identityFromPhrase(phrase, pseudo) {
  const seed = seedFromPhrase(phrase);
  return buildIdentity(pseudo, seed);
}

export function identityFromSeed(seed, pseudo) {
  if (!(seed instanceof Uint8Array) || seed.length !== SEED_BYTES) {
    throw new Error("Graine invalide");
  }
  return buildIdentity(pseudo, seed);
}

export function phraseOf(identity) {
  return phraseFromSeed(fromBase64Url(identity.seed));
}

/* ------------------------------------------------------------------ */
/* Signature et échange de clé                                         */
/* ------------------------------------------------------------------ */

export function signBytes(identity, bytes) {
  const data = bytes instanceof Uint8Array ? bytes : utf8(bytes);
  return toBase64Url(ed25519.sign(data, fromBase64Url(identity.edPriv)));
}

export function verifyBytes(edPubBase64Url, bytes, signatureBase64Url) {
  const data = bytes instanceof Uint8Array ? bytes : utf8(bytes);
  try {
    return ed25519.verify(
      fromBase64Url(signatureBase64Url),
      data,
      fromBase64Url(edPubBase64Url)
    );
  } catch (e) {
    return false;
  }
}

export function sharedSecret(identity, peerXPubBase64Url) {
  return toBase64Url(
    x25519.getSharedSecret(fromBase64Url(identity.xPriv), fromBase64Url(peerXPubBase64Url))
  );
}

/* ------------------------------------------------------------------ */
/* Liens et QR                                                         */
/* ------------------------------------------------------------------ */

// Tout ce qui suit le `#` reste dans le navigateur : le serveur ne le voit pas.
export const LINK_BASE = "https://sis.app/";

export function contactLink(identity, base = LINK_BASE) {
  const params = new URLSearchParams({
    i: identity.xPub,
    e: identity.edPub,
    n: identity.pseudo,
    v: String(IDENTITY_VERSION)
  });
  return `${base}#${params.toString()}`;
}

// Lien public de story : c'est celui que l'user met en bio (« …/?to=gandxo »).
// Il ne contient AUCUNE clé, seulement le pseudo : la page d'envoi s'ouvre
// directement et le message part sans révéler qui écrit. C'est aussi par ce
// lien qu'on demande quelque chose à quelqu'un.
export const PUBLIC_ORIGIN = "https://sis-say-it-safely-pi.vercel.app";

export function storyLink(pseudo, origin = PUBLIC_ORIGIN) {
  const clean = normalizePseudo(pseudo);
  if (!isValidPseudo(clean)) throw new Error("Pseudo invalide");
  return `${String(origin).replace(/\/+$/, "")}/?to=${encodeURIComponent(clean)}`;
}

// Lit ce que l'user colle : « gandxo », « @gandxo » ou le lien complet
// « https://…/?to=gandxo ». Renvoie "" quand aucun pseudo valide n'en sort.
export function pseudoFromInput(input) {
  const text = String(input || "").trim();
  if (!text) return "";

  const looksLikeLink = /^https?:\/\//i.test(text) || /[?&](to|user|pseudo)=/i.test(text) || /\/to\//i.test(text);
  if (!looksLikeLink) {
    const clean = normalizePseudo(text);
    return isValidPseudo(clean) ? clean : "";
  }

  let candidate = "";
  try {
    const url = new URL(text, PUBLIC_ORIGIN);
    candidate =
      url.searchParams.get("to") ||
      url.searchParams.get("user") ||
      url.searchParams.get("pseudo") ||
      (url.pathname.startsWith("/to/") ? url.pathname.slice(4) : "");
  } catch (e) {
    const match = text.match(/(?:[?&](?:to|user|pseudo)=|\/to\/)([^&#\s]+)/i);
    candidate = match ? match[1] : "";
  }

  try {
    candidate = decodeURIComponent(candidate);
  } catch (e) {
    // texte déjà décodé : on garde la valeur brute
  }
  const clean = normalizePseudo(candidate);
  return isValidPseudo(clean) ? clean : "";
}

function parseFragment(input) {
  const text = String(input || "").trim();
  const hashIndex = text.indexOf("#");
  const query = hashIndex >= 0 ? text.slice(hashIndex + 1) : text;
  return new URLSearchParams(query);
}

export function parseContactLink(input) {
  const params = parseFragment(input);
  const xPub = params.get("i");
  const edPub = params.get("e");
  const pseudo = normalizePseudo(params.get("n"));
  if (!xPub || !edPub || !pseudo) throw new Error("Lien de contact incomplet");
  return {
    xPub,
    edPub,
    pseudo,
    version: Number(params.get("v") || 1),
    verificationCode: verificationCodeFromKeys(
      fromBase64Url(edPub),
      fromBase64Url(xPub)
    )
  };
}

export function isContactLink(input) {
  const params = parseFragment(input);
  return params.has("i") && params.has("e") && params.has("n");
}

/* ------------------------------------------------------------------ */
/* Salons                                                              */
/* ------------------------------------------------------------------ */

export function createRoom(name) {
  const clean = String(name || "").trim();
  if (clean.length < 1 || clean.length > 40) throw new Error("Nom de salon invalide");
  return {
    version: 1,
    id: toBase64Url(randomBytes(16)),
    key: toBase64Url(randomBytes(32)),
    name: clean,
    createdAt: new Date().toISOString()
  };
}

// Changer la serrure : nouvel identifiant ET nouvelle clé, ancien lien mort.
export function rotateRoomKey(room) {
  return {
    room: {
      ...room,
      id: toBase64Url(randomBytes(16)),
      key: toBase64Url(randomBytes(32)),
      rotatedAt: new Date().toISOString()
    },
    previousKey: room.key
  };
}

export function roomInviteLink(room, base = LINK_BASE) {
  const params = new URLSearchParams({ j: room.id, k: room.key, v: "1" });
  return `${base}#${params.toString()}`;
}

export function parseRoomLink(input) {
  const params = parseFragment(input);
  const id = params.get("j");
  const key = params.get("k");
  if (!id || !key) throw new Error("Lien de salon incomplet");
  return { id, key, version: Number(params.get("v") || 1) };
}

// Invitation signée : un tiers ne peut pas fabriquer un lien valide.
export function signRoomInvite(identity, room) {
  const payload = {
    j: room.id,
    k: room.key,
    by: identity.pseudo,
    bk: identity.edPub,
    at: new Date().toISOString()
  };
  const bytes = utf8(JSON.stringify(payload));
  return { payload, sig: signBytes(identity, bytes) };
}

export function verifyRoomInvite(invite) {
  if (!invite || !invite.payload || !invite.sig) return false;
  const { payload, sig } = invite;
  try {
    return verifyBytes(payload.bk, utf8(JSON.stringify(payload)), sig);
  } catch (e) {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Code court à 6 chiffres                                             */
/* ------------------------------------------------------------------ */

export function createShortCode(now = Date.now()) {
  const code = String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
  return {
    code,
    hash: toBase64Url(sha256(utf8(`sis:code:v1:${code}`))),
    expiresAt: now + 5 * 60 * 1000
  };
}

export function matchesShortCode(code, hash, expiresAt, now = Date.now()) {
  if (!code || !hash) return false;
  if (Number.isFinite(expiresAt) && now > expiresAt) return false;
  const candidate = toBase64Url(sha256(utf8(`sis:code:v1:${String(code).trim()}`)));
  return candidate === hash;
}

/* ------------------------------------------------------------------ */
/* Récupération par 2 amis sur 3 (partage de secret, Shamir)           */
/* ------------------------------------------------------------------ */

// Corps de Galois GF(256), polynôme 0x11b (le même que l'AES).
function gfMul(a, b) {
  let result = 0;
  let x = a;
  let y = b;
  while (y > 0) {
    if (y & 1) result ^= x;
    x <<= 1;
    if (x & 0x100) x ^= 0x11b;
    y >>= 1;
  }
  return result & 0xff;
}

function gfPow(base, exp) {
  let result = 1;
  for (let i = 0; i < exp; i += 1) result = gfMul(result, base);
  return result;
}

function gfInv(a) {
  if (a === 0) throw new Error("Division par zéro dans GF(256)");
  return gfPow(a, 254);
}

// Coupe un secret (octets) en `shares` parts, dont `threshold` suffisent.
export function splitSecret(secret, threshold = 2, shares = 3) {
  const bytes = secret instanceof Uint8Array ? secret : fromBase64Url(secret);
  if (threshold < 2 || threshold > shares || shares > 255) {
    throw new Error("Paramètres de partage invalides");
  }
  const out = [];
  const coefficients = [];
  for (let s = 0; s < shares; s += 1) {
    out.push({ x: s + 1, y: new Uint8Array(bytes.length) });
  }
  for (let i = 0; i < bytes.length; i += 1) {
    const coeffs = [bytes[i]];
    for (let d = 1; d < threshold; d += 1) coeffs.push(randomBytes(1)[0]);
    coefficients.push(coeffs);
    for (let s = 0; s < shares; s += 1) {
      const x = s + 1;
      let value = 0;
      for (let d = coeffs.length - 1; d >= 0; d -= 1) {
        value = gfMul(value, x) ^ coeffs[d];
      }
      out[s].y[i] = value;
    }
  }
  return out.map((share) => ({ x: share.x, y: toBase64Url(share.y) }));
}

export function combineShares(shares) {
  const parsed = shares.map((s) => ({ x: s.x, y: fromBase64Url(s.y) }));
  if (parsed.length < 2) throw new Error("Il faut au moins 2 parts");
  const length = parsed[0].y.length;
  const secret = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    let value = 0;
    for (let j = 0; j < parsed.length; j += 1) {
      let numerator = 1;
      let denominator = 1;
      for (let k = 0; k < parsed.length; k += 1) {
        if (k === j) continue;
        numerator = gfMul(numerator, parsed[k].x);
        denominator = gfMul(denominator, parsed[k].x ^ parsed[j].x);
      }
      value ^= gfMul(parsed[j].y[i], gfMul(numerator, gfInv(denominator)));
    }
    secret[i] = value;
  }
  return secret;
}

// Prépare les parts à confier à 3 amis, avec un code à leur lire à voix haute.
export function createRecoveryKit(identity, threshold = 2, shares = 3) {
  const secret = fromBase64Url(identity.seed);
  const parts = splitSecret(secret, threshold, shares);
  return {
    threshold,
    shares: parts,
    voiceCode: String(1000 + (randomBytes(2)[0] * 4 + (randomBytes(1)[0] % 4))).slice(0, 4)
  };
}

// Reconstruit l'identité à partir de 2 parts et du pseudo.
export function identityFromShares(shares, pseudo) {
  const seed = combineShares(shares);
  if (seed.length !== SEED_BYTES) throw new Error("Parts invalides");
  return identityFromSeed(seed, pseudo);
}
