/* First Watch Menu Guide — Fully Interactive, XSS-Safe Client Logic */
(function () {
  "use strict";

  const DATA = window.FW_DATA;
  if (!DATA || !Array.isArray(DATA.items)) return;

  const STORAGE_KEYS = {
    bag: "fw_meal_bag_v1",
    favs: "fw_favorites_v1",
    mode: "fw_pricing_mode_v1"
  };

  const state = {
    category: "All",
    diet: "",
    query: "",
    sort: "featured",
    mode: loadStorage(STORAGE_KEYS.mode, "dinein") === "delivery" ? "delivery" : "dinein",
    bag: loadStorage(STORAGE_KEYS.bag, {}),
    favs: loadStorage(STORAGE_KEYS.favs, [])
  };

  // Safe localStorage helpers
  function loadStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      // Ignore storage quota/privacy mode errors
    }
  }

  // Safe DOM element builder (avoids innerHTML XSS)
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (v === null || v === undefined || v === false) return;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k.startsWith("data-")) node.setAttribute(k, String(v));
        else node.setAttribute(k, v === true ? "" : String(v));
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach((child) => {
        if (child !== null && child !== undefined && child !== false) {
          node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
        }
      });
    }
    return node;
  }

  function getPrice(basePrice) {
    return state.mode === "delivery"
      ? basePrice * (1 + DATA.deliveryMarkup)
      : basePrice;
  }

  function money(n) {
    return "$" + Number(n).toFixed(2);
  }

  function getBadgeInfo(tag) {
    const map = {
      vegetarian: { label: "Vegetarian", cls: "badge badge--veg" },
      "gluten-friendly": { label: "Gluten-Friendly", cls: "badge badge--gf" },
      "high-protein": { label: "High Protein", cls: "badge badge--protein" },
      light: { label: "Under 650 Cal", cls: "badge badge--light" },
      spicy: { label: "Spicy", cls: "badge badge--spicy" }
    };
    return map[tag] || null;
  }

  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-show"), 2200);
  }

  function addToBag(itemId) {
    const item = DATA.items.find((x) => x.id === itemId);
    if (!item) return;
    state.bag[itemId] = (state.bag[itemId] || 0) + 1;
    saveStorage(STORAGE_KEYS.bag, state.bag);
    renderCalculator();
    showToast(`Added ${item.name} to Meal Calculator`);
  }

  function updateQty(itemId, delta) {
    const next = (state.bag[itemId] || 0) + delta;
    if (next <= 0) delete state.bag[itemId];
    else state.bag[itemId] = next;
    saveStorage(STORAGE_KEYS.bag, state.bag);
    renderCalculator();
  }

  function toggleFav(itemId) {
    const idx = state.favs.indexOf(itemId);
    if (idx === -1) {
      state.favs.push(itemId);
      showToast("Saved to favorites");
    } else {
      state.favs.splice(idx, 1);
      showToast("Removed from favorites");
    }
    saveStorage(STORAGE_KEYS.favs, state.favs);
    renderMenu();
  }

  function setMode(mode) {
    state.mode = mode === "delivery" ? "delivery" : "dinein";
    saveStorage(STORAGE_KEYS.mode, state.mode);

    const dineBtn = document.getElementById("modeDineIn");
    const delBtn = document.getElementById("modeDelivery");
    if (dineBtn && delBtn) {
      dineBtn.classList.toggle("is-active", state.mode === "dinein");
      delBtn.classList.toggle("is-active", state.mode === "delivery");
    }

    const label = document.getElementById("activePriceLabel");
    if (label) {
      label.textContent =
        state.mode === "delivery"
          ? "Pricing mode: Delivery App Est. (+20%)"
          : "Pricing mode: Dine-In (Core Menu Est.)";
    }

    renderPopular();
    renderMenu();
    renderCalculator();
  }

  function getFilteredItems() {
    const q = state.query.trim().toLowerCase();
    const list = DATA.items.filter((item) => {
      if (state.category !== "All" && item.category !== state.category) return false;
      if (state.diet === "favorites") {
        if (!state.favs.includes(item.id)) return false;
      } else if (state.diet && !item.tags.includes(state.diet)) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.category} ${item.desc} ${item.allergens} ${item.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (state.sort) {
        case "price-asc":
          return a.price - b.price;
        case "price-desc":
          return b.price - a.price;
        case "cal-asc":
          return a.calories - b.calories;
        case "protein-desc":
          return b.protein - a.protein;
        case "name-asc":
          return a.name.localeCompare(b.name);
        default: {
          const ra = a.popularRank ?? 999;
          const rb = b.popularRank ?? 999;
          return ra !== rb ? ra - rb : a.category.localeCompare(b.category);
        }
      }
    });

    return list;
  }

  function renderCategoryPills() {
    const wrap = document.getElementById("categoryPills");
    if (!wrap) return;
    wrap.textContent = "";
    DATA.categories.forEach((cat) => {
      const btn = el("button", {
        type: "button",
        class: "pill" + (state.category === cat ? " is-active" : ""),
        "data-cat": cat,
        text: cat
      });
      wrap.appendChild(btn);
    });
  }

  function getItemImage(item) {
    const byId = {
      "million-dollar-bacon": "assets/images/million-dollar-bacon.jpg",
      "traditional": "assets/images/traditional-breakfast.jpg",
      "tri-fecta": "assets/images/tri-fecta.jpg",
      "lemon-ricotta": "assets/images/lemon-ricotta-pancakes.jpg",
      "million-dollar-sandwich": "assets/images/million-dollar-sandwich.jpg",
      "morning-meditation": "assets/images/juice-bar.jpg",
      "kale-tonic": "assets/images/juice-bar.jpg",
      "purple-haze": "assets/images/juice-bar.jpg"
    };
    if (byId[item.id]) return byId[item.id];

    const byCategory = {
      "Classic Favorites": "assets/images/traditional-breakfast.jpg",
      "The Healthier Side": "assets/images/juice-bar.jpg",
      "From The Griddle": "assets/images/lemon-ricotta-pancakes.jpg",
      "Egg-sclusives": "assets/images/traditional-breakfast.jpg",
      "Omelets": "assets/images/traditional-breakfast.jpg",
      "Frittatas": "assets/images/traditional-breakfast.jpg",
      "Power Bowls": "assets/images/traditional-breakfast.jpg",
      "Salads": "assets/images/juice-bar.jpg",
      "Sandwiches": "assets/images/million-dollar-sandwich.jpg",
      "Sides & Extras": "assets/images/million-dollar-bacon.jpg",
      "Kids Menu": "assets/images/tri-fecta.jpg",
      "Juice Bar & Drinks": "assets/images/juice-bar.jpg",
      "Seasonal & Brunch": "assets/images/juice-bar.jpg"
    };
    return byCategory[item.category] || "assets/images/traditional-breakfast.jpg";
  }

  function renderPopular() {
    const grid = document.getElementById("popularGrid");
    if (!grid) return;
    grid.textContent = "";

    const popular = DATA.items
      .filter((x) => x.popularRank !== null)
      .sort((a, b) => a.popularRank - b.popularRank);

    popular.forEach((item) => {
      const card = el("article", { class: "pop-card" }, [
        el("div", { class: "pop-card__media" }, [
          el("img", {
            src: getItemImage(item),
            alt: `${item.name} — First Watch menu dish`,
            loading: "lazy",
            decoding: "async"
          })
        ]),
        el("div", { class: "pop-card__body" }, [
          el("div", { class: "pop-card__top" }, [
            el("span", { class: "pop-card__rank", text: `#${item.popularRank} Fan Favorite` }),
            el("span", { class: "pop-card__price", text: money(getPrice(item.price)) })
          ]),
          el("h3", { text: item.name }),
          el("p", { text: item.desc }),
          el("div", { class: "pop-card__meta" }, [
            el("span", { text: `${item.calories} cal` }),
            el("span", { text: "•" }),
            el("span", { text: `${item.protein}g protein` }),
            el("span", { text: "•" }),
            el("span", { text: item.category })
          ]),
          el("div", { class: "pop-card__actions" }, [
            el("button", {
              type: "button",
              class: "btn btn-primary btn-sm",
              "data-add": item.id,
              text: "+ Add to Calculator"
            }),
            el("button", {
              type: "button",
              class: "btn btn-outline btn-sm",
              "data-jump-cat": item.category,
              text: "See Category"
            })
          ])
        ])
      ]);
      grid.appendChild(card);
    });
  }

  function renderMenu() {
    const grid = document.getElementById("menuGrid");
    const countEl = document.getElementById("resultsCount");
    if (!grid) return;

    const items = getFilteredItems();
    if (countEl) {
      countEl.textContent = `Showing ${items.length} of ${DATA.items.length} items`;
    }

    grid.textContent = "";
    if (!items.length) {
      grid.appendChild(
        el("div", { class: "empty-state" }, [
          el("h3", { text: "No menu items match your filter" }),
          el("p", {
            style: "color: var(--text-muted); margin: 6px 0 14px;",
            text: "Try clearing your search term or switching back to All categories."
          }),
          el("button", {
            type: "button",
            class: "btn btn-primary btn-sm",
            "data-reset": "true",
            text: "Reset All Filters"
          })
        ])
      );
      return;
    }

    items.forEach((item) => {
      const isFav = state.favs.includes(item.id);

      const card = el("article", { class: "menu-card" }, [
        el("div", { class: "menu-card__media" }, [
          el("img", {
            src: getItemImage(item),
            alt: `${item.name} — First Watch menu dish`,
            loading: "lazy",
            decoding: "async"
          }),
          el("div", { class: "menu-card__quick" }, [
            el("button", {
              type: "button",
              class: "media-btn media-btn--fav" + (isFav ? " is-fav" : ""),
              "data-fav": item.id,
              "aria-label": isFav ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`,
              title: isFav ? "Saved" : "Save favorite",
              text: isFav ? "♥" : "♡"
            }),
            el("button", {
              type: "button",
              class: "media-btn media-btn--add",
              "data-add": item.id,
              "aria-label": `Add ${item.name} to Meal Calculator`,
              title: "Add to Meal Calculator",
              text: "+"
            })
          ])
        ]),
        el("div", { class: "menu-card__body" }, [
          el("h3", { class: "menu-card__title", text: item.name }),
          el("p", { class: "menu-card__desc", text: item.desc }),
          el("div", { class: "menu-card__price-row" }, [
            el("span", { class: "menu-card__price", text: money(getPrice(item.price)) }),
            el("span", { class: "menu-card__cal", text: `kCal ${item.calories}` })
          ])
        ])
      ]);
      grid.appendChild(card);
    });
  }

  function renderCalculator() {
    const list = document.getElementById("calcList");
    const emptyHint = document.getElementById("calcEmptyHint");
    const bagBadge = document.getElementById("headerBagCount");
    const tipSelect = document.getElementById("tipSelect");
    if (!list) return;

    list.textContent = "";
    let totalCount = 0;
    let subtotal = 0;
    let cal = 0;
    let prot = 0;
    let carb = 0;
    let fat = 0;

    const entries = Object.entries(state.bag)
      .map(([id, qty]) => ({ item: DATA.items.find((x) => x.id === id), qty }))
      .filter((entry) => entry.item && entry.qty > 0);

    entries.forEach(({ item, qty }) => {
      const unitPrice = getPrice(item.price);
      totalCount += qty;
      subtotal += unitPrice * qty;
      cal += item.calories * qty;
      prot += item.protein * qty;
      carb += item.carbs * qty;
      fat += item.fat * qty;

      list.appendChild(
        el("div", { class: "calc-item" }, [
          el("div", { class: "calc-item__info" }, [
            el("strong", { text: item.name }),
            el("span", {
              text: `${money(unitPrice)} each • ${item.calories * qty} cal • ${item.protein * qty}g protein`
            })
          ]),
          el("div", { class: "qty-ctrl" }, [
            el("button", {
              type: "button",
              "data-dec": item.id,
              "aria-label": `Decrease quantity of ${item.name}`,
              text: "−"
            }),
            el("span", { style: "min-width:20px; text-align:center; font-weight:700;", text: String(qty) }),
            el("button", {
              type: "button",
              "data-inc": item.id,
              "aria-label": `Increase quantity of ${item.name}`,
              text: "+"
            })
          ])
        ])
      );
    });

    if (emptyHint) emptyHint.style.display = entries.length ? "none" : "block";
    if (bagBadge) bagBadge.textContent = String(totalCount);

    const taxRate = 0.075;
    const tipRate = tipSelect ? Number(tipSelect.value) || 0 : 0.18;
    const tax = subtotal * taxRate;
    const tip = subtotal * tipRate;
    const total = subtotal + tax + tip;

    document.getElementById("sumCal").textContent = String(cal);
    document.getElementById("sumProt").textContent = `${prot}g`;
    document.getElementById("sumCarb").textContent = `${carb}g`;
    document.getElementById("sumFat").textContent = `${fat}g`;
    document.getElementById("sumMode").textContent =
      state.mode === "delivery" ? "Delivery App (+20%)" : "Dine-In (Core)";
    document.getElementById("sumSubtotal").textContent = money(subtotal);
    document.getElementById("sumTax").textContent = money(tax);
    document.getElementById("sumTip").textContent = money(tip);
    document.getElementById("sumTotal").textContent = money(total);
  }

  function renderComparisonTable() {
    const tbody = document.getElementById("comparisonBody");
    if (!tbody) return;
    tbody.textContent = "";

    const sampleIds = [
      "million-dollar-bacon",
      "traditional",
      "tri-fecta",
      "avocado-toast",
      "lemon-ricotta",
      "farmhouse-hash",
      "million-dollar-sandwich",
      "power-breakfast-bowl",
      "morning-meditation"
    ];

    sampleIds
      .map((id) => DATA.items.find((x) => x.id === id))
      .filter(Boolean)
      .forEach((item) => {
        const del = item.price * (1 + DATA.deliveryMarkup);
        const diff = del - item.price;
        tbody.appendChild(
          el("tr", null, [
            el("td", null, [el("strong", { text: item.name })]),
            el("td", { text: item.category }),
            el("td", { text: money(item.price) }),
            el("td", { text: money(del) }),
            el("td", null, [el("span", { class: "diff-pill", text: `+${money(diff)}` })]),
            el("td", { text: `${item.calories} cal` })
          ])
        );
      });
  }

  function renderAuditTables() {
    const compBody = document.getElementById("competitorBody");
    if (compBody) {
      compBody.textContent = "";
      DATA.competitors.forEach((c) => {
        compBody.appendChild(
          el("tr", null, [
            el("td", null, [el("strong", { text: c.source })]),
            el("td", { text: c.focus }),
            el("td", { text: c.strength }),
            el("td", { text: c.gap })
          ])
        );
      });
    }

    const dedupeBody = document.getElementById("dedupeBody");
    if (dedupeBody) {
      dedupeBody.textContent = "";
      DATA.dedupeLog.forEach((d) => {
        dedupeBody.appendChild(
          el("tr", null, [
            el("td", null, [el("strong", { text: d.heading })]),
            el("td", { text: d.seenAcross }),
            el("td", { text: d.decision })
          ])
        );
      });
    }
  }

  function renderFaqs() {
    const list = document.getElementById("faqList");
    if (!list) return;
    list.textContent = "";

    DATA.faqs.forEach((faq, idx) => {
      const item = el("div", { class: "faq-item" + (idx === 0 ? " is-open" : "") }, [
        el("button", {
          type: "button",
          class: "faq-q",
          "aria-expanded": idx === 0 ? "true" : "false"
        }, [
          el("span", { text: faq.q }),
          el("span", { class: "faq-icon", "aria-hidden": "true", text: "+" })
        ]),
        el("div", { class: "faq-a" }, [el("p", { style: "margin:0;", text: faq.a })])
      ]);
      list.appendChild(item);
    });
  }

  function copyOrderSummary() {
    const entries = Object.entries(state.bag)
      .map(([id, qty]) => ({ item: DATA.items.find((x) => x.id === id), qty }))
      .filter((e) => e.item && e.qty > 0);

    if (!entries.length) {
      showToast("Add items first before copying your summary");
      return;
    }

    const lines = [
      `First Watch Order Summary (${state.mode === "delivery" ? "Delivery Est. +20%" : "Dine-In Core Est."})`,
      "----------------------------------------"
    ];
    let sub = 0;
    let cal = 0;
    entries.forEach(({ item, qty }) => {
      const lineTotal = getPrice(item.price) * qty;
      sub += lineTotal;
      cal += item.calories * qty;
      lines.push(`${qty}x ${item.name} — ${money(lineTotal)} (${item.calories * qty} cal)`);
    });
    const totalText = document.getElementById("sumTotal").textContent;
    lines.push("----------------------------------------");
    lines.push(`Subtotal: ${money(sub)} | Total Calories: ${cal} cal`);
    lines.push(`Estimated Total (w/ tax & tip): ${totalText}`);

    const text = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("Order summary copied to clipboard!"),
        () => showToast("Copy failed — please allow clipboard permission")
      );
    } else {
      showToast("Clipboard not available in this browser");
    }
  }

  function resetAllFilters() {
    state.category = "All";
    state.diet = "";
    state.query = "";
    state.sort = "featured";

    const search = document.getElementById("heroSearch");
    if (search) search.value = "";
    const sort = document.getElementById("sortSelect");
    if (sort) sort.value = "featured";

    document.querySelectorAll("[data-diet]").forEach((b) => b.classList.remove("is-active"));
    renderCategoryPills();
    renderMenu();
  }

  function bindEvents() {
    // Live search
    const heroSearch = document.getElementById("heroSearch");
    if (heroSearch) {
      heroSearch.addEventListener("input", (e) => {
        state.query = e.target.value;
        renderMenu();
      });
    }

    // Sort select
    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) {
      sortSelect.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderMenu();
      });
    }

    // Tip select
    const tipSelect = document.getElementById("tipSelect");
    if (tipSelect) {
      tipSelect.addEventListener("change", renderCalculator);
    }

    // Reset button
    const resetBtn = document.getElementById("resetFilters");
    if (resetBtn) resetBtn.addEventListener("click", resetAllFilters);

    // Copy & Clear bag
    const copyBtn = document.getElementById("copySummaryBtn");
    if (copyBtn) copyBtn.addEventListener("click", copyOrderSummary);

    const clearBtn = document.getElementById("clearBagBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.bag = {};
        saveStorage(STORAGE_KEYS.bag, state.bag);
        renderCalculator();
        showToast("Meal bag cleared");
      });
    }

    // Mobile menu toggle
    const menuToggle = document.getElementById("menuToggle");
    const mainNav = document.getElementById("mainNav");
    if (menuToggle && mainNav) {
      menuToggle.addEventListener("click", () => {
        const open = mainNav.classList.toggle("is-open");
        menuToggle.setAttribute("aria-expanded", String(open));
      });
      mainNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          mainNav.classList.remove("is-open");
          menuToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    // Delegated click handler (secure, zero inline handlers)
    document.addEventListener("click", (e) => {
      const target = e.target.closest("button, a[data-jump-cat]");
      if (!target) return;

      if (target.hasAttribute("data-mode")) {
        setMode(target.getAttribute("data-mode"));
        return;
      }

      if (target.hasAttribute("data-cat")) {
        state.category = target.getAttribute("data-cat");
        renderCategoryPills();
        renderMenu();
        return;
      }

      if (target.hasAttribute("data-jump-cat")) {
        const cat = target.getAttribute("data-jump-cat");
        state.category = cat;
        renderCategoryPills();
        renderMenu();
        document.getElementById("full-menu")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      if (target.hasAttribute("data-diet")) {
        const diet = target.getAttribute("data-diet");
        state.diet = state.diet === diet ? "" : diet;
        document.querySelectorAll("[data-diet]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.getAttribute("data-diet") === state.diet);
        });
        renderMenu();
        return;
      }

      if (target.hasAttribute("data-add")) {
        addToBag(target.getAttribute("data-add"));
        return;
      }

      if (target.hasAttribute("data-inc")) {
        updateQty(target.getAttribute("data-inc"), 1);
        return;
      }

      if (target.hasAttribute("data-dec")) {
        updateQty(target.getAttribute("data-dec"), -1);
        return;
      }

      if (target.hasAttribute("data-fav")) {
        toggleFav(target.getAttribute("data-fav"));
        return;
      }

      if (target.hasAttribute("data-reset")) {
        resetAllFilters();
        return;
      }

      if (target.hasAttribute("data-audit-tab")) {
        const tab = target.getAttribute("data-audit-tab");
        document.querySelectorAll("[data-audit-tab]").forEach((btn) => {
          const active = btn.getAttribute("data-audit-tab") === tab;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", String(active));
        });
        document.getElementById("tab-sources")?.classList.toggle("is-active", tab === "sources");
        document.getElementById("tab-dedupe")?.classList.toggle("is-active", tab === "dedupe");
        return;
      }

      if (target.hasAttribute("data-sort-protein")) {
        state.sort = "protein-desc";
        state.category = "All";
        const sortSelect = document.getElementById("sortSelect");
        if (sortSelect) sortSelect.value = "protein-desc";
        renderCategoryPills();
        renderMenu();
        document.getElementById("full-menu")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      if (target.id === "runPickerBtn") {
        runBrunchPicker();
        return;
      }

      if (target.classList.contains("faq-q")) {
        const item = target.closest(".faq-item");
        if (!item) return;
        const open = item.classList.toggle("is-open");
        target.setAttribute("aria-expanded", String(open));
      }
    });
  }

  function updateBillSplitter() {
    const bill = Number(document.getElementById("splitBill")?.value) || 0;
    const people = Math.max(1, Number(document.getElementById("splitPeople")?.value) || 1);
    const taxPct = Number(document.getElementById("splitTax")?.value) || 0;
    const tipPct = Number(document.getElementById("splitTip")?.value) || 0;
    const grand = bill * (1 + taxPct / 100 + tipPct / 100);
    const each = grand / people;
    const gEl = document.getElementById("splitGrand");
    const eEl = document.getElementById("splitEach");
    if (gEl) gEl.textContent = money(grand);
    if (eEl) eEl.textContent = money(each);
  }

  function runBrunchPicker() {
    const mood = document.getElementById("pickMood")?.value || "any";
    const diet = document.getElementById("pickDiet")?.value || "any";
    const box = document.getElementById("pickerResults");
    if (!box) return;
    box.textContent = "";

    let pool = DATA.items.slice();
    if (diet !== "any") {
      const dMatch = pool.filter((x) => x.tags.includes(diet));
      if (dMatch.length) pool = dMatch;
    }

    if (mood === "sweet") {
      pool.sort((a, b) => (b.category === "From The Griddle" ? 1 : 0) - (a.category === "From The Griddle" ? 1 : 0) || b.carbs - a.carbs);
    } else if (mood === "fresh") {
      pool.sort((a, b) => a.calories - b.calories);
    } else if (mood === "savory") {
      pool.sort((a, b) => b.protein - a.protein);
    } else {
      pool.sort((a, b) => (a.popularRank ?? 99) - (b.popularRank ?? 99));
    }

    pool.slice(0, 3).forEach((item) => {
      box.appendChild(
        el("div", { class: "calc-item" }, [
          el("div", { class: "calc-item__info" }, [
            el("strong", { text: item.name }),
            el("span", { text: `${money(getPrice(item.price))} • ${item.calories} cal • ${item.protein}g protein` })
          ]),
          el("button", {
            type: "button",
            class: "btn btn-primary btn-sm",
            "data-add": item.id,
            text: "+ Add"
          })
        ])
      );
    });
  }

  // Initialize
  const statItemCount = document.getElementById("statItemCount");
  if (statItemCount) statItemCount.textContent = String(DATA.items.length);

  renderCategoryPills();
  renderComparisonTable();
  renderAuditTables();
  renderFaqs();
  setMode(state.mode);
  bindEvents();
  ["splitBill", "splitPeople", "splitTax", "splitTip"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateBillSplitter);
  });
  updateBillSplitter();
  runBrunchPicker();
})();
