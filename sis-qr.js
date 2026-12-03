// QR codes de SIS : on en fabrique, et on en lit.
//
// Le dessin du QR est calculé sur le téléphone (aucun appel réseau, donc
// aucune fuite du lien). La lecture utilise le lecteur intégré au téléphone
// (`BarcodeDetector`) ; s'il n'existe pas, on explique quoi faire à la place
// au lieu de faire semblant.
import qrcode from "qrcode-generator";

// Renvoie une chaîne SVG. `quiet` = marge blanche autour du motif, en modules.
export function qrSvg(text, options = {}) {
  const value = String(text || "").trim();
  if (!value) throw new Error("Rien à encoder dans le QR");
  const { ecc = "M", quiet = 2 } = options;
  const qr = qrcode(0, ecc);
  qr.addData(value, "Byte");
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: quiet * 4, scalable: true });
}

// Remplit un conteneur avec le QR du texte. Le conteneur garde le fond blanc,
// indispensable pour que le lecteur d'un autre téléphone accroche.
export function renderQr(container, text, options = {}) {
  if (!container) return false;
  try {
    container.innerHTML = qrSvg(text, options);
    container.setAttribute("role", "img");
    container.setAttribute("aria-label", "QR code à scanner");
    return true;
  } catch (e) {
    container.textContent = "QR indisponible";
    return false;
  }
}

export function canScan() {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}

export async function supportedFormats() {
  if (!canScan()) return [];
  try {
    return await window.BarcodeDetector.getSupportedFormats();
  } catch (e) {
    return [];
  }
}

function detector() {
  return new window.BarcodeDetector({ formats: ["qr_code"] });
}

// Lit un QR dans une image (fichier choisi ou photo). Renvoie le texte.
export async function scanImage(file) {
  if (!file) throw new Error("Aucune image choisie");
  if (!canScan()) throw new Error("Ton téléphone ne sait pas lire les QR ici. Colle plutôt le lien.");
  const bitmap = await createImageBitmap(file);
  try {
    const codes = await detector().detect(bitmap);
    if (!codes.length) throw new Error("Aucun QR trouvé sur cette image");
    return String(codes[0].rawValue || "").trim();
  } finally {
    if (bitmap.close) bitmap.close();
  }
}

// Démarre la caméra et appelle `onCode(texte)` au premier QR reconnu.
// Renvoie une fonction d'arrêt à appeler en quittant l'écran.
export async function startCameraScan(video, onCode) {
  if (!canScan()) throw new Error("Ton téléphone ne sait pas lire les QR ici. Colle plutôt le lien.");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("La caméra n'est pas accessible ici. Colle plutôt le lien.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment" },
    audio: false
  });
  video.srcObject = stream;
  video.setAttribute("playsinline", "");
  video.muted = true;
  await video.play();

  const reader = detector();
  let stopped = false;
  let timer = 0;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  };

  const tick = async () => {
    if (stopped) return;
    try {
      const codes = await reader.detect(video);
      if (codes.length && codes[0].rawValue) {
        const value = String(codes[0].rawValue).trim();
        stop();
        onCode(value);
        return;
      }
    } catch (e) {
      // image pas encore prête : on réessaie au tour suivant
    }
    timer = setTimeout(tick, 320);
  };

  timer = setTimeout(tick, 220);
  return stop;
}
