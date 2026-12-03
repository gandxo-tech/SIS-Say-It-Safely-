// Cycle de vie du compte côté base, pour un user qui revient.
//
// Règle produit : quand un ancien user revient, il n'a pas à choisir un
// pseudo — son identité SIS, rangée dans le coffre du téléphone, le donne.
// Mais son ancien compte doit d'abord être EFFACÉ DE LA BASE : sinon
// l'annuaire garde l'ancien pseudo réservé, le classement garde une entrée
// fantôme, et la réinscription se bat contre des documents périmés.
//
// L'ordre est donc : compte, puis entrées publiques, puis réinscription.
// Ce module ne connaît pas Firebase : l'appelant fournit `api`.
//   api.deleteUserDoc(uid)        -> supprime users/{uid}
//   api.deletePseudoDocs(pseudo)  -> supprime usernames/{pseudo} et leaderboard/{pseudo}
//   api.deleteMessagesTo(pseudo)  -> facultatif, jamais appelé par défaut
//
// Chaque étape tolère l'échec : un document déjà supprimé ne doit pas
// empêcher la reprise. Le rapport dit ce qui a été fait et ce qui a raté.

function normalize(value) {
  return String(value || "").trim().replace(/^@+/, "").toLowerCase();
}

// Supprime l'ancien compte avant de réinscrire l'identité SIS.
// `legacyPseudo` = pseudo de l'ancien profil, s'il diffère du nouveau.
export async function purgeAccountForReregister(uid, options = {}, api = {}) {
  if (!uid) throw new Error("uid manquant");
  if (!api || typeof api.deleteUserDoc !== "function") {
    throw new Error("api.deleteUserDoc manquant");
  }

  const { pseudo = "", legacyPseudo = "", removeMessages = false } = options;
  const report = { account: false, pseudos: [], messages: false, errors: [], ok: false };

  try {
    await api.deleteUserDoc(uid);
    report.account = true;
  } catch (error) {
    report.errors.push({ step: "account", error });
  }

  // Le nouveau pseudo et l'ancien : chacun est libéré pour que la
  // réinscription parte d'une base propre. Un doublon est retiré.
  const pseudos = [...new Set([normalize(pseudo), normalize(legacyPseudo)].filter(Boolean))];
  for (const name of pseudos) {
    try {
      if (typeof api.deletePseudoDocs !== "function") {
        throw new Error("api.deletePseudoDocs manquant");
      }
      await api.deletePseudoDocs(name);
      report.pseudos.push(name);
    } catch (error) {
      report.errors.push({ step: "pseudo", pseudo: name, error });
    }
  }

  // Les messages reçus ne font pas partie du compte : on ne les touche
  // que si l'appelant le demande explicitement.
  if (removeMessages && pseudos.length && typeof api.deleteMessagesTo === "function") {
    try {
      await api.deleteMessagesTo(normalize(pseudo) || pseudos[0]);
      report.messages = true;
    } catch (error) {
      report.errors.push({ step: "messages", error });
    }
  }

  report.ok = report.account && report.errors.length === 0;
  return report;
}

// Pseudo utilisable comme compte SIS : même règle que l'annuaire.
export function isAccountPseudo(value) {
  return /^[a-z0-9_]{3,20}$/.test(normalize(value));
}
