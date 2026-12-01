/* ROMA WATCH — UI layer: hero slider, mobile nav, scroll reveals.
   Pure additive — does not touch cart/favorites/login/product logic
   which already lives in script.js / api.js / cart.js / login.js. */
document.addEventListener("DOMContentLoaded", () => {
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];

  /* Each module runs in isolation: a failure or missing element in one
     (e.g. no hero on this page) must never block the others — that
     previously left mobile nav / reveal broken sitewide. */
  function safe(name, fn) {
    try { fn(); } catch (e) { console.error(`ROMA UI [${name}]:`, e); }
  }

  safe("notifications", function notifications() {
    const PENDING_KEY = "roma_pending_notification";
    let container = $("#romaNotifications");
    if (!container) {
      container = document.createElement("div");
      container.id = "romaNotifications";
      container.className = "roma-notifications";
      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-atomic", "false");
      document.body.appendChild(container);
    }

    function dismiss(toast) {
      if (toast.classList.contains("is-leaving")) return;
      toast.classList.remove("is-visible");
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 350);
    }

    function notify(message, type = "success") {
      const tone = ["success", "info", "error"].includes(type) ? type : "success";
      const icons = {
        success: "bi-check-circle-fill",
        info: "bi-info-circle-fill",
        error: "bi-exclamation-triangle-fill",
      };
      const toast = document.createElement("div");
      toast.className = `roma-toast roma-toast-${tone}`;
      toast.setAttribute("role", tone === "error" ? "alert" : "status");
      const icon = document.createElement("i");
      icon.className = `roma-toast-icon bi ${icons[tone]}`;
      icon.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.textContent = String(message);
      toast.append(icon, text);
      container.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("is-visible"));
      const timer = window.setTimeout(() => dismiss(toast), 3600);
      toast.addEventListener("click", () => {
        window.clearTimeout(timer);
        dismiss(toast);
      }, { once: true });
    }

    function queueNotification(message, type = "success") {
      try {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify({
          message: String(message),
          type,
          createdAt: Date.now(),
        }));
      } catch (error) {
        console.error("ROMA notification could not be queued:", error);
      }
    }

    window.RomaUI = { notify, queueNotification };
    window.addEventListener("roma:notify", (event) => {
      if (event.detail?.message) notify(event.detail.message, event.detail.type);
    });

    try {
      const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null");
      sessionStorage.removeItem(PENDING_KEY);
      if (pending?.message && Date.now() - pending.createdAt < 60000) {
        notify(pending.message, pending.type);
      }
    } catch (error) {
      sessionStorage.removeItem(PENDING_KEY);
      console.error("ROMA pending notification could not be read:", error);
    }
  });

  safe("heroClock", function heroClock() {
    const clock = $("#heroClock");
    if (!clock) return;
    const desktopQuery = window.matchMedia("(min-width: 961px)");
    function makeFormatter() {
      return new Intl.DateTimeFormat(desktopQuery.matches ? "en-GB" : "fa-IR", {
        timeZone: "Asia/Tehran",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
        numberingSystem: desktopQuery.matches ? "latn" : "arabext",
      });
    }
    let formatter = makeFormatter();
    const update = () => {
      const now = new Date();
      clock.dateTime = now.toISOString();
      clock.textContent = formatter.format(now);
    };
    update();
    window.setInterval(update, 1000);
    const updateFormatter = () => {
      formatter = makeFormatter();
      update();
    };
    if (desktopQuery.addEventListener) desktopQuery.addEventListener("change", updateFormatter);
    else desktopQuery.addListener(updateFormatter);
  });

  /* ============== HERO SLIDER ============== */
  safe("hero", function hero() {
    const slides = $$(".hero-slide");
    if (!slides.length) return;
    const dotsBox = $("#heroDots");
    const progress = $("#heroProgress");
    const prevBtn = $("#heroPrev");
    const nextBtn = $("#heroNext");
    const heroEl = $("#hero");
    const desktopQuery = window.matchMedia("(min-width: 961px)");
    let current = 0;
    let timer = null;
    const DURATION = 6000;
    const ambient = document.createElement("div");
    ambient.className = "hero-ambient-glow";
    ambient.setAttribute("aria-hidden", "true");
    ambient.innerHTML = '<span class="hero-ambient-layer"></span><span class="hero-ambient-layer"></span>';
    heroEl?.appendChild(ambient);
    const ambientLayers = $$(".hero-ambient-layer", ambient);
    const pageAmbient = document.createElement("div");
    pageAmbient.className = "page-banner-ambient";
    pageAmbient.setAttribute("aria-hidden", "true");
    pageAmbient.innerHTML = '<span class="page-banner-ambient-layer"></span><span class="page-banner-ambient-layer"></span>';
    document.body.prepend(pageAmbient);
    const pageAmbientLayers = $$(".page-banner-ambient-layer", pageAmbient);
    let activeAmbientLayer = 0;

    function updateAmbient(slide) {
      const image = $("img", slide);
      if (!image?.complete || !image.naturalWidth) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 18;
        canvas.height = 18;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let red = 0;
        let green = 0;
        let blue = 0;
        let totalWeight = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const saturation = max ? (max - min) / max : 0;
          const luminance = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          const weight = (0.18 + saturation) * Math.max(0.25, 1 - Math.abs(luminance - 0.55));
          red += r * weight;
          green += g * weight;
          blue += b * weight;
          totalWeight += weight;
        }
        if (!totalWeight) return;
        const color = [
          Math.round(red / totalWeight),
          Math.round(green / totalWeight),
          Math.round(blue / totalWeight),
        ].join(", ");
        heroEl.style.setProperty("--hero-glow-rgb", color);
        const nextLayer = 1 - activeAmbientLayer;
        const gradient = `
          radial-gradient(ellipse at 50% 105%, rgba(${color}, .42) 0%, rgba(${color}, .18) 38%, transparent 72%),
          radial-gradient(ellipse at 4% 52%, rgba(${color}, .20) 0%, transparent 48%),
          radial-gradient(ellipse at 96% 48%, rgba(${color}, .16) 0%, transparent 48%)`;
        ambientLayers[nextLayer].style.background = gradient;
        pageAmbientLayers[nextLayer].style.background = `
          radial-gradient(ellipse at 50% 24%, rgba(${color}, .34) 0%, rgba(${color}, .14) 38%, transparent 70%),
          radial-gradient(ellipse at 5% 62%, rgba(${color}, .18) 0%, transparent 48%),
          radial-gradient(ellipse at 95% 72%, rgba(${color}, .14) 0%, transparent 48%)`;
        ambientLayers[nextLayer].classList.add("is-active");
        ambientLayers[activeAmbientLayer].classList.remove("is-active");
        pageAmbientLayers[nextLayer].classList.add("is-active");
        pageAmbientLayers[activeAmbientLayer].classList.remove("is-active");
        activeAmbientLayer = nextLayer;
      } catch (error) {
        console.error("ROMA hero ambient color could not be read:", error);
      }
    }

    function syncBannerImages() {
      const sourceKey = desktopQuery.matches ? "desktopSrc" : "mobileSrc";
      slides.forEach((slide) => {
        const image = $("img", slide);
        const source = image?.dataset[sourceKey] || image?.dataset.desktopSrc;
        if (source) {
          if (image.getAttribute("src") !== source) image.setAttribute("src", source);
          if (slide.classList.contains("active") && image.complete && image.naturalWidth) updateAmbient(slide);
        } else {
          image?.removeAttribute("src");
        }
      });
    }
    slides.forEach((slide) => {
      $("img", slide)?.addEventListener("load", () => {
        if (slide.classList.contains("active")) updateAmbient(slide);
      });
    });
    syncBannerImages();
    if (desktopQuery.addEventListener) {
      desktopQuery.addEventListener("change", syncBannerImages);
    } else {
      desktopQuery.addListener(syncBannerImages);
    }

    slides.forEach((_, i) => {
      const dot = document.createElement("button");
      dot.className = "hero-dot" + (i === 0 ? " active" : "");
      dot.setAttribute("aria-label", `اسلاید ${i + 1}`);
      dot.addEventListener("click", () => go(i));
      dotsBox.appendChild(dot);
    });
    const dots = $$(".hero-dot", dotsBox);

    function go(index) {
      slides[current].classList.remove("active");
      dots[current]?.classList.remove("active");
      current = (index + slides.length) % slides.length;
      slides[current].classList.add("active");
      dots[current]?.classList.add("active");
      updateAmbient(slides[current]);
      restartProgress();
    }
    function next() { go(current + 1); }
    function prev() { go(current - 1); }

    function restartProgress() {
      if (!progress) return;
      progress.classList.remove("run");
      // force reflow so the width transition restarts cleanly
      void progress.offsetWidth;
      progress.style.width = "0%";
      requestAnimationFrame(() => progress.classList.add("run"));
      clearTimeout(timer);
      timer = setTimeout(next, DURATION);
    }

    prevBtn?.addEventListener("click", () => { prev(); });
    nextBtn?.addEventListener("click", () => { next(); });

    // pause autoplay on hover/focus, resume on leave
    heroEl?.addEventListener("mouseenter", () => { clearTimeout(timer); progress?.classList.remove("run"); });
    heroEl?.addEventListener("mouseleave", () => restartProgress());

    // basic swipe support
    let touchX = null;
    heroEl?.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    heroEl?.addEventListener("touchend", (e) => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 40) (dx > 0 ? prev() : next());
      touchX = null;
    }, { passive: true });

    restartProgress();
  });

  /* ============== MOBILE NAV DRAWER ============== */
  safe("mobileNav", function mobileNav() {
    const toggle = $("#navToggle");
    const nav = $("#siteNav");
    const scrim = $("#navScrim");
    if (!toggle || !nav) return;

    function close() {
      toggle.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
      scrim?.classList.remove("open");
      document.body.style.overflow = "";
    }
    function open() {
      toggle.classList.add("open");
      toggle.setAttribute("aria-expanded", "true");
      nav.classList.add("open");
      scrim?.classList.add("open");
      document.body.style.overflow = "hidden";
    }
    toggle.addEventListener("click", () => {
      nav.classList.contains("open") ? close() : open();
    });
    scrim?.addEventListener("click", close);

    // on mobile, dropdown/mega links inside the nav act as accordions
    // instead of hover flyouts — tapping the parent link toggles it.
    $$(".dropdown-parent > .nav-item", nav).forEach((link) => {
      link.addEventListener("click", (e) => {
        if (window.innerWidth > 960) return;
        e.preventDefault();
        const parent = link.parentElement;
        const wasOpen = parent.classList.contains("mobile-open");
        $$(".dropdown-parent", nav).forEach((p) => p.classList.remove("mobile-open"));
        if (!wasOpen) parent.classList.add("mobile-open");
      });
    });

    // close the drawer after a normal nav link is tapped
    nav.addEventListener("click", (event) => {
      const link = event.target.closest(".nav-item");
      if (!link || !nav.contains(link)) return;
      if (window.innerWidth <= 960 && !link.parentElement.classList.contains("dropdown-parent")) close();
    });
    $$(".dropdown a, .mega-dropdown a", nav).forEach((link) => link.addEventListener("click", close));

    window.addEventListener("resize", () => { if (window.innerWidth > 960) close(); });
  });

  /* ============== ACTIVE NAV ITEM ============== */
  safe("activeNav", function activeNav() {
    const nav = $("#siteNav");
    if (!nav) return;
    const normalizePath = (path) => {
      const trimmed = path.replace(/\/+$/, "");
      return trimmed || "/index.html";
    };
    const currentPath = normalizePath(location.pathname);
    const currentSearch = location.search || "";
    $$(".nav-item", nav).forEach((link) => {
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      let url;
      try {
        url = new URL(href, location.href);
      } catch (e) {
        return;
      }
      const linkPath = normalizePath(url.pathname);
      const linkSearch = url.search || "";
      // مسیر فایل باید یکی باشه و کوئری‌استرینگ (مثلاً gender=مردانه) هم دقیقاً برابر باشه
      // تا فقط همون آیتم نویگیشنی که واقعاً بهش رفتیم فعال بشه، نه همه‌ی لینک‌های هم‌فایل
      const isHomeLink = linkPath === "/index.html";
      const isActive = isHomeLink
        ? currentPath === "/index.html"
        : linkPath === currentPath && linkSearch === currentSearch;
      link.classList.toggle("active", isActive);
    });
  });

  /* ============== SCROLL REVEAL ============== */
  safe("reveal", function reveal() {
    const targets = $$("[data-reveal]");
    if (!targets.length) return;
    if (!("IntersectionObserver" in window)) return; // never hide content we can't guarantee we'll reveal
    targets.forEach((t) => { t.style.opacity = "0"; t.style.transform = "translateY(28px)"; t.style.transition = "opacity .8s cubic-bezier(.22,.9,.3,1), transform .8s cubic-bezier(.22,.9,.3,1)"; });
    const show = (t) => { t.style.opacity = "1"; t.style.transform = "translateY(0)"; };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { show(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -60px 0px" });
    targets.forEach((t) => io.observe(t));
    // safety net: if anything is somehow never triggered, force it visible
    setTimeout(() => targets.forEach(show), 3000);
  });

  /* ============== PRODUCT CARD TILT (subtle, desktop only) ============== */
  safe("tilt", function tilt() {
    if (window.matchMedia("(hover: none)").matches) return;
    document.addEventListener("mousemove", (e) => {
      const card = e.target.closest(".product-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
      card.style.transform = `translateY(-10px) perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    document.addEventListener("mouseout", (e) => {
      const card = e.target.closest(".product-card");
      if (card && !card.contains(e.relatedTarget)) card.style.transform = "";
    });
  });
});
