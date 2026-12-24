/* ============================================================
   Calendario de Adviento — lógica de la interfaz
   - Carga los 24 días desde dias.json
   - Bloqueo por fecha real (diciembre) y modo ?preview=1
   - Progreso y días abiertos en localStorage
   - Modal con texto, imagen, vídeo, enlace o iframe (canvas)
   ============================================================ */

(() => {
  "use strict";

  const TOTAL_DAYS = 24;
  const DECEMBER = 11; // 0 = enero
  const DATA_URL = "dias.json";
  const DAY_25_ENABLED = false;
  const ARROW_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  const params = new URLSearchParams(window.location.search);
  const isPreview = params.get("preview") === "1";
  const isPreviousDaysView = params.get("anteriores") === "1";

  const now = new Date();
  const isDecember = now.getMonth() === DECEMBER;

  // El progreso se guarda por año natural; en enero empieza una cuenta nueva.
  const storageKey = isPreview ? "adviento:preview" : `adviento:abiertos:${now.getFullYear()}`;

  const els = {
    grid: document.getElementById("grid"),
    progressText: document.getElementById("progressText"),
    progressBar: document.getElementById("progressBar"),
    progressFill: document.getElementById("progressFill"),
    status: document.getElementById("status"),
    toast: document.getElementById("toast"),
    toastText: document.getElementById("toastText"),
    modal: document.getElementById("modal"),
    modalPanel: document.querySelector(".modal__panel"),
    modalDay: document.getElementById("modalDay"),
    modalTitle: document.getElementById("modalTitle"),
    modalMessage: document.getElementById("modalMessage"),
    modalBody: document.getElementById("modalBody"),
    previewBadge: document.getElementById("previewBadge"),
    year: document.getElementById("year"),
    day25Previous: document.getElementById("day25Previous"),
    day25Return: document.getElementById("day25Return"),
  };

  let days = [];
  const opened = loadOpened();
  const unlockedThrough = computeUnlockedThrough(now);

  let lastFocused = null;
  let activeDayNumber = null;
  let toastTimer = null;

  /* ---------- Estado de desbloqueo ---------- */

  function computeUnlockedThrough(date) {
    if (isPreview) return TOTAL_DAYS;
    if (date.getMonth() !== DECEMBER) return 0;
    return Math.min(date.getDate(), TOTAL_DAYS);
  }

  function isUnlocked(dayNumber) {
    return isPreview || dayNumber <= unlockedThrough;
  }

  function isToday(dayNumber) {
    return isDecember && dayNumber === now.getDate() && dayNumber <= TOTAL_DAYS;
  }

  /* ---------- Almacenamiento local ---------- */

  function loadOpened() {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return new Set();
      return new Set(
        parsed.filter((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL_DAYS)
      );
    } catch (error) {
      console.warn("No se pudo leer el progreso guardado:", error);
      return new Set();
    }
  }

  function saveOpened() {
    try {
      const value = [...opened].sort((a, b) => a - b);
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch (error) {
      console.warn("No se pudo guardar el progreso:", error);
    }
  }

  function markOpened(dayNumber) {
    if (opened.has(dayNumber)) return false;
    opened.add(dayNumber);
    saveOpened();
    return true;
  }

  /* ---------- Arranque ---------- */

  async function init() {
    if (els.year) els.year.textContent = String(new Date().getFullYear());

    if (isPreview && els.previewBadge) {
      els.previewBadge.hidden = false;
    }

    renderSkeletons();

    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const raw = await response.json();
      days = normalizeDays(raw);
      if (!days.length) throw new Error("dias.json no contiene días válidos");

      render();
      updateChrome();
      scheduleDay25UnlockRefresh();
    } catch (error) {
      console.error("Error al cargar dias.json:", error);
      showLoadError();
    }

    createSnow();
    bindGlobalEvents();
  }

  function normalizeDays(raw) {
    if (!Array.isArray(raw)) return [];

    const seen = new Set();
    const validTypes = ["texto", "imagen", "video", "canvas", "enlace"];

    return raw
      .filter((day) => {
        if (!day || !Number.isInteger(day.dia)) return false;
        if (day.dia < 1 || day.dia > TOTAL_DAYS) return false;
        if (seen.has(day.dia)) return false;
        seen.add(day.dia);
        return true;
      })
      .map((day) => ({
        dia: day.dia,
        titulo: String(day.titulo || `Día ${day.dia}`),
        tipo: validTypes.includes(day.tipo) ? day.tipo : "texto",
        mensaje: String(day.mensaje || ""),
        recurso: day.recurso ? String(day.recurso) : null,
        enlaceTexto: day.enlaceTexto ? String(day.enlaceTexto) : null,
        enlaceUrl: day.enlaceUrl ? String(day.enlaceUrl) : null,
        maquina: day.maquina === true,
        mostrarCanvasTrasMensaje: day.mostrarCanvasTrasMensaje === true,
        maquinaMs: Number.isFinite(day.maquinaMs)
          ? Math.min(120, Math.max(12, day.maquinaMs))
          : 22,
      }))
      .sort((a, b) => a.dia - b.dia);
  }

  /* ---------- Cuadrícula ---------- */

  function renderSkeletons() {
    if (!els.grid) return;
    els.grid.innerHTML = "";
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < TOTAL_DAYS; i += 1) {
      const skeleton = document.createElement("div");
      skeleton.className = "card card--skeleton";
      skeleton.setAttribute("aria-hidden", "true");
      fragment.appendChild(skeleton);
    }
    els.grid.appendChild(fragment);
  }

  function render() {
    els.grid.innerHTML = "";
    const fragment = document.createDocumentFragment();
    const allDaysOpened = hasOpenedAllDays();
    const showFinale = allDaysOpened && !isPreviousDaysView;
    els.grid.classList.toggle("grid--finale", showFinale);
    if (els.day25Previous) {
      els.day25Previous.hidden = !showFinale;
      els.day25Previous.href = "index.html?anteriores=1";
    }
    if (els.day25Return) {
      els.day25Return.hidden = !(allDaysOpened && isPreviousDaysView);
      els.day25Return.href = "index.html";
      els.day25Return.textContent = "Volver a la casilla grande del Día 25";
    }

    if (showFinale) {
      fragment.appendChild(createDay25Card());
    } else {
      for (const day of days) fragment.appendChild(createCard(day));
    }

    els.grid.appendChild(fragment);
    updateProgress();

    if (els.status) els.status.classList.remove("is-error");
  }

  function hasOpenedAllDays() {
    return days.length === TOTAL_DAYS && days.every((day) => opened.has(day.dia));
  }

  function isDay25Unlocked() {
    const date = new Date();
    return DAY_25_ENABLED && (
      isPreview || (date.getMonth() === DECEMBER && date.getDate() >= 25)
    );
  }

  function createDay25Card() {
    const unlocked = isDay25Unlocked();
    const card = document.createElement(unlocked ? "a" : "div");
    card.className = `card card--day25${unlocked ? "" : " card--day25-locked"}`;
    if (unlocked) {
      card.href = "canvas/dia-25.html";
      card.setAttribute("aria-label", "Día 25, el cierre especial. Abrir.");
    } else {
      card.setAttribute(
        "aria-label",
        DAY_25_ENABLED
          ? "Día 25, cerrado. Se abrirá el 25 de diciembre."
          : "Día 25, cerrado temporalmente."
      );
    }
    card.innerHTML = `
      <span class="card__orn" aria-hidden="true">✦</span>
      <span class="card__label">${
        unlocked
          ? "El calendario continúa"
          : DAY_25_ENABLED
            ? "Un último día por llegar"
            : "El cierre está en pausa"
      }</span>
      <span class="card__num">25</span>
      <span class="card__status">${
        unlocked
          ? "Abrir el cierre especial"
          : DAY_25_ENABLED
            ? "Se abre el 25 de diciembre"
            : "Próximamente"
      }</span>
    `;
    return card;
  }

  function scheduleDay25UnlockRefresh() {
    const date = new Date();
    if (
      !DAY_25_ENABLED ||
      isPreview ||
      date.getMonth() !== DECEMBER ||
      date.getDate() >= 25
    ) return;

    const nextMidnight = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1
    ).getTime();
    window.setTimeout(() => {
      if (hasOpenedAllDays()) {
        render();
        updateChrome();
      }
      scheduleDay25UnlockRefresh();
    }, nextMidnight - date.getTime() + 50);
  }

  function createCard(day) {
    const unlocked = isUnlocked(day.dia);
    const wasOpened = opened.has(day.dia) && unlocked;
    const today = isToday(day.dia) && unlocked;

    const classes = ["card"];
    if (wasOpened) classes.push("card--open");
    else if (unlocked) classes.push("card--ready");
    else classes.push("card--locked");
    if (today && !wasOpened) classes.push("card--today");

    const card = document.createElement("button");
    card.type = "button";
    card.className = classes.join(" ");
    card.dataset.day = String(day.dia);
    card.setAttribute("aria-label", buildCardLabel(day, unlocked, wasOpened, today));

    if (!unlocked) card.setAttribute("aria-disabled", "true");

    const ornament = wasOpened ? "❦" : unlocked ? "✦" : "❄";
    const status = wasOpened
      ? "Abierto"
      : unlocked
        ? today
          ? "Abrir hoy"
          : "Abrir"
        : "Cerrado";

    card.innerHTML = `
      <span class="card__orn" aria-hidden="true">${ornament}</span>
      <span class="card__label">Día</span>
      <span class="card__num">${String(day.dia).padStart(2, "0")}</span>
      <span class="card__status">${status}</span>
    `;

    card.addEventListener("click", () => handleCardActivation(day));
    return card;
  }

  function buildCardLabel(day, unlocked, wasOpened, today) {
    if (wasOpened) return `Día ${day.dia}, ya abierto. Abrir de nuevo.`;
    if (!unlocked) return `Día ${day.dia}, cerrado. Se abrirá el día ${day.dia} de diciembre.`;
    if (today) return `Día ${day.dia}, disponible hoy. Abrir sorpresa.`;
    return `Día ${day.dia}, disponible. Abrir sorpresa.`;
  }

  function refreshCard(dayNumber) {
    const day = days.find((item) => item.dia === dayNumber);
    const current = els.grid.querySelector(`.card[data-day="${dayNumber}"]`);
    if (!day || !current) return;

    const next = createCard(day);
    next.classList.add("card--unwrapped");
    current.replaceWith(next);
    next.addEventListener(
      "animationend",
      () => next.classList.remove("card--unwrapped"),
      { once: true }
    );
  }

  function updateProgress() {
    if (!els.progressText) return;

    const openCount = isDecember || isPreview
      ? days.filter((day) => opened.has(day.dia)).length
      : 0;
    const percent = (openCount / TOTAL_DAYS) * 100;

    els.progressText.textContent =
      openCount === 0
        ? "Todavía no has abierto ninguna casilla"
        : `Has abierto ${openCount} de ${TOTAL_DAYS} casillas`;

    if (els.progressFill) els.progressFill.style.width = `${percent}%`;

    if (els.progressBar) {
      els.progressBar.setAttribute("aria-valuenow", String(openCount));
      els.progressBar.setAttribute(
        "aria-label",
        `Progreso: ${openCount} de ${TOTAL_DAYS} casillas abiertas`
      );
    }
  }

  function updateChrome() {
    updateProgress();

    if (!els.status) return;

    if (isPreview) {
      // El distintivo flotante de "Modo prueba" ya avisa de esto.
      els.status.hidden = true;
      return;
    }

    els.status.hidden = false;

    if (!isDecember) {
      els.status.textContent = "El calendario se abre el 1 de diciembre.";
    } else if (hasOpenedAllDays()) {
      els.status.textContent = !DAY_25_ENABLED
        ? "El cierre especial está desactivado por ahora."
        : isDay25Unlocked()
          ? "Los 24 días están abiertos. Ya puedes descubrir el cierre especial."
          : "Los 24 días están abiertos. El cierre se desbloquea el 25 de diciembre.";
    } else if (unlockedThrough >= TOTAL_DAYS) {
      els.status.textContent = "Ya están todas las casillas abiertas. Feliz Navidad.";
    } else {
      els.status.textContent = "La casilla de hoy ya está lista.";
    }
  }

  function showLoadError() {
    els.grid.innerHTML = "";
    if (els.progressText) els.progressText.textContent = "Sin conexión con el calendario";

    if (els.status) {
      els.status.classList.add("is-error");
      els.status.textContent =
        "No pudimos cargar dias.json. Si abriste el archivo directamente, usa un servidor local (por ejemplo: python -m http.server) o publica el calendario en GitHub Pages.";
    }
  }

  /* ---------- Apertura y avisos ---------- */

  function handleCardActivation(day) {
    if (!isUnlocked(day.dia)) {
      denyCard(day.dia);
      showLockedMessage(day);
      return;
    }

    const isNew = markOpened(day.dia);
    if (isNew) updateProgress();
    refreshCard(day.dia);
    openModal(day);
  }

  function denyCard(dayNumber) {
    const card = els.grid.querySelector(`.card[data-day="${dayNumber}"]`);
    if (!card) return;
    card.classList.remove("is-denied");
    void card.offsetWidth;
    card.classList.add("is-denied");
    card.addEventListener("animationend", () => card.classList.remove("is-denied"), {
      once: true,
    });
  }

  function showLockedMessage(day) {
    let message;

    if (!isDecember) {
      message = pick([
        "El calendario se abre el 1 de diciembre. Mientras tanto, piensa en mí.",
        "Aún no es diciembre… pero ya te estoy esperando con las luces puestas.",
        "Todavía no. Vuelve el 1 de diciembre y empezamos la cuenta atrás juntos.",
      ]);
    } else {
      message = pick([
        `Aún no toca. Vuelve el día ${day.dia} de diciembre.`,
        `Paciencia… esta casilla se abre el día ${day.dia}. Te espero.`,
        `Todavía no. El día ${day.dia} nos está esperando.`,
      ]);
    }

    showToast(message);
  }

  function showToast(message) {
    if (!els.toast || !els.toastText) return;

    els.toastText.textContent = message;
    els.toast.classList.remove("is-visible");
    void els.toast.offsetWidth;
    els.toast.classList.add("is-visible");

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 4600);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /* ---------- Modal ---------- */

  function openModal(day) {
    if (!els.modal || !els.modalPanel) return;

    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    activeDayNumber = day.dia;

    els.modalDay.textContent = String(day.dia);
    els.modalTitle.textContent = day.titulo;
    renderMessage(day);

    if (day.mostrarCanvasTrasMensaje && day.tipo === "canvas" && typing) {
      els.modalBody.replaceChildren();
      typing.onFinish = () => {
        if (activeDayNumber !== day.dia || !els.modal.classList.contains("is-open")) return;
        els.modalBody.replaceChildren(buildContent(day));
      };
    } else {
      els.modalBody.replaceChildren(buildContent(day));
    }

    els.modal.classList.add("is-open");
    els.modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    window.setTimeout(() => els.modalPanel.focus({ preventScroll: true }), 60);
  }

  function closeModal() {
    if (!els.modal || !els.modal.classList.contains("is-open")) return;

    stopTyping();

    // Detiene vídeos, animaciones y sonidos antes de vaciar el contenido.
    els.modalBody.querySelectorAll("video").forEach((video) => video.pause());
    const frame = els.modalBody.querySelector("iframe");
    if (frame) frame.src = "about:blank";

    els.modal.classList.remove("is-open");
    els.modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");

    window.setTimeout(() => {
      if (!els.modal.classList.contains("is-open")) {
        els.modalBody.replaceChildren();
      }
    }, 380);

    // La tarjeta se vuelve a pintar al abrirse, así que buscamos la nueva.
    const card = activeDayNumber
      ? els.grid.querySelector(`.card[data-day="${activeDayNumber}"]`)
      : null;

    if (hasOpenedAllDays() && !isPreviousDaysView) {
      render();
      updateChrome();
      const finaleCard = els.grid.querySelector(".card--day25");
      if (finaleCard) finaleCard.focus({ preventScroll: true });
    } else if (card) card.focus({ preventScroll: true });
    else if (lastFocused && document.contains(lastFocused)) {
      lastFocused.focus({ preventScroll: true });
    }

    activeDayNumber = null;
  }

  /* ---------- Efecto máquina de escribir ---------- */

  let typing = null;

  function renderMessage(day) {
    if (!els.modalMessage) return;

    stopTyping();

    const text = day.mensaje || "";

    if (!day.maquina || !text || prefersReducedMotion()) {
      els.modalMessage.textContent = text;
      return;
    }

    els.modalMessage.textContent = "";
    els.modalMessage.classList.add("is-typing");
    els.modalMessage.title = "Toca el texto para mostrarlo entero";

    const state = {
      el: els.modalMessage,
      text,
      index: 0,
      timer: 0,
      speed: day.maquinaMs || 22,
    };
    typing = state;
    scheduleChar(state, state.speed * 10);
  }

  function scheduleChar(state, delay) {
    state.timer = window.setTimeout(() => {
      if (typing !== state) return;

      state.index += 1;
      state.el.textContent = state.text.slice(0, state.index);

      if (state.index >= state.text.length) {
        finishTyping();
        return;
      }

      const char = state.text[state.index - 1];
      const speed = state.speed || 22;
      let next = speed + Math.random() * speed * 0.45;

      if (char === "\n") next = speed * 7.5;
      else if (".!?…".includes(char)) next = speed * 5.8;
      else if (",;:".includes(char)) next = speed * 3.2;

      scheduleChar(state, next);
    }, delay);
  }

  function finishTyping() {
    if (!typing) return;

    const { el, text, timer, onFinish } = typing;
    window.clearTimeout(timer);
    el.textContent = text;
    el.classList.remove("is-typing");
    el.removeAttribute("title");
    typing = null;
    if (onFinish) onFinish();
  }

  function stopTyping() {
    if (!typing) return;

    window.clearTimeout(typing.timer);
    typing.el.classList.remove("is-typing");
    typing.el.removeAttribute("title");
    typing = null;
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function buildContent(day) {
    const wrapper = document.createElement("div");
    wrapper.className = `content content--${day.tipo}`;

    switch (day.tipo) {
      case "imagen":
        wrapper.appendChild(buildImage(day));
        break;
      case "video":
        wrapper.appendChild(buildVideo(day));
        break;
      case "enlace":
        wrapper.appendChild(buildLink(day));
        // El tipo "enlace" ya pinta su propio botón.
        return wrapper;
      case "canvas":
        wrapper.appendChild(buildCanvas(day));
        break;
      default:
        // El tipo "texto" ya se muestra en el mensaje del modal.
        break;
    }

    const cta = buildCta(day);
    if (cta) wrapper.appendChild(cta);

    return wrapper;
  }

  function buildImage(day) {
    if (!day.recurso) {
      return notice("Esta casilla todavía no tiene una imagen asignada.");
    }

    const figure = document.createElement("figure");
    figure.className = "content-image";

    const img = document.createElement("img");
    img.src = day.recurso;
    img.alt = day.titulo;
    img.loading = "lazy";
    img.decoding = "async";

    img.addEventListener(
      "error",
      () => {
        figure.replaceWith(
          notice(`No encontramos la imagen en «${day.recurso}». Revisa que exista dentro de assets/.`)
        );
      },
      { once: true }
    );

    figure.appendChild(img);
    return figure;
  }

  function buildVideo(day) {
    if (!day.recurso) {
      return notice("Esta casilla todavía no tiene un vídeo asignado.");
    }

    const video = document.createElement("video");
    video.className = "content-video";
    video.src = day.recurso;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.setAttribute("playsinline", "");
    video.setAttribute("aria-label", `Día ${day.dia}: ${day.titulo}`);

    video.addEventListener(
      "error",
      () => {
        video.replaceWith(
          notice(`No pudimos cargar el vídeo de «${day.recurso}». Revisa que exista dentro de assets/.`)
        );
      },
      { once: true }
    );

    return video;
  }

  function buildCta(day) {
    if (!day.enlaceUrl || !isSafeUrl(day.enlaceUrl)) return null;

    const row = document.createElement("div");
    row.className = "content-cta";
    row.appendChild(buildGoldLink(day.enlaceUrl, day.enlaceTexto || "Abrir enlace"));
    return row;
  }

  function buildLink(day) {
    const url =
      day.enlaceUrl && isSafeUrl(day.enlaceUrl) ? day.enlaceUrl : day.recurso;

    if (!url || !isSafeUrl(url)) {
      return notice("Este enlace todavía no está listo. Añade una URL válida en dias.json.");
    }

    return buildGoldLink(url, day.enlaceTexto || "Abrir enlace");
  }

  function buildGoldLink(url, label) {
    const link = document.createElement("a");
    link.className = "btn-gold";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.appendChild(document.createTextNode(label));
    link.insertAdjacentHTML("beforeend", ARROW_SVG);
    return link;
  }

  function buildCanvas(day) {
    if (!day.recurso) {
      return notice("Esta casilla todavía no tiene un canvas asignado.");
    }

    const figure = document.createElement("figure");
    figure.className = "content-canvas";

    const frame = document.createElement("iframe");
    frame.src = day.recurso;
    frame.title = `Día ${day.dia}: ${day.titulo}`;
    frame.loading = "lazy";
    frame.setAttribute("allow", "autoplay; fullscreen");
    frame.setAttribute("referrerpolicy", "same-origin");

    const hint = document.createElement("figcaption");
    hint.className = "content-canvas__hint";
    hint.textContent = "Interactivo · toca dentro de la ventana";

    const open = document.createElement("a");
    open.className = "content-canvas__open";
    open.href = day.recurso;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.textContent = "Abrir a pantalla completa ↗";

    figure.append(frame, hint, open);
    return figure;
  }

  function notice(text) {
    const note = document.createElement("p");
    note.className = "content-note";
    note.textContent = text;
    return note;
  }

  function isSafeUrl(url) {
    try {
      const parsed = new URL(url, window.location.href);
      return ["http:", "https:", "mailto:"].includes(parsed.protocol);
    } catch (error) {
      return false;
    }
  }

  /* ---------- Eventos globales ---------- */

  function bindGlobalEvents() {
    if (els.modal) {
      els.modal.addEventListener("click", (event) => {
        if (event.target.closest("[data-close]")) closeModal();
      });
    }

    if (els.modalMessage) {
      els.modalMessage.addEventListener("click", () => {
        if (typing) finishTyping();
      });
    }

    document.addEventListener("keydown", (event) => {
      if (!els.modal || !els.modal.classList.contains("is-open")) return;

      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }

      if (event.key === "Tab") trapFocus(event);
    });
  }

  function trapFocus(event) {
    const focusable = els.modalPanel.querySelectorAll(
      'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === els.modalPanel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- Nieve ---------- */

  function createSnow() {
    const layer = document.getElementById("snow");
    if (!layer) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const flakeCount = window.innerWidth < 640 ? 28 : 55;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < flakeCount; i += 1) {
      const flake = document.createElement("span");
      flake.className = "snowflake";

      const size = (2 + Math.random() * 4.5).toFixed(1);
      const drift = Math.round(Math.random() * 90 - 45);

      flake.style.setProperty("--size", `${size}px`);
      flake.style.setProperty("--left", `${(Math.random() * 100).toFixed(2)}%`);
      flake.style.setProperty("--duration", `${(10 + Math.random() * 16).toFixed(1)}s`);
      flake.style.setProperty("--delay", `${(-Math.random() * 24).toFixed(1)}s`);
      flake.style.setProperty("--drift", `${drift}px`);
      flake.style.setProperty("--opacity", (0.22 + Math.random() * 0.48).toFixed(2));

      fragment.appendChild(flake);
    }

    layer.appendChild(fragment);
  }

  init();
})();
