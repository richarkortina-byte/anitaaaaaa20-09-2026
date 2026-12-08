# Adviento para Ana · mejoras (música, narrador e imágenes)

Todo funciona con HTML, CSS y JavaScript puros, con rutas **relativas** (compatibles con GitHub Pages).

## Estructura de carpetas

```
index.html                  ← tu página (con pequeños cambios, ver abajo)
voces.html                  ← página para escuchar y comparar las voces de tu dispositivo
css/
  extras.css                ← estilos nuevos: botones de sonido y días especiales
js/
  sound.js                  ← música ambiente + narrador + ducking + botones
  voice-picker.js           ← elige la voz del navegador menos robótica
  special-days.js           ← días 10, 15, 20 y 24 (imagen + estilo)
assets/
  audio/
    ambient.mp3             ← INCLUIDA: música original sin copyright (puedes reemplazarla)
    narrador.mp3            ← TÚ lo añades: voz en off de la intro (opcional)
    guion-narrador.txt      ← texto, tono y tiempos para grabar o generar la voz
  img/
    dia-10.webp             ← reemplaza estas 4 imágenes de ejemplo
    dia-15.webp
    dia-20.webp
    dia-24.webp
```

Usa **minúsculas, sin espacios ni tildes** en los nombres: GitHub Pages distingue
mayúsculas de minúsculas (`Dia-10.webp` ≠ `dia-10.webp`).

## 1. Música ambiente

- **Ya incluida**: `assets/audio/ambient.mp3` es una **pieza original** compuesta para este proyecto
  (celesta/cajita musical, cuerdas suaves, bajo cálido y cascabeles discretos; Sol mayor, 66 bpm, 1:56).
  No usa ninguna canción ni grabación existente, así que no tiene derechos de terceros.
  Está hecha para repetirse en bucle sin corte. Para usar otra, reemplaza el archivo con el mismo nombre.
- Arranca con el **primer toque** ("Abrir la ventana" o "Saltar"), como exigen los navegadores.
- Volumen suave (22 %). Cámbialo en `js/sound.js` → `CONFIG.music.volume`.
- Botón flotante 🎵: pausa/activa. Se recuerda la elección en ese navegador.
- Se pausa sola si la pestaña queda en segundo plano.

## 2. Narrador en la intro

Hay tres niveles, de mejor a más básico. El calendario usa el mejor que encuentre:

**A. Tu voz grabada (recomendado: es lo más personal y suena igual en todos los dispositivos).**
Graba el texto de `assets/audio/guion-narrador.txt` con el celular y guárdalo como
`assets/audio/narrador.mp3` (14–16 s). Ese archivo trae el tono sugerido y los tiempos de cada frase.

**B. Una voz de IA más natural (mp3).** Pega el guion y las indicaciones de actuación en cualquier
herramienta de texto a voz en español que te guste, descarga el mp3 y guárdalo como
`assets/audio/narrador.mp3`. Revisa siempre las condiciones de uso de la herramienta y que la voz suene
bien con las pausas (…). Ajusta la velocidad de la herramienta si se pasa de ~18 s.

**C. Sin archivo: voz del navegador.** Si `narrador.mp3` no existe, el navegador lee los mismos textos.
`js/voice-picker.js` elige automáticamente la voz en español **menos robótica** del dispositivo
(prefiere las "Natural / Neural / Mejorada") y la habla despacio, tipo cuento.
Abre **`voces.html`** para escuchar las voces de tu dispositivo y ver cuál usará el calendario.
Para fijar una, copia parte de su nombre en `js/sound.js` → `CONFIG.voice.ttsVoiceName` (ej. `"Jorge"`).
Acento por defecto: `es-MX`; para España pon `"es-ES"` en `ttsLang`.
Ojo: cada dispositivo trae voces distintas, así que Ana podría escuchar otra.

**Toque "de película"**: a la voz grabada se le añade una reverb suave y cálida
(`CONFIG.voice.reverb`, 0 = sin efecto; funciona al publicar en GitHub Pages).

- **Ducking**: mientras habla el narrador, la música baja a 6 % y vuelve a subir al terminar
  (`CONFIG.music.duckVolume`, `CONFIG.fade.duckDown` / `duckUp`).
- Botón flotante 🎙️ (solo durante la intro): silencia la voz.
  **Saltar** corta la voz, deja la música sonando y baja la intro sin romper nada.
- Para cambiar la duración de la intro hay que ajustar los tiempos (`at(…)`) en `introMain()` de `index.html`.

## 3. Imágenes en los días 10, 15, 20 y 24

- Reemplaza `assets/img/dia-10.webp`, `dia-15.webp`, `dia-20.webp` y `dia-24.webp` **con el mismo nombre**.
- Recomendado: proporción **4:3** (ej. 1200×900), formato **WebP**, menos de ~200 KB.
  Convierte en <https://squoosh.app>.
- Pie de foto, texto alternativo y recorte se cambian en `js/special-days.js`:
  `caption`, `alt`, `fit` (`"cover"` recorta / `"contain"` muestra entera) y `focus` (ej. `"50% 30%"`).
- Se cargan con `loading="lazy"`, se adaptan al ancho del móvil y, si falta un archivo,
  la carta se muestra igual sin imagen.
- Las cajas de esos días llevan aro dorado, estrella de oropel y destellos.
  El **24** suma aura, estrella mayor, título dorado, marco de foto doble y más confeti.
- El texto de cada día sigue en `messages` dentro de `index.html`.

## Qué cambió en tu index.html

1. `<link rel="stylesheet" href="css/extras.css">` antes de `</head>`.
2. `<script src="js/voice-picker.js">`, `<script src="js/sound.js">` y `<script src="js/special-days.js">` antes del script principal.
3. En `renderCalendar()`: una línea que decora los días especiales.
4. En `showModal()`: dos líneas (imagen del día y confeti extra).
5. En `introMain()`: `say()` (muestra y narra cada frase), `Sound.begin()` al abrir la ventana
   y un "Saltar" que corta la voz.

## Probar en tu computador

```bash
cd carpeta-del-proyecto
python3 -m http.server 8000     # y abre http://localhost:8000
```

También funciona abriendo `index.html` directamente, pero en `file://` Chrome bloquea
el control de volumen avanzado (Web Audio), así que el ducking usa `audio.volume`
(funciona igual en computador). En **iPhone** el ducking exacto requiere abrirlo por
`https` (GitHub Pages lo es). Para ver un día concreto: `PREVIEW_DAY = 24` en `index.html`
(déjalo en `null` al publicar). Para reiniciar los regalos abiertos: `index.html?reset`.

## Subir a GitHub Pages

1. En tu repositorio: **Add file → Upload files**.
2. Arrastra `index.html`, `voces.html`, `css`, `js` y `assets` (con sus carpetas).
3. **Commit changes** y espera ~1 min a que Pages publique.
4. Si no ves los cambios, recarga sin caché (Ctrl/Cmd + Shift + R).
