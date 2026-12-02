# AGENTS.md - Calendario de Adviento Interactivo

## Stack y Arquitectura

- Proyecto 100% estático para GitHub Pages: HTML5, Tailwind CSS CDN, CSS3 y JS Vanilla.
- Prohibido usar React, Angular, Node o bundlers.
- Separación estricta: la interfaz está en `index.html`, `style.css` y `app.js`. El contenido de los 24 días está EXCLUSIVAMENTE en `dias.json`.

## Esquema de `dias.json`

- Array de 24 objetos con:
  - `dia` (1-24).
  - `titulo`.
  - `tipo`: `"texto" | "imagen" | "video" | "canvas" | "enlace"`.
  - `mensaje`.
  - `recurso`: ruta relativa en `assets/` (imagen o vídeo) o `canvas/` (HTML interactivo), o `null`.
  - `enlaceTexto` (opcional): texto del botón dorado.
  - `enlaceUrl` (opcional): URL `http(s)` o `mailto`. Si existe, se pinta un botón `.btn-gold` debajo de la imagen, el vídeo o el texto. En `tipo: "enlace"` se usa `enlaceUrl` y, si falta, `recurso`.
  - `maquina` (opcional, booleano): si es `true`, el `mensaje` se escribe con efecto máquina de escribir al abrir el modal. Un clic sobre el texto lo completa al instante; con `prefers-reduced-motion` se muestra entero.

## Comportamiento de los tipos

- `texto`: solo mensaje (más botón si hay `enlaceUrl`).
- `imagen`: `<img>` desde `recurso` (dentro de `assets/`) + botón opcional.
- `video`: `<video controls playsinline preload="metadata" class="content-video">` desde `recurso` (dentro de `assets/`).
- `canvas`: `<iframe>` con `recurso` (HTML interactivo dentro de `canvas/`). En móvil mide `min(64vh, 540px)`.
- `enlace`: botón dorado hacia `enlaceUrl` o `recurso`.

## Ejemplo (Día 1: imagen + botón)

```json
{
  "dia": 1,
  "titulo": "El primer copo",
  "tipo": "imagen",
  "mensaje": "Guarda este primer copo: es el que abre nuestro calendario.",
  "recurso": "assets/dia-01.svg",
  "enlaceUrl": "https://open.spotify.com/...",
  "enlaceTexto": "Escuchar nuestra canción",
  "maquina": true
}
```

## Reglas de Ahorro de Tokens

- Cuando se pida añadir o editar un día concreto, modifica únicamente `dias.json` (y crea el archivo en `canvas/` o `assets/` si hace falta). No reescribas `index.html`, `style.css` ni `app.js` salvo que se pida explícitamente.
- No cambies la estética existente (paleta burdeos/crema/oro, tipografías, animaciones) al añadir contenido nuevo.
