/* ROMA WATCH — Theme engine, header search, and page loader.
   Additive only — mirrors the "safe module" pattern already used in
   ui.js so a failure in one piece never blocks the others.
   NOTE: the initial dark/light class is applied by a tiny inline
   script in <head> (before first paint) to avoid a flash of the
   wrong theme; this file only wires up the interactive behavior. */
document.addEventListener("DOMContentLoaded", () => {
  const $ = (s, p = document) => p.querySelector(s);

  function safe(name, fn) {
    try { fn(); } catch (e) { console.error(`ROMA theme [${name}]:`, e); }
  }

  /* ============== REAL VIEWPORT HEIGHT (mobile hero fix) ==============
     100vh on mobile browsers is measured against the tallest possible
     viewport (address bar hidden). On first load — before the bar
     collapses — that makes the hero taller than what's actually visible,
     so its centered content appears pushed up toward the top of the
     screen. We measure the real, currently-visible height and expose it
     as --vh; style.css's `calc(var(--vh, 1vh) * 100)` uses it (100dvh in
     modern browsers already handles this, this is the fallback + the
     fix for browsers that report dvh but update it late). */
  safe("realViewportHeight", function realViewportHeight() {
    function setVh() {
      document.documentElement.style.setProperty("--vh", window.innerHeight * 0.01 + "px");
    }
    setVh();
    window.addEventListener("resize", setVh);
    window.addEventListener("orientationchange", setVh);
  });

  const THEME_KEY = "roma-theme";
  const META_COLOR = { dark: "#06070b", light: "#faf7f0" };

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }
  function setMetaColor(theme) {
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", META_COLOR[theme]);
  }

  /* ============== RESYNC THEME ON BACK/FORWARD (bfcache) NAVIGATION ==============
     When the user toggles the theme on page B then hits the browser Back
     button to page A, the browser often restores page A from bfcache: a
     frozen DOM snapshot taken from BEFORE the toggle. The <head> inline
     script that sets data-theme only runs on a fresh load, not on a
     bfcache restore, so page A silently shows the old theme even though
     localStorage now has the new one. Re-reading localStorage on every
     "pageshow" (which also fires for bfcache restores) fixes this. */
  safe("themeResync", function themeResync() {
    function resync() {
      let saved = "light";
      try { saved = localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"; } catch (e) {}
      if (currentTheme() !== saved) {
        document.documentElement.setAttribute("data-theme", saved);
        setMetaColor(saved);
      }
    }
    window.addEventListener("pageshow", resync);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") resync();
    });
  });

  /* ============== THEME TOGGLE (with circular wipe ripple) ============== */
  safe("themeToggle", function themeToggle() {
    const btn = $("#themeToggle");
    if (!btn) return;

    setMetaColor(currentTheme());

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    btn.addEventListener("click", () => {
      const root = document.documentElement;
      const next = currentTheme() === "light" ? "dark" : "light";

      if (prefersReducedMotion) {
        root.setAttribute("data-theme", next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
        setMetaColor(next);
        return;
      }

      // snapshot the outgoing background so the ripple can "peel away" from it
      const prevBg = getComputedStyle(document.body).backgroundColor;

      const rect = btn.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      // swap the theme instantly underneath the ripple overlay
      root.setAttribute("data-theme", next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      setMetaColor(next);

      const overlay = document.createElement("div");
      overlay.className = "theme-ripple";
      overlay.style.background = prevBg;
      overlay.style.setProperty("--x", x + "px");
      overlay.style.setProperty("--y", y + "px");
      overlay.style.setProperty("--r", maxRadius + "px");
      document.body.appendChild(overlay);

      requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("run")));

      const cleanup = () => overlay.remove();
      overlay.addEventListener("transitionend", cleanup, { once: true });
      setTimeout(cleanup, 950); // safety net if transitionend never fires
    });
  });

  /* ============== EXPANDABLE HEADER SEARCH ============== */
  safe("headerSearch", function headerSearch() {
    const toggle = $("#searchToggle");
    const panel = $("#searchPanel");
    const input = $("#searchInput");
    const closeBtn = $("#searchClose");
    if (!toggle || !panel) return;

    function open() {
      panel.classList.add("open");
      toggle.classList.add("active");
      toggle.setAttribute("aria-expanded", "true");
      setTimeout(() => input?.focus(), 200);
    }
    function close() {
      panel.classList.remove("open");
      toggle.classList.remove("active");
      toggle.setAttribute("aria-expanded", "false");
    }
    function isOpen() { return panel.classList.contains("open"); }

    toggle.addEventListener("click", () => (isOpen() ? close() : open()));
    closeBtn?.addEventListener("click", close);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen()) close();
    });
    document.addEventListener("click", (e) => {
      if (!isOpen()) return;
      if (panel.contains(e.target) || toggle.contains(e.target)) return;
      close();
    });
  });

  /* ============== HEADER FAVORITES ACTION ============== */
  safe("headerFavorites", function headerFavorites() {
    const topBar = $(".header .top-bar");
    const nav = $("#siteNav");
    const navList = $(".nav-list", nav || document);

    if (navList && !$(".nav-favorites-item", navList)) {
      const item = document.createElement("li");
      item.className = "nav-favorites-item";
      item.innerHTML = '<a class="nav-item" href="./favorites.html"><i class="bi bi-heart"></i> محصولات مورد علاقه<span class="favorites-badge">0</span></a>';
      if (location.pathname.toLowerCase().endsWith("/favorites.html")) {
        item.querySelector(".nav-item").classList.add("active");
      }
      const firstItem = navList.firstElementChild;
      if (firstItem?.nextElementSibling) navList.insertBefore(item, firstItem.nextElementSibling);
      else navList.appendChild(item);
    }

    if (!topBar) return;
    let favoriteLink = $(".header-favorites-link", topBar);
    if (!favoriteLink) {
      favoriteLink = document.createElement("a");
      favoriteLink.className = "icon-btn header-favorites-link";
      favoriteLink.href = "./favorites.html";
      favoriteLink.title = "محصولات مورد علاقه";
      favoriteLink.setAttribute("aria-label", "محصولات مورد علاقه");
      favoriteLink.innerHTML = '<i class="bi bi-heart" aria-hidden="true"></i><span class="favorites-badge">0</span>';
    }

    const loginWrapper = $(".login-wrapper", topBar);
    let accountActions = $(".header-account-actions", topBar);
    const actions = $(".actions", topBar);
    if (loginWrapper && !accountActions) {
      accountActions = document.createElement("div");
      accountActions.className = "header-account-actions";
      topBar.insertBefore(accountActions, actions || loginWrapper);
      accountActions.append(loginWrapper);
    }
    if (accountActions) accountActions.append(favoriteLink);
    else if (actions && !favoriteLink.isConnected) actions.append(favoriteLink);

    function updateFavoriteBadges() {
      let favorites = [];
      try {
        const saved = JSON.parse(localStorage.getItem("roma_favorites") || "[]");
        if (Array.isArray(saved)) favorites = saved;
      } catch (error) {
        console.error("ROMA favorites badge could not be read:", error);
      }
      document.querySelectorAll(".favorites-badge").forEach((badge) => {
        badge.textContent = String(favorites.length);
      });
    }
    updateFavoriteBadges();
    window.addEventListener("storage", (event) => {
      if (event.key === "roma_favorites") updateFavoriteBadges();
    });
  });

  safe("headerCompare", function headerCompare() {
    const topBar = $(".header .top-bar");
    const actions = $(".actions", topBar || document);
    const accountActions = $(".header-account-actions", topBar || document);
    const navList = $(".nav-list", $("#siteNav") || document);
    const compareIcon = '<svg class="compare-scale-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M6 6h12M6 6l-4 9h8L6 6zm12 0-4 9h8l-4-9zM8 21h8"/></svg>';

    if (navList && !$(".nav-compare-item", navList)) {
      const item = document.createElement("li");
      item.className = "nav-compare-item";
      item.innerHTML = `<a class="nav-item" href="./compare.html">${compareIcon} مقایسه محصولات<span class="compare-badge">0</span></a>`;
      if (location.pathname.toLowerCase().endsWith("/compare.html")) {
        item.querySelector(".nav-item").classList.add("active");
      }
      const favoritesItem = $(".nav-favorites-item", navList);
      if (favoritesItem?.nextElementSibling) navList.insertBefore(item, favoritesItem.nextElementSibling);
      else if (favoritesItem) navList.appendChild(item);
      else navList.insertBefore(item, navList.firstElementChild);
    }

    if (!actions && !accountActions) return;
    let compareLink = $(".header-compare-link", topBar || document);
    if (!compareLink) {
      compareLink = document.createElement("a");
      compareLink.className = "icon-btn header-compare-link";
      compareLink.href = "./compare.html";
      compareLink.title = "مقایسه محصولات";
      compareLink.setAttribute("aria-label", "مقایسه محصولات");
      compareLink.innerHTML = `${compareIcon}<span class="compare-badge">0</span>`;
    }
    if (accountActions) {
      const loginWrapper = $(".login-wrapper", accountActions);
      if (loginWrapper) loginWrapper.insertAdjacentElement("afterend", compareLink);
      else accountActions.insertBefore(compareLink, accountActions.firstElementChild);
    } else {
      actions.append(compareLink);
    }

    function updateCompareBadges() {
      let items = [];
      try {
        const saved = JSON.parse(localStorage.getItem("roma_compare") || "[]");
        if (Array.isArray(saved)) items = saved;
      } catch (error) {
        console.error("ROMA comparison badge could not be read:", error);
      }
      document.querySelectorAll(".compare-badge").forEach((badge) => {
        badge.textContent = String(Math.min(items.length, 2));
      });
    }
    updateCompareBadges();
    window.addEventListener("storage", (event) => {
      if (event.key === "roma_compare") updateCompareBadges();
    });
    window.addEventListener("roma:compare-change", updateCompareBadges);
  });

  /* ============== PAGE NAVIGATION TRANSITION ============== */
  safe("pageLoader", function pageLoader() {
    const LOGO_SELECTOR = ".header .top-bar .logo";
    const TRANSITION_KEY = "roma-page-transition";
    const WELCOME_KEY = "roma-welcome-shown";
    const FADE_IN_MS = 300;
    const VISIBLE_MS = 500;
    const FADE_OUT_MS = 400;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let navigationPending = false;
    let navigateTimer = null;
    let recoveryTimer = null;
    let logoAnimationTimer = null;

    function currentPageKey(url) {
      return url.pathname + url.search;
    }

    function isInternalTarget(target) {
      if (/^https?:$/.test(target.protocol)) {
        return target.origin === window.location.origin;
      }
      if (target.protocol === "file:" && window.location.protocol === "file:") {
        const appDirectory = new URL(".", window.location.href).pathname;
        return target.pathname.startsWith(appDirectory);
      }
      return false;
    }

    function createLoader() {
      let loader = $("#pageLoader");
      if (!loader) {
        loader = document.createElement("div");
        loader.id = "pageLoader";
        loader.className = "page-loader";
        document.body.appendChild(loader);
      }

      const logo = $(LOGO_SELECTOR);
      if (!logo) return null;

      const logoClone = logo.cloneNode(true);
      logoClone.classList.add("transition-logo");
      logoClone.removeAttribute("href");
      logoClone.setAttribute("tabindex", "-1");
      const message = document.createElement("p");
      message.className = "loader-message";
      message.textContent = "در حال بارگذاری...";
      loader.replaceChildren(logoClone, message);
      loader.setAttribute("aria-hidden", "true");
      return loader;
    }

    const loader = createLoader();
    if (!loader) return;
    const loaderMessage = $(".loader-message", loader);
    let welcomeTimer = null;

    function show() {
      loader.classList.remove("is-leaving");
      loader.classList.add("active");
      loader.setAttribute("aria-hidden", "false");
    }

    function hide() {
      if (welcomeTimer !== null) {
        window.clearTimeout(welcomeTimer);
        welcomeTimer = null;
      }
      loader.classList.add("is-leaving");
      loader.classList.remove("active");
      loader.setAttribute("aria-hidden", "true");
    }

    function showLoading() {
      if (welcomeTimer !== null) {
        window.clearTimeout(welcomeTimer);
        welcomeTimer = null;
      }
      if (loaderMessage) loaderMessage.textContent = "در حال بارگذاری...";
      show();
    }

    function showWelcome() {
      if (loaderMessage) loaderMessage.textContent = "خوش آمدید";
      show();
      welcomeTimer = window.setTimeout(() => {
        welcomeTimer = null;
        hide();
        logoAnimationTimer = window.setTimeout(() => {
          logoAnimationTimer = null;
          $(LOGO_SELECTOR)?.classList.add("logo-arrive");
        }, FADE_OUT_MS);
      }, FADE_IN_MS + VISIBLE_MS);
    }

    function clearPendingTransition() {
      try { sessionStorage.removeItem(TRANSITION_KEY); } catch (e) {}
    }

    function navigateTo(destination, options = {}) {
      let target;
      try {
        target = new URL(destination, window.location.href);
      } catch (e) {
        return false;
      }
      if (!isInternalTarget(target)) return false;
      if (currentPageKey(target) === currentPageKey(new URL(window.location.href))) {
        if (options.replace) window.location.replace(target.href);
        else window.location.assign(target.href);
        return true;
      }
      if (reducedMotion) {
        if (options.replace) window.location.replace(target.href);
        else window.location.assign(target.href);
        return true;
      }
      if (navigationPending) return true;

      navigationPending = true;
      try {
        sessionStorage.setItem(TRANSITION_KEY, JSON.stringify({
          path: target.pathname,
          search: target.search,
        }));
      } catch (e) {
        console.error("ROMA page transition could not be saved:", e);
      }
      navigateTimer = window.setTimeout(() => {
        if (options.replace) window.location.replace(target.href);
        else window.location.assign(target.href);
      }, 0);

      recoveryTimer = window.setTimeout(() => {
        if (currentPageKey(new URL(window.location.href)) !== currentPageKey(target)) {
          clearPendingTransition();
          navigationPending = false;
          hide();
        }
      }, FADE_IN_MS + VISIBLE_MS + FADE_OUT_MS + 1000);
      return true;
    }

    window.RomaPageTransition = { navigateTo };

    document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest("a[href]");
      if (!link || link.hasAttribute("download")) return;
      if (link.target && link.target.toLowerCase() !== "_self") return;

      let target;
      try {
        target = new URL(link.href, window.location.href);
      } catch (e) {
        return;
      }
      if (!isInternalTarget(target)) return;
      if (currentPageKey(target) === currentPageKey(new URL(window.location.href))) return;

      event.preventDefault();
      navigateTo(target.href);
    });

    let incomingTransitionHandled = false;
    function resumeIncomingTransition() {
      if (incomingTransitionHandled) return;
      incomingTransitionHandled = true;
      let incoming = null;
      try {
        incoming = JSON.parse(sessionStorage.getItem(TRANSITION_KEY) || "null");
      } catch (e) {
        clearPendingTransition();
      }
      if (!incoming) {
        let alreadyWelcomed = false;
        try {
          alreadyWelcomed = sessionStorage.getItem(WELCOME_KEY) === "1";
          if (!alreadyWelcomed) sessionStorage.setItem(WELCOME_KEY, "1");
        } catch (error) {
          console.error("ROMA welcome screen state could not be saved:", error);
        }
        if (alreadyWelcomed) hide();
        else showWelcome();
        return;
      }

      clearPendingTransition();
      if (
        reducedMotion ||
        incoming.path !== window.location.pathname ||
        incoming.search !== window.location.search
      ) {
        hide();
        return;
      }

      showLoading();
      window.setTimeout(hide, FADE_IN_MS + VISIBLE_MS);
    }

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        window.clearTimeout(navigateTimer);
        window.clearTimeout(recoveryTimer);
        navigateTimer = null;
        recoveryTimer = null;
        navigationPending = false;
        clearPendingTransition();
        hide();
        return;
      }
      resumeIncomingTransition();
    });
    resumeIncomingTransition();

    window.addEventListener("pagehide", () => {
      window.clearTimeout(navigateTimer);
      window.clearTimeout(recoveryTimer);
      window.clearTimeout(welcomeTimer);
      window.clearTimeout(logoAnimationTimer);
    });
  });

  /* ============== NAV DIGITAL CLOCK (mobile/tablet menu header) ============== */
  safe("navClock", function navClock() {
    const el = $("#navClock");
    if (!el) return;
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      numberingSystem: "latn",
    });
    function tick() {
      el.textContent = formatter.format(new Date());
    }
    tick();
    setInterval(tick, 1000);
  });

});
