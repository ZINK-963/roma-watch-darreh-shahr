/* ROMA WATCH — products page: mobile filter drawer.
   Additive only; does not touch the existing filter/sort logic in script.js. */
document.addEventListener("DOMContentLoaded", () => {
  function initSortDropdown() {
    const select = document.getElementById("sortSelect");
    if (!select || select.dataset.sortEnhanced) return;

    const wrapper = document.createElement("div");
    wrapper.className = "sort-dropdown";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "sort-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", "مرتب‌سازی محصولات");

    const currentLabel = document.createElement("span");
    currentLabel.className = "sort-current";
    const arrow = document.createElement("i");
    arrow.className = "bi bi-chevron-down";
    arrow.setAttribute("aria-hidden", "true");
    trigger.append(currentLabel, arrow);

    const options = document.createElement("div");
    options.className = "sort-options";
    options.id = "sortOptions";
    options.setAttribute("role", "listbox");
    options.setAttribute("aria-label", "مرتب‌سازی محصولات");
    options.hidden = true;

    const optionButtons = [...select.options].map((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "sort-option";
      button.setAttribute("role", "option");
      button.dataset.value = option.value;
      button.textContent = option.textContent.trim();
      button.addEventListener("click", () => {
        select.value = option.value;
        sync();
        select.dispatchEvent(new Event("change", { bubbles: true }));
        close(true);
      });
      options.appendChild(button);
      return button;
    });

    trigger.setAttribute("aria-controls", options.id);
    wrapper.append(trigger, options);
    select.before(wrapper);
    wrapper.appendChild(select);
    select.classList.add("is-enhanced");
    select.dataset.sortEnhanced = "true";
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");

    let closeTimer = null;
    function sync() {
      const selected = select.options[select.selectedIndex];
      currentLabel.textContent = selected ? selected.textContent.trim() : "";
      optionButtons.forEach((button) => {
        button.setAttribute("aria-selected", String(button.dataset.value === select.value));
      });
    }

    function open(focusSelected = false) {
      window.clearTimeout(closeTimer);
      options.hidden = false;
      wrapper.classList.remove("open");
      trigger.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => wrapper.classList.add("open"));
      if (focusSelected) {
        const selected = optionButtons.find((button) => button.dataset.value === select.value);
        (selected || optionButtons[0])?.focus();
      }
    }

    function close(returnFocus = false) {
      window.clearTimeout(closeTimer);
      wrapper.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
      closeTimer = window.setTimeout(() => { options.hidden = true; }, 200);
      if (returnFocus) trigger.focus();
    }

    trigger.addEventListener("click", () => {
      wrapper.classList.contains("open") ? close() : open();
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        open(true);
      }
    });
    options.addEventListener("keydown", (event) => {
      const currentIndex = optionButtons.indexOf(document.activeElement);
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const delta = event.key === "ArrowDown" ? 1 : -1;
        optionButtons[(currentIndex + delta + optionButtons.length) % optionButtons.length]?.focus();
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        optionButtons[event.key === "Home" ? 0 : optionButtons.length - 1]?.focus();
      }
    });
    document.addEventListener("click", (event) => {
      if (!wrapper.contains(event.target) && wrapper.classList.contains("open")) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && wrapper.classList.contains("open")) close(true);
    });

    window.RomaSortDropdown = { sync };
    sync();
  }

  try {
    initSortDropdown();
    const toggle = document.getElementById("filterToggle");
    const closeBtn = document.getElementById("filterClose");
    const sidebar = document.getElementById("filterSidebar");
    const scrim = document.getElementById("filterScrim");
    if (!toggle || !sidebar) return;

    function open() {
      sidebar.classList.add("open");
      scrim?.classList.add("open");
      toggle.classList.add("active");
      toggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    }
    function close() {
      sidebar.classList.remove("open");
      scrim?.classList.remove("open");
      toggle.classList.remove("active");
      toggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    }
    toggle.addEventListener("click", open);
    closeBtn?.addEventListener("click", close);
    scrim?.addEventListener("click", close);
    window.addEventListener("resize", () => { if (window.innerWidth > 860) close(); });
  } catch (e) {
    console.error("ROMA products-ui:", e);
  }
});
