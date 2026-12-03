// Petits ajouts d'interface utilisés par les écrans du Lot 1.
// (Séparé de sis-ui.js pour que celui-ci reste sans dépendance au bundle.)
import { renderQr } from "./sis-bundle.js";

// Dessine un QR dans un conteneur déjà présent dans la page.
// Renvoie false si le dessin échoue : l'appelant masque alors le bloc.
export function renderQrSafe(container, text) {
  if (!container) return false;
  try {
    container.replaceChildren();
    return renderQr(container, text);
  } catch (e) {
    return false;
  }
}
