// Point d'entrée du bundle navigateur.
//
// Les pages de l'app ne peuvent pas charger `@noble/curves` directement :
// le paquet est découpé en plusieurs fichiers et les imports internes ne se
// résolvent pas dans un WebView sans outil de build. `npm run build:bundle`
// assemble donc ce fichier (et tout ce qu'il importe) dans `sis-bundle.js`,
// versionné pour que la PWA et l'APK marchent sans étape de build.
export * from "./sis-identity.js";
export { qrSvg, renderQr, canScan, scanImage, startCameraScan } from "./sis-qr.js";
