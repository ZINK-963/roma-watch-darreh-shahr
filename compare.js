document.addEventListener("DOMContentLoaded", () => {
  const KEY = "roma_compare";
  const content = document.getElementById("compareContent");
  if (!content) return;

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
    );
  const money = (value) => Number(value || 0).toLocaleString("fa-IR");
  const readItems = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(saved)
        ? saved.filter((item) => item && Number.isFinite(Number(item.id))).slice(0, 2)
        : [];
    } catch (error) {
      console.error("ROMA comparison selection could not be read:", error);
      return [];
    }
  };
  const productImage = (product) => {
    const image = typeof product.image === "string" ? product.image : "";
    const safeImage = /^(?:\.{1,2}\/|\/|https?:\/\/)/i.test(image) ? image : "./images/placeholder-watch.svg";
    return `<img src="${escapeHtml(safeImage)}" alt="${escapeHtml(product.brand)} ${escapeHtml(product.name)}" loading="lazy">`;
  };
  const finalPrice = (product) =>
    Math.max(0, Math.round((Number(product.price) || 0) - (Number(product.discount) || 0)));
  const removeButton = (id) =>
    `<button class="compare-remove" type="button" data-remove-compare="${escapeHtml(id)}" aria-label="حذف محصول از مقایسه" title="حذف از مقایسه"><i class="bi bi-x-lg" aria-hidden="true"></i></button>`;

  function renderSelection(product) {
    return `
      <article class="compare-selection-card">
        ${removeButton(product.id)}
        <a class="compare-selection-image" href="./product.html?id=${encodeURIComponent(product.id)}">${productImage(product)}</a>
        <div class="compare-selection-copy">
          <span>${escapeHtml(product.brand)}</span>
          <h2><a href="./product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a></h2>
          <strong>${money(finalPrice(product))} تومان</strong>
        </div>
      </article>`;
  }

  function renderTable(items) {
    const rows = [
      ["برند", (product) => product.brand],
      ["قیمت", (product) => `${money(finalPrice(product))} تومان`],
      ["تخفیف", (product) => Number(product.discount) > 0 ? `${money(product.discount)} تومان` : "بدون تخفیف"],
      ["مناسب برای", (product) => product.gender],
      ["نوع موتور", (product) => product.motorType],
      ["جنس بدنه", (product) => product.material],
      ["رنگ صفحه", (product) => product.displayColor],
      ["رنگ بدنه", (product) => product.bodyColor],
      ["سبک", (product) => product.style],
      ["کشور سازنده", (product) => product.country],
      ["امکانات", (product) => [product.option1, product.option2, product.option3].filter(Boolean).join("، ") || "ثبت نشده"],
    ];
    const heading = (product) => `
      <div class="compare-product-heading">
        ${removeButton(product.id)}
        <a class="compare-product-link" href="./product.html?id=${encodeURIComponent(product.id)}">
          ${productImage(product)}
          <span class="compare-brand">${escapeHtml(product.brand)}</span>
          <strong>${escapeHtml(product.name)}</strong>
          <span class="compare-price">${money(finalPrice(product))} تومان</span>
        </a>
      </div>`;
    return `
      <div class="compare-table-heading">
        <div><i class="bi bi-columns-gap" aria-hidden="true"></i><span>جدول مقایسه</span></div>
        <button class="compare-clear" type="button" data-clear-compare>حذف هر دو محصول</button>
      </div>
      <div class="compare-table-wrap">
        <table class="compare-table">
          <thead>
            <tr><th scope="col" class="compare-feature-head">مشخصات</th><th scope="col">${heading(items[0])}</th><th scope="col">${heading(items[1])}</th></tr>
          </thead>
          <tbody>
            ${rows.map(([label, getter]) => `<tr><th scope="row">${label}</th>${items.map((product) => {
              const value = getter(product);
              return `<td>${value ? escapeHtml(value) : '<span class="compare-missing">ثبت نشده</span>'}</td>`;
            }).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }

  function render() {
    const items = readItems();
    content.dataset.count = String(items.length);
    if (!items.length) {
      content.innerHTML = `
        <section class="compare-empty">
          <span class="compare-empty-icon"><i class="bi bi-columns-gap" aria-hidden="true"></i></span>
          <h2>هنوز محصولی برای مقایسه انتخاب نشده</h2>
          <p>در فروشگاه، آیکون ترازو را کنار دکمهٔ افزودن به سبد خرید بزنید؛ حداکثر دو محصول را می‌توانید مقایسه کنید.</p>
          <a class="compare-shop-link" href="./products.htm"><i class="bi bi-shop" aria-hidden="true"></i> رفتن به فروشگاه</a>
        </section>`;
      return;
    }
    if (items.length === 1) {
      content.innerHTML = `
        <p class="compare-status"><i class="bi bi-info-circle" aria-hidden="true"></i> برای نمایش جدول، یک محصول دیگر هم انتخاب کنید.</p>
        <div class="compare-selection-grid">
          ${renderSelection(items[0])}
          <a class="compare-slot-empty" href="./products.htm">
            <span><i class="bi bi-plus-lg" aria-hidden="true"></i></span>
            <strong>انتخاب محصول دوم</strong>
            <small>بازگشت به فروشگاه</small>
          </a>
        </div>`;
      return;
    }
    content.innerHTML = renderTable(items);
  }

  function save(items, message) {
    try {
      localStorage.setItem(KEY, JSON.stringify(items.slice(0, 2)));
      window.dispatchEvent(new CustomEvent("roma:compare-change"));
      render();
      if (message) window.RomaUI?.notify(message, "info");
    } catch (error) {
      console.error("ROMA comparison selection could not be saved:", error);
      window.RomaUI?.notify("ذخیرهٔ فهرست مقایسه انجام نشد.", "error");
    }
  }

  content.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-compare]");
    if (remove) {
      const id = Number(remove.dataset.removeCompare);
      save(readItems().filter((item) => Number(item.id) !== id), "محصول از مقایسه حذف شد.");
      return;
    }
    if (event.target.closest("[data-clear-compare]")) save([], "فهرست مقایسه پاک شد.");
  });
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) render();
  });
  window.addEventListener("roma:compare-change", render);
  render();
});
