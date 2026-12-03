// Assemble le bundle navigateur de la crypto et du QR.
//
// Pourquoi un bundle : `@noble/curves` est publié en plusieurs fichiers et
// ses imports internes ne se chargent pas tels quels dans un WebView. On
// produit donc `sis-bundle.js`, un seul fichier ES module, que les pages
// importent directement.
//
// Le fichier produit est versionné : la PWA servie par Vercel et l'APK
// Capacitor doivent fonctionner sans lancer npm. Relancer cette commande
// après toute modification de sis-identity.js ou sis-qr.js.
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as esbuild from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const banner = `/* Fichier généré par « npm run build:bundle » — ne pas modifier à la main.
   Source : sis-bundle.entry.js (sis-identity.js + sis-qr.js).
   Contenu : primitives cryptographiques @noble + générateur de QR. */`;

await esbuild.build({
  entryPoints: [path.join(root, "sis-bundle.entry.js")],
  outfile: path.join(root, "sis-bundle.js"),
  bundle: true,
  format: "esm",
  target: ["es2020"],
  platform: "browser",
  legalComments: "none",
  banner: { js: banner },
  minify: true,
  sourcemap: false
});

console.log("sis-bundle.js prêt");
