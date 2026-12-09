/* =====================================================================
   js/special-days.js  ·  Días especiales con imagen (10, 15, 20 y 24)
   ---------------------------------------------------------------------
   Para cambiar una foto: reemplaza el archivo en assets/img/ con el MISMO
   nombre (dia-10.webp, dia-15.webp, dia-20.webp, dia-24.webp).

   Cada día especial acepta:
     photo    ruta de la imagen (relativa a index.html)
     alt      descripción para lectores de pantalla
     caption  pie de foto opcional (déjalo "" para no mostrar nada)
     fit      "cover" (recorta para llenar el marco) o "contain" (se ve entera)
     focus    punto de enfoque al recortar, ej. "50% 30%" (centro, un poco arriba)
     finale   true = estilo de gran final (solo el 24)

   El mensaje de texto de cada día sigue saliendo de `messages` en index.html.
   ===================================================================== */
(function () {
  "use strict";

  const SPECIAL_DAYS = {
    10: { photo: "assets/img/dia-10.webp", alt: "Foto especial del día 10", caption: "", fit: "cover", focus: "50% 35%" },
    15: { photo: "assets/img/dia-15.webp", alt: "Foto especial del día 15", caption: "", fit: "cover", focus: "50% 32%" },
    20: { photo: "assets/img/dia-20.webp", alt: "Foto especial del día 20", caption: "", fit: "cover", focus: "50% 50%" },
    24: { photo: "assets/img/dia-24.webp", alt: "Foto especial del día 24", caption: "", fit: "cover", focus: "50% 58%", finale: true }
  };

  const isSpecial = day => Object.prototype.hasOwnProperty.call(SPECIAL_DAYS, day);

  /* --- Caja del calendario: sello dorado, aura y destellos ---------- */
  function decorateGift(gift, day) {
    if (!isSpecial(day)) return;
    const cfg = SPECIAL_DAYS[day];
    gift.classList.add("special");
    if (cfg.finale) gift.classList.add("finale");

    const inner = gift.querySelector(".gift-inner");
    // El aura va ANTES de la caja para quedar detrás; el resto encima.
    if (cfg.finale) inner.insertAdjacentHTML("afterbegin", '<span class="special-aura" aria-hidden="true"></span>');
    inner.insertAdjacentHTML("beforeend",
      '<span class="special-ring" aria-hidden="true"></span>' +
      '<span class="special-star" aria-hidden="true"><i></i></span>' +
      (cfg.finale
        ? '<span class="finale-spark s1" aria-hidden="true">✦</span><span class="finale-spark s2" aria-hidden="true">✧</span><span class="finale-spark s3" aria-hidden="true">✦</span>'
        : ""));

    gift.setAttribute("aria-label", (gift.getAttribute("aria-label") || "Día " + day) + " · regalo especial");
  }

  /* --- Carta (modal): marco dorado + foto responsiva ---------------- */
  function buildPhoto(cfg) {
    const fig = document.createElement("figure");
    fig.className = "photo-frame is-loading";

    const img = new Image();
    img.loading = "lazy";                    // carga diferida
    img.decoding = "async";
    img.alt = cfg.alt || "";
    img.style.objectFit = cfg.fit || "cover";
    img.style.objectPosition = cfg.focus || "50% 40%";
    img.addEventListener("load", () => fig.classList.remove("is-loading"));
    img.addEventListener("error", () => {    // si falta el archivo, no se rompe nada
      console.warn("[SpecialDays] No se encontró la imagen:", cfg.photo);
      fig.remove();
    });
    img.src = cfg.photo;                     // src al final, con loading ya definido
    fig.appendChild(img);

    if (cfg.caption) {
      const cap = document.createElement("figcaption");
      cap.textContent = cfg.caption;
      fig.appendChild(cap);
    }
    return fig;
  }

  function decorateLetter(day, letter, extras) {
    // Siempre se limpia primero: la misma carta se reutiliza para todos los días
    letter.classList.remove("is-special", "is-finale");
    if (!isSpecial(day)) return false;
    const cfg = SPECIAL_DAYS[day];
    letter.classList.add("is-special");
    if (cfg.finale) letter.classList.add("is-finale");
    if (cfg.photo) extras.appendChild(buildPhoto(cfg));
    return true;
  }

  /* --- Un poco de fiesta extra al abrir un día especial ------------- */
  function celebrate(day) {
    if (!isSpecial(day) || typeof burstXY !== "function") return;
    const cfg = SPECIAL_DAYS[day];
    setTimeout(() => burstXY(innerWidth / 2, innerHeight * .32, { count: cfg.finale ? 120 : 45, power: cfg.finale ? 1.1 : .8 }), 250);
    if (cfg.finale) {                         // el 24 cierra con tres tandas
      setTimeout(() => burstXY(innerWidth * .2, innerHeight * .5, { count: 60, angle: -Math.PI / 3, spread: Math.PI / 2 }), 750);
      setTimeout(() => burstXY(innerWidth * .8, innerHeight * .5, { count: 60, angle: -2 * Math.PI / 3, spread: Math.PI / 2 }), 1100);
    }
  }

  window.SpecialDays = { config: SPECIAL_DAYS, isSpecial, decorateGift, decorateLetter, celebrate };
})();
