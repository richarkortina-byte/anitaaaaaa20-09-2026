/* =====================================================================
   js/voice-picker.js  ·  Elige la voz del navegador MENOS robótica
   ---------------------------------------------------------------------
   Cada dispositivo trae voces distintas. Las "naturales" (neuronales)
   suenan casi humanas; las básicas suenan a robot. Este módulo puntúa
   las voces en español que hay disponibles y devuelve la mejor.

   Lo usan js/sound.js (respaldo cuando no hay narrador.mp3) y voces.html
   (página para escuchar y comparar las voces de tu dispositivo).
   ===================================================================== */
(function () {
  "use strict";

  // Palabras que delatan una voz de mejor calidad
  const QUALITY = /natural|neural|online|enhanced|premium|mejorada|siri|wavenet|studio/i;
  // Nombres de voces conocidas por sonar bien en español
  const KNOWN = /jorge|diego|[aá]lvaro|juan|pablo|paulina|m[oó]nica|dalia|elvira|helena|sabina|luc[ií]a|google/i;
  // Voces básicas o de baja calidad
  const BAD = /compact|espeak|robot|novelty/i;

  const synth = ("speechSynthesis" in window) ? window.speechSynthesis : null;
  let cache = [];

  function refresh() {
    try { cache = synth ? (synth.getVoices() || []) : []; } catch (e) { cache = []; }
    return cache;
  }
  if (synth) {
    refresh();
    // Muchos navegadores cargan la lista de voces de forma asíncrona
    if (synth.addEventListener) synth.addEventListener("voiceschanged", refresh);
  }

  const norm = l => (l || "").replace("_", "-").toLowerCase();

  function isNatural(v) { return QUALITY.test(v.name || ""); }

  /** Puntuación: más alto = mejor. `lang` es el acento preferido (ej. "es-MX"). */
  function score(v, lang) {
    const name = v.name || "", l = norm(v.lang), want = norm(lang);
    let s = 0;
    if (QUALITY.test(name)) s += 50;           // voces neuronales / mejoradas
    if (KNOWN.test(name))   s += 15;
    if (BAD.test(name))     s -= 40;
    if (l === want)                          s += 6;   // acento exacto
    else if (l.startsWith("es-") && l !== "es-es") s += 3;   // Latinoamérica
    if (v.localService === false)            s += 4;   // las voces de red suelen sonar mejor
    return s;
  }

  function list() { return refresh().filter(v => /^es/i.test(v.lang || "")); }

  /** La mejor voz en español (o la que contenga `preferredName`, si existe). */
  function pick(lang, preferredName) {
    const vs = list();
    if (!vs.length) return null;
    if (preferredName) {
      const want = preferredName.toLowerCase();
      const exact = vs.find(v => (v.name || "").toLowerCase().includes(want));
      if (exact) return exact;
    }
    return vs.map(v => ({ v, s: score(v, lang) })).sort((a, b) => b.s - a.s)[0].v;
  }

  /** Ajustes de locución "de película": las voces naturales se dejan sin deformar. */
  function style(v, base) {
    return isNatural(v || {}) ? { rate: Math.min(base.rate, 0.92), pitch: 1 } : { rate: base.rate, pitch: base.pitch };
  }

  window.VoicePicker = { pick, list, score, isNatural, style };
})();
