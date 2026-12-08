/* =====================================================================
   js/sound.js  ·  Música ambiente + narrador + "ducking" + botones
   ---------------------------------------------------------------------
   Qué hace:
   1. Música ambiente en bucle a volumen suave (22 %). Arranca con el primer
      toque del usuario (política de autoplay de los navegadores).
   2. Narrador de la intro: reproduce assets/audio/narrador.mp3. Si ese
      archivo todavía no existe, lee en voz alta los mismos textos de la
      intro con la voz del navegador (síntesis de voz) para que puedas
      probar la experiencia completa antes de grabar tu voz.
   3. Audio ducking: mientras habla el narrador, la música baja suavemente
      y al terminar vuelve a subir.
   4. Botones flotantes: música (pausar/activar) y voz (silenciar narrador).
      Se recuerda la elección en este navegador.

   API pública (la usa index.html):
     Sound.begin({ narrate })  -> llamar DENTRO de un clic/toque
     Sound.cue(texto)          -> texto de la intro (solo se lee si no hay mp3)
     Sound.skipNarration()     -> corta la voz y devuelve la música a su nivel
   ===================================================================== */
(function () {
  "use strict";

  /* ---------------------------------------------------------------
     CONFIGURACIÓN (todo lo que normalmente querrás cambiar está aquí)
     Las rutas son RELATIVAS a index.html → funcionan en GitHub Pages.
     --------------------------------------------------------------- */
  const CONFIG = {
    music: {
      src: "assets/audio/ambient.mp3",
      volume: 0.22,        // volumen normal de la música (0 a 1)
      duckVolume: 0.06     // volumen mientras habla el narrador
    },
    voice: {
      src: "assets/audio/narrador.mp3",
      volume: 1,
      reverb: 0.16,        // calidez "de película" para el mp3 (0 = sin efecto). Solo en http/https
      ttsFallback: true,   // true = si no existe el mp3, usa la voz del navegador
      ttsLang: "es-MX",    // acento preferido ("es-ES" para España). Ver voces.html
      ttsVoiceName: "",    // opcional: parte del nombre de una voz concreta, ej. "Jorge"
      ttsRate: 0.92,       // ritmo pausado, de cuento
      ttsPitch: 0.9        // un poco más grave (las voces naturales no se deforman)
    },
    fade: {                // duraciones en milisegundos
      musicIn: 2200,       // música: entrada al comenzar
      musicOut: 700,       // música: salida al pausar
      duckDown: 450,       // música: baja cuando empieza la voz
      duckUp: 1800,        // música: vuelve a subir cuando termina la voz
      voiceOut: 250        // voz: salida al saltar la intro
    },
    storageKey: "adviento-ana-sonido-v1"
  };

  /* ---------------------------------------------------------------
     Preferencias guardadas (con try/catch por si no hay storage)
     --------------------------------------------------------------- */
  const prefs = { music: true, voice: true };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(CONFIG.storageKey) || "{}")); } catch (e) {}
  const savePrefs = () => { try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(prefs)); } catch (e) {} };

  /* ---------------------------------------------------------------
     Elementos <audio> (se crean por JS: no hace falta tocar el HTML)
     --------------------------------------------------------------- */
  const musicEl = new Audio(CONFIG.music.src);
  musicEl.loop = true;
  musicEl.preload = "auto";

  const voiceEl = new Audio(CONFIG.voice.src);
  voiceEl.preload = "auto";

  /* ---------------------------------------------------------------
     Canal de audio con fundidos suaves.
     · En http/https (GitHub Pages) usa Web Audio (GainNode): el volumen
       se controla bien incluso en iPhone, donde audio.volume no funciona.
     · En file:// (abrir el archivo local) usa audio.volume, porque Chrome
       silencia Web Audio con archivos locales.
     --------------------------------------------------------------- */
  const clamp01 = v => Math.max(0, Math.min(1, v));

  class Channel {
    constructor(el, ctx) {
      this.el = el; this.v = 0; this.timer = null; this.gain = null; this.ctx = ctx;
      if (ctx) {
        try {
          const src = ctx.createMediaElementSource(el);
          this.gain = ctx.createGain();
          this.gain.gain.value = 0;
          src.connect(this.gain); this.gain.connect(ctx.destination);
          el.volume = 1;                       // el volumen real lo manda el GainNode
        } catch (e) { this.gain = null; }
      }
      if (!this.gain) el.volume = 0;
    }
    set(v) {                                    // cambio inmediato
      this.v = clamp01(v);
      if (this.gain) this.gain.gain.value = this.v; else this.el.volume = this.v;
    }
    fadeTo(v, ms) {                             // cambio suave (ease in-out)
      clearInterval(this.timer);
      const from = this.v, to = clamp01(v), t0 = performance.now();
      if (ms <= 0 || from === to) { this.set(to); return Promise.resolve(); }
      return new Promise(resolve => {
        this.timer = setInterval(() => {
          const k = Math.min(1, (performance.now() - t0) / ms);
          const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          this.set(from + (to - from) * e);
          if (k >= 1) { clearInterval(this.timer); resolve(); }
        }, 30);
      });
    }
  }

  // ¿Se puede cambiar el volumen por software? (iPhone sin Web Audio: no)
  const volumeSettable = (() => { const a = new Audio(); a.volume = .5; return a.volume === .5; })();

  let ctx = null, musicCh = null, voiceCh = null;
  function ensureAudio() {                      // llamar dentro de un gesto del usuario
    if (!musicCh) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = (AC && /^https?:$/.test(location.protocol)) ? new AC() : null;
      musicCh = new Channel(musicEl, ctx);
      voiceCh = new Channel(voiceEl, ctx);
      addVoiceReverb(voiceCh);
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  // Reverb suave y cálida para la voz grabada: la hace sonar "de película".
  // Solo existe con Web Audio (http/https); en file:// la voz suena sin efecto.
  function addVoiceReverb(ch) {
    const amount = CONFIG.voice.reverb;
    if (!ctx || !ch.gain || !(amount > 0) || !ctx.createConvolver) return;
    try {
      const len = Math.floor(ctx.sampleRate * 1.8);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {                       // eco sintético que se apaga poco a poco
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      const conv = ctx.createConvolver(); conv.buffer = ir;
      const warm = ctx.createBiquadFilter(); warm.type = "lowpass"; warm.frequency.value = 3200;   // cola oscura y suave
      const wet = ctx.createGain(); wet.gain.value = amount;
      ch.gain.connect(conv); conv.connect(warm); warm.connect(wet); wet.connect(ctx.destination);
    } catch (e) { /* sin reverb: no pasa nada */ }
  }
  const canDuck = () => !!(ctx && musicCh && musicCh.gain) || volumeSettable;

  /* ---------------------------------------------------------------
     ESTADO
     --------------------------------------------------------------- */
  let started = false;          // ya hubo un toque del usuario
  let musicPlaying = false;     // la música está sonando (o lo estaría si la pestaña estuviera visible)
  let narrating = false;        // el narrador está hablando (o a punto)
  let narrationUsed = false;    // la narración solo se dispara una vez por carga
  let mode = "none";            // "file" | "tts" | "pending" | "none"
  const missing = { music: false };
  const pendingCues = [];

  const musicTarget = () => (narrating ? CONFIG.music.duckVolume : CONFIG.music.volume);

  /* ---------------------------------------------------------------
     MÚSICA
     --------------------------------------------------------------- */
  function startMusic() {
    if (!prefs.music || missing.music) return;
    ensureAudio();
    musicCh.set(0);
    const p = musicEl.play();
    Promise.resolve(p).then(() => {
      musicPlaying = true;
      if (narrating && !canDuck()) { musicEl.pause(); }       // iPhone sin Web Audio: sin música bajo la voz
      else musicCh.fadeTo(musicTarget(), CONFIG.fade.musicIn);
      refreshUI();
    }).catch(err => {
      missing.music = true;                                    // archivo ausente o bloqueado
      console.warn("[Sound] No se pudo reproducir la música (" + CONFIG.music.src + "):", err && err.name);
      refreshUI();
    });
  }

  function stopMusic() {
    musicPlaying = false;
    musicCh.fadeTo(0, CONFIG.fade.musicOut).then(() => { if (!musicPlaying) musicEl.pause(); });
    refreshUI();
  }

  function toggleMusic() {
    ensureAudio(); started = true;
    if (prefs.music && musicPlaying) { prefs.music = false; savePrefs(); stopMusic(); }
    else { prefs.music = true; savePrefs(); missing.music = false; startMusic(); }
    refreshUI();
  }

  /* ---------------------------------------------------------------
     DUCKING: la música baja cuando habla el narrador
     --------------------------------------------------------------- */
  function setNarrating(on) {
    if (narrating === on) return;
    narrating = on;
    if (musicPlaying && musicCh) {
      if (canDuck()) musicCh.fadeTo(musicTarget(), on ? CONFIG.fade.duckDown : CONFIG.fade.duckUp);
      else if (on) musicEl.pause();                            // alternativa sin control de volumen
      else musicEl.play().catch(() => {});
    }
    refreshUI();
  }

  /* ---------------------------------------------------------------
     NARRADOR (mp3 grabado o, si falta, voz del navegador)
     --------------------------------------------------------------- */
  voiceEl.addEventListener("ended", () => { if (mode === "file") setNarrating(false); });

  function startNarration() {
    if (!prefs.voice || narrationUsed) return;
    narrationUsed = true;
    mode = "pending";
    setNarrating(true);                                        // la música ya arranca baja
    voiceCh.set(CONFIG.voice.volume);
    voiceEl.currentTime = 0;
    Promise.resolve(voiceEl.play())
      .then(() => { if (mode === "pending") { mode = "file"; pendingCues.length = 0; } refreshUI(); })
      .catch(() => fallbackToTTS());                           // no existe el mp3 → voz del navegador
  }

  /* --- Voz del navegador (solo si falta el mp3) --- */
  let ttsLeft = 0, ttsTimer = null;
  const stripEmoji = s => s.replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/…/g, "...").trim();

  // La mejor voz en español disponible (js/voice-picker.js prefiere las "naturales")
  function pickSpanishVoice() {
    if (window.VoicePicker) return window.VoicePicker.pick(CONFIG.voice.ttsLang, CONFIG.voice.ttsVoiceName);
    return window.speechSynthesis.getVoices().find(v => /^es/i.test(v.lang || "")) || null;
  }
  function speak(text) {
    const clean = stripEmoji(text);
    if (!clean) return;
    const u = new SpeechSynthesisUtterance(clean);
    const v = pickSpanishVoice();
    const st = window.VoicePicker ? window.VoicePicker.style(v, { rate: CONFIG.voice.ttsRate, pitch: CONFIG.voice.ttsPitch })
                                  : { rate: CONFIG.voice.ttsRate, pitch: CONFIG.voice.ttsPitch };
    u.lang = v ? v.lang : CONFIG.voice.ttsLang; u.rate = st.rate; u.pitch = st.pitch;
    if (v) u.voice = v;
    ttsLeft++;
    const done = () => {
      ttsLeft = Math.max(0, ttsLeft - 1);
      clearTimeout(ttsTimer);                                  // espera un poco: puede venir otra frase
      ttsTimer = setTimeout(() => {
        if (mode === "tts" && ttsLeft === 0 && !window.speechSynthesis.speaking) setNarrating(false);
      }, 1800);
    };
    u.onend = done; u.onerror = done;
    window.speechSynthesis.speak(u);
  }
  function fallbackToTTS() {
    if (mode !== "pending") return;
    if (!CONFIG.voice.ttsFallback || !("speechSynthesis" in window)) {
      mode = "none"; pendingCues.length = 0; setNarrating(false); return;
    }
    mode = "tts";
    pendingCues.splice(0).forEach(speak);                      // frases que llegaron mientras decidíamos
    clearTimeout(ttsTimer);
    ttsTimer = setTimeout(() => { if (ttsLeft === 0) setNarrating(false); }, 2500);   // por si no habla nada
    refreshUI();
  }

  /* El texto de cada etapa de la intro llega aquí. Con mp3 se ignora. */
  function cue(text) {
    if (!prefs.voice) return;
    if (mode === "tts") speak(text);
    else if (mode === "pending") pendingCues.push(text);
  }

  function skipNarration() {
    pendingCues.length = 0;
    if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    ttsLeft = 0; clearTimeout(ttsTimer);
    if (mode === "file" && voiceCh) voiceCh.fadeTo(0, CONFIG.fade.voiceOut).then(() => voiceEl.pause());
    else if (voiceEl && !voiceEl.paused) voiceEl.pause();
    mode = "none"; narrationUsed = true;
    setNarrating(false);                                       // la música vuelve a su nivel
  }

  function toggleVoice() {
    prefs.voice = !prefs.voice; savePrefs();
    if (!prefs.voice) skipNarration();                         // se calla ahora mismo
    refreshUI();
  }

  /* ---------------------------------------------------------------
     ARRANQUE (primer gesto del usuario)
     --------------------------------------------------------------- */
  function begin(opts) {
    opts = opts || {};
    ensureAudio();
    started = true;
    if (opts.narrate) startNarration();                        // primero: así la música entra ya "ducked"
    if (prefs.music && !musicPlaying) startMusic();
    refreshUI();
  }

  // Pausa la música si la pestaña queda en segundo plano
  document.addEventListener("visibilitychange", () => {
    if (!started) return;
    if (document.hidden) { if (musicPlaying) musicEl.pause(); }
    else if (musicPlaying && !(narrating && !canDuck())) musicEl.play().catch(() => {});
  });

  /* ---------------------------------------------------------------
     BOTONES FLOTANTES
     --------------------------------------------------------------- */
  const ICON_MUSIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><line class="slash" x1="3" y1="3" x2="21" y2="21"/></svg>';
  const ICON_VOICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V4.5a3 3 0 0 0-3-3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><line x1="12" y1="18" x2="12" y2="22"/><line class="slash" x1="3" y1="3" x2="21" y2="21"/></svg>';

  let dock, musicBtn, voiceBtn;
  function buildUI() {
    dock = document.createElement("div");
    dock.className = "snd-dock";
    dock.setAttribute("role", "group");
    dock.setAttribute("aria-label", "Controles de sonido");
    dock.innerHTML =
      '<button type="button" class="snd-btn" id="sndMusic">' + ICON_MUSIC + '</button>' +
      '<button type="button" class="snd-btn" id="sndVoice">' + ICON_VOICE + '</button>';
    document.body.appendChild(dock);
    musicBtn = dock.querySelector("#sndMusic");
    voiceBtn = dock.querySelector("#sndVoice");
    musicBtn.addEventListener("click", toggleMusic);
    voiceBtn.addEventListener("click", toggleVoice);
    // Cuando la intro se elimina del DOM, el botón de voz se oculta
    new MutationObserver(refreshUI).observe(document.body, { childList: true });
    refreshUI();
  }

  function setLabel(btn, text) { btn.setAttribute("aria-label", text); btn.title = text; }

  function refreshUI() {
    if (!dock) return;
    const musicOn = prefs.music && musicPlaying;
    musicBtn.classList.toggle("is-off", !musicOn);
    musicBtn.classList.toggle("is-on", musicOn);
    musicBtn.classList.toggle("is-missing", missing.music);
    musicBtn.setAttribute("aria-pressed", String(musicOn));
    setLabel(musicBtn, missing.music ? "Falta el archivo de música (" + CONFIG.music.src + ")"
                                     : musicOn ? "Pausar música" : "Activar música");

    // La voz solo tiene sentido durante la intro (o mientras aún está hablando)
    voiceBtn.hidden = !(document.getElementById("intro") || narrating);
    voiceBtn.classList.toggle("is-off", !prefs.voice);
    voiceBtn.classList.toggle("is-on", prefs.voice && narrating);
    voiceBtn.setAttribute("aria-pressed", String(prefs.voice));
    setLabel(voiceBtn, prefs.voice ? "Silenciar la voz del narrador" : "Activar la voz del narrador");
  }

  if (document.body) buildUI(); else document.addEventListener("DOMContentLoaded", buildUI);

  /* ---------------------------------------------------------------
     API pública
     --------------------------------------------------------------- */
  window.Sound = {
    begin, cue, skipNarration, toggleMusic, toggleVoice,
    config: CONFIG,
    state: () => ({ started, musicPlaying, narrating, mode, music: musicCh ? musicCh.v : 0, voice: voiceCh ? voiceCh.v : 0,
                    webAudio: !!(musicCh && musicCh.gain), prefs: Object.assign({}, prefs), missing: Object.assign({}, missing) })
  };
})();
