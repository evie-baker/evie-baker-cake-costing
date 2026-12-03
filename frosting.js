(function () {
  const INGREDIENTS_KEY = "evieBakerIngredients";
  const RECIPES_KEY = "evieBakerRecipes";
  const FROSTINGS_KEY = "evieBakerFrostingRecipes";
  const UNITS = ["g", "kg", "ml", "L", "pcs", "each", "tablespoon", "teaspoon", "cup"];
  const DIAMETERS = [4, 5, 6, 7, 8, 9, 10, 12];
  const $ = id => document.getElementById(id);
  const els = {
    editor: $("frostingEditor"), form: $("frostingForm"), id: $("frostingId"), name: $("frostingName"),
    lines: $("frostingLines"), yieldQuantity: $("frostingYieldQuantity"), yieldUnit: $("frostingYieldUnit"),
    usages: $("frostingUsages"), error: $("frostingFormError"), list: $("frostingList"), empty: $("frostingEmpty"),
    search: $("frostingSearch"), detail: $("frostingDetail"), cakeSelect: $("pricingCakeSelect"),
    cakeNote: $("cakeMatchNote"), cakeRows: $("cakeFrostingRows"), cakeTotal: $("cakeFrostingTotal")
  };
  let ingredients = readArray(INGREDIENTS_KEY);
  let cakeRecipes = readArray(RECIPES_KEY);
  let frostings = readArray(FROSTINGS_KEY);

  function readArray(key) { try { const data = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(data) ? data : []; } catch { return []; } }
  function save() { localStorage.setItem(FROSTINGS_KEY, JSON.stringify(frostings)); }
  function uid() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  function norm(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function label(unit) { return ({ g: "g", kg: "kg", ml: "ml", L: "L", pcs: "pcs", each: "each", tablespoon: "tablespoon", teaspoon: "teaspoon", cup: "cup" })[norm(unit)] || unit; }
  function dim(unit) { unit = norm(unit); if (["g", "kg"].includes(unit)) return "mass"; if (["ml", "L", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume"; if (["pcs", "each"].includes(unit)) return "count"; return null; }
  function base(q, unit) { const factor = { g: 1, kg: 1000, ml: 1, L: 1000, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 }[norm(unit)]; return Number(q) * factor; }
  function money(n) { return `GHS ${Number(n || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  function num(n) { return Number(n).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
  function option(select, text, value) { select.add(new Option(text, value)); }
  function fillUnitSelect(select, selected = "") { select.replaceChildren(); UNITS.forEach(unit => option(select, label(unit), unit)); if (UNITS.includes(norm(selected))) select.value = norm(selected); }
  function createField(title, control) { const wrap = document.createElement("div"); wrap.className = "field"; const lab = document.createElement("label"); lab.textContent = title; lab.htmlFor = control.id; wrap.append(lab, control); return wrap; }
  function makeInput(className, value = "", type = "number") { const input = document.createElement("input"); input.type = type; input.className = className; input.value = value; if (type === "number") { input.min = "0.0001"; input.step = "any"; } return input; }

  function makeIngredientLine(line = {}) {
    const row = document.createElement("div"); row.className = "recipe-line";
    const select = document.createElement("select"); select.className = "frosting-ingredient"; option(select, "Choose ingredient", "");
    ingredients.forEach(ingredient => option(select, ingredient.name, ingredient.id)); select.value = line.ingredientId || "";
    const quantity = makeInput("frosting-quantity", line.quantity ?? ""); quantity.placeholder = "Quantity";
    const unit = document.createElement("select"); unit.className = "frosting-unit"; fillUnitSelect(unit, line.unit || "g");
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete recipe-remove"; remove.textContent = "×"; remove.title = "Remove ingredient"; remove.setAttribute("aria-label", "Remove ingredient"); remove.addEventListener("click", () => row.remove());
    row.append(createField("Ingredient", select), createField("Amount", quantity), createField("Unit", unit), remove); return row;
  }
  function makeUsageRow(usage = {}) {
    const row = document.createElement("div"); row.className = "frosting-usage-row";
    const diameter = document.createElement("select"); diameter.className = "usage-diameter"; option(diameter, "Diameter", ""); DIAMETERS.forEach(d => option(diameter, `${d} inches`, String(d))); diameter.value = usage.diameterInches ? String(usage.diameterInches) : "";
    const layers = makeInput("usage-layers", usage.layers ?? ""); layers.min = "1"; layers.step = "1"; layers.placeholder = "Layers";
    const purpose = document.createElement("input"); purpose.type = "text"; purpose.className = "usage-purpose"; purpose.maxLength = 60; purpose.placeholder = "Use (e.g. outside coverage)"; purpose.value = usage.purpose || "";
    const amount = makeInput("usage-quantity", usage.quantity ?? ""); amount.placeholder = "Amount";
    const unit = document.createElement("select"); unit.className = "usage-unit"; fillUnitSelect(unit, usage.unit || els.yieldUnit.value || "ml");
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = "Remove size usage"; remove.setAttribute("aria-label", "Remove size usage"); remove.addEventListener("click", () => row.remove());
    row.append(createField("Cake diameter", diameter), createField("Layers", layers), createField("Usage type", purpose), createField("Frosting used", amount), createField("Unit", unit), remove); return row;
  }
  function resetEditor() { els.form.reset(); els.id.value = ""; els.lines.replaceChildren(); els.usages.replaceChildren(); els.error.textContent = ""; els.yieldUnit.value = "ml"; $("frostingFormTitle").textContent = "Create frosting recipe"; $("saveFrostingButton").textContent = "Save frosting"; }
  function openEditor(item = null) {
    if (!ingredients.length) { alert("Please add ingredients in the Ingredients section first."); return; }
    resetEditor(); els.editor.hidden = false; els.detail.hidden = true;
    if (item) {
      els.id.value = item.id; els.name.value = item.name; els.yieldQuantity.value = item.yield?.quantity ?? "";
      fillUnitSelect(els.yieldUnit, item.yield?.unit || "ml");
      (item.lines || []).forEach(line => els.lines.append(makeIngredientLine(line)));
      (item.usages || []).forEach(usage => els.usages.append(makeUsageRow(usage)));
      $("frostingFormTitle").textContent = "Edit frosting recipe"; $("saveFrostingButton").textContent = "Update frosting";
    } else els.lines.append(makeIngredientLine());
    els.editor.scrollIntoView({ behavior: "smooth", block: "start" }); els.name.focus();
  }
  function frostingBatchCost(item) {
    return (item.lines || []).reduce((total, line) => {
      const ingredient = ingredients.find(entry => entry.id === line.ingredientId);
      if (!ingredient || dim(ingredient.unit) !== dim(line.unit)) return total;
      const purchasedBase = base(ingredient.quantity, ingredient.unit);
      return total + (purchasedBase > 0 ? Number(ingredient.price) / purchasedBase * base(line.quantity, line.unit) : 0);
    }, 0);
  }
  function renderLibrary() {
    const query = els.search.value.trim().toLowerCase(); const shown = frostings.filter(item => item.name.toLowerCase().includes(query)); els.list.replaceChildren();
    shown.forEach(item => {
      const card = document.createElement("article"); card.className = "recipe-card frosting-card";
      const info = document.createElement("div"); info.className = "recipe-card-info"; const title = document.createElement("h4"); title.textContent = item.name;
      const summary = document.createElement("p"); summary.textContent = `${(item.lines || []).length} batch ingredients · Yield ${num(item.yield.quantity)} ${label(item.yield.unit)} · ${(item.usages || []).length} saved cake-size ${item.usages?.length === 1 ? "usage" : "usages"}`; info.append(title, summary);
      const total = document.createElement("div"); total.className = "recipe-total"; const batchLabel = document.createElement("span"); batchLabel.className = "detail-label"; batchLabel.textContent = "BATCH COST"; const cost = document.createElement("strong"); cost.textContent = money(frostingBatchCost(item)); total.append(batchLabel, cost);
      const actions = document.createElement("div"); actions.className = "card-actions"; const view = document.createElement("button"); view.type = "button"; view.className = "button button-secondary button-small"; view.textContent = "Open"; view.addEventListener("click", () => showDetail(item));
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "icon-button"; edit.textContent = "✎"; edit.title = `Edit ${item.name}`; edit.setAttribute("aria-label", `Edit ${item.name}`); edit.addEventListener("click", () => openEditor(item));
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = `Delete ${item.name}`; remove.setAttribute("aria-label", `Delete ${item.name}`); remove.addEventListener("click", () => { if (!confirm(`Delete frosting recipe “${item.name}”?`)) return; frostings = frostings.filter(entry => entry.id !== item.id); save(); renderLibrary(); refreshPricing(); els.detail.hidden = true; });
      actions.append(view, edit, remove); card.append(info, total, actions); els.list.append(card);
    });
    els.empty.hidden = shown.length > 0;
  }
  function showDetail(item) {
    els.detail.replaceChildren(); els.detail.hidden = false;
    const heading = document.createElement("div"); heading.className = "recipe-detail-heading"; const title = document.createElement("h3"); title.textContent = item.name; const close = document.createElement("button"); close.type = "button"; close.className = "button button-secondary button-small"; close.textContent = "Close"; close.addEventListener("click", () => { els.detail.hidden = true; }); heading.append(title, close);
    const yieldText = document.createElement("p"); yieldText.className = "cake-size-detail"; yieldText.textContent = `Finished batch yield: ${num(item.yield.quantity)} ${label(item.yield.unit)} · Batch cost: ${money(frostingBatchCost(item))}`;
    const table = document.createElement("div"); table.className = "recipe-cost-table";
    (item.lines || []).forEach(line => { const row = document.createElement("div"); row.className = "recipe-cost-row"; const ingredient = ingredients.find(entry => entry.id === line.ingredientId); const n = document.createElement("span"); n.textContent = ingredient?.name || "Ingredient unavailable"; const q = document.createElement("span"); q.textContent = `${num(line.quantity)} ${label(line.unit)}`; const p = document.createElement("span"); p.textContent = ingredient && dim(ingredient.unit) === dim(line.unit) ? money(Number(ingredient.price) / base(ingredient.quantity, ingredient.unit) * base(line.quantity, line.unit)) : "Unavailable"; row.append(n, q, p); table.append(row); });
    const uses = document.createElement("div"); uses.className = "usage-summary"; const uh = document.createElement("h4"); uh.textContent = "Recorded cake-size usage"; uses.append(uh);
    if (!(item.usages || []).length) { const p = document.createElement("p"); p.className = "helper-text"; p.textContent = "No size-specific usage amounts recorded."; uses.append(p); }
    (item.usages || []).forEach(use => { const p = document.createElement("p"); p.textContent = `${use.diameterInches}-inch · ${use.layers} ${Number(use.layers) === 1 ? "layer" : "layers"}${use.purpose ? ` · ${use.purpose}` : ""}: ${num(use.quantity)} ${label(use.unit)}`; uses.append(p); });
    els.detail.append(heading, yieldText, table, uses); els.detail.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function getRecipeLines() {
    return [...els.lines.querySelectorAll(".recipe-line")].map(row => ({ ingredientId: row.querySelector(".frosting-ingredient").value, quantity: Number(row.querySelector(".frosting-quantity").value), unit: row.querySelector(".frosting-unit").value }));
  }
  function getUsageLines() {
    return [...els.usages.querySelectorAll(".frosting-usage-row")].map(row => ({ diameterInches: Number(row.querySelector(".usage-diameter").value), layers: Number(row.querySelector(".usage-layers").value), purpose: row.querySelector(".usage-purpose").value.trim(), quantity: Number(row.querySelector(".usage-quantity").value), unit: row.querySelector(".usage-unit").value }));
  }
  els.form.addEventListener("submit", event => {
    event.preventDefault(); els.error.textContent = "";
    const name = els.name.value.trim(), lines = getRecipeLines(), usages = getUsageLines();
    if (!name) { els.error.textContent = "Enter a frosting name."; return; }
    if (!lines.length || lines.some(line => !line.ingredientId || !Number.isFinite(line.quantity) || line.quantity <= 0)) { els.error.textContent = "Add at least one ingredient with a valid amount."; return; }
    for (const line of lines) { const ing = ingredients.find(item => item.id === line.ingredientId); if (!ing || dim(ing.unit) !== dim(line.unit)) { els.error.textContent = "An ingredient unit does not match the saved ingredient price type. Please choose a compatible unit."; return; } }
    const yieldQuantity = Number(els.yieldQuantity.value), yieldUnit = els.yieldUnit.value;
    if (!(yieldQuantity > 0) || !yieldUnit) { els.error.textContent = "Enter the finished frosting batch yield and unit."; return; }
    if (usages.some(use => !(use.diameterInches > 0) || !(use.layers > 0) || !Number.isInteger(use.layers) || !(use.quantity > 0) || dim(use.unit) !== dim(yieldUnit))) { els.error.textContent = "Complete each cake size usage. Its unit must match the finished frosting yield type."; return; }
    const item = { id: els.id.value || uid(), name, lines, yield: { quantity: yieldQuantity, unit: yieldUnit }, usages };
    if (els.id.value) frostings = frostings.map(old => old.id === item.id ? item : old); else frostings.unshift(item);
    save(); els.editor.hidden = true; resetEditor(); renderLibrary(); refreshPricing();
  });
  $("newFrostingButton").addEventListener("click", () => openEditor());
  $("addFrostingIngredient").addEventListener("click", () => els.lines.append(makeIngredientLine()));
  $("addFrostingUsage").addEventListener("click", () => els.usages.append(makeUsageRow()));
  $("cancelFrostingButton").addEventListener("click", () => { els.editor.hidden = true; resetEditor(); });
  els.search.addEventListener("input", renderLibrary);
  fillUnitSelect(els.yieldUnit, "ml");

  function cakeSize(recipe) { const size = recipe?.cakeSize || recipe?.sizeConfiguration; return size && Number(size.diameterInches) > 0 && Number(size.layers) > 0 ? size : null; }
  function refreshPricing() {
    cakeRecipes = readArray(RECIPES_KEY); ingredients = readArray(INGREDIENTS_KEY); frostings = readArray(FROSTINGS_KEY);
    const current = els.cakeSelect.value; els.cakeSelect.replaceChildren(); option(els.cakeSelect, "Choose a cake recipe", "");
    cakeRecipes.forEach(recipe => option(els.cakeSelect, `${recipe.name}${cakeSize(recipe) ? ` · ${cakeSize(recipe).diameterInches}-inch, ${cakeSize(recipe).layers} layer${Number(cakeSize(recipe).layers) === 1 ? "" : "s"}` : " · size not set"}`, recipe.id));
    if (cakeRecipes.some(recipe => recipe.id === current)) els.cakeSelect.value = current;
    updateCakeNote();
  }
  function exactUsage(frosting, size) {
    if (!size) return [];
    return (frosting.usages || []).filter(use => Number(use.diameterInches) === Number(size.diameterInches) && Number(use.layers) === Number(size.layers));
  }
  function makeCakeRow(saved = {}) {
    const row = document.createElement("div"); row.className = "cake-frosting-row";
    const frostingSelect = document.createElement("select"); frostingSelect.className = "cake-frosting-select"; option(frostingSelect, "Choose frosting", ""); frostings.forEach(item => option(frostingSelect, item.name, item.id)); frostingSelect.value = saved.frostingId || "";
    const useSelect = document.createElement("select"); useSelect.className = "cake-usage-select";
    const amount = makeInput("cake-frosting-amount", saved.quantity ?? ""); amount.placeholder = "Actual amount";
    const unit = document.createElement("select"); unit.className = "cake-frosting-unit";
    const suggestion = document.createElement("p"); suggestion.className = "usage-suggestion";
    const cost = document.createElement("strong"); cost.className = "cake-frosting-cost"; cost.textContent = money(0);
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = "Remove frosting"; remove.setAttribute("aria-label", "Remove frosting");
    function updateUsageOptions(keepAmount = false) {
      const frosting = frostings.find(item => item.id === frostingSelect.value); const recipe = cakeRecipes.find(item => item.id === els.cakeSelect.value); const size = cakeSize(recipe); const usages = exactUsage(frosting, size);
      useSelect.replaceChildren(); option(useSelect, size ? "Choose recorded use (optional)" : "Cake size not set", "");
      usages.forEach((use, i) => option(useSelect, `${use.purpose || "Recorded use"}: ${num(use.quantity)} ${label(use.unit)}`, String(i)));
      fillUnitSelect(unit, frosting?.yield?.unit || "ml");
      const compatible = frosting && dim(unit.value) === dim(frosting.yield.unit);
      unit.disabled = !frosting;
      if (!keepAmount) amount.value = "";
      suggestion.textContent = frosting && size && !usages.length ? `No saved usage for ${size.diameterInches}-inch, ${size.layers} layer${Number(size.layers) === 1 ? "" : "s"}. Enter the amount you want; no estimate has been assumed.` : frosting && !size ? "This cake recipe has no saved diameter and layer count. Enter frosting amount manually." : "Choose a recorded usage to copy its quantity, or enter your own amount.";
      updateRowCost();
    }
    function updateRowCost() {
      const frosting = frostings.find(item => item.id === frostingSelect.value); const q = Number(amount.value);
      if (!frosting || !q || dim(unit.value) !== dim(frosting.yield.unit)) { cost.textContent = money(0); return; }
      const batchBase = base(frosting.yield.quantity, frosting.yield.unit);
      const usedBase = base(q, unit.value);
      cost.textContent = money(batchBase > 0 ? frostingBatchCost(frosting) / batchBase * usedBase : 0);
    }
    frostingSelect.addEventListener("change", () => updateUsageOptions());
    useSelect.addEventListener("change", () => {
      const frosting = frostings.find(item => item.id === frostingSelect.value); const size = cakeSize(cakeRecipes.find(item => item.id === els.cakeSelect.value)); const uses = exactUsage(frosting, size); const use = uses[Number(useSelect.value)];
      if (use) { amount.value = use.quantity; unit.value = norm(use.unit); }
      updateRowCost();
    });
    amount.addEventListener("input", updateRowCost); unit.addEventListener("change", updateRowCost);
    remove.addEventListener("click", () => { row.remove(); updateCakeTotal(); });
    row.append(createField("Frosting", frostingSelect), createField("Saved usage", useSelect), createField("Amount used", amount), createField("Unit", unit), createField("Cost", cost), remove, suggestion);
    if (saved.frostingId) updateUsageOptions(true); else updateUsageOptions();
    return row;
  }
  function updateCakeNote() {
    const recipe = cakeRecipes.find(item => item.id === els.cakeSelect.value), size = cakeSize(recipe);
    els.cakeNote.textContent = !recipe ? "Choose a cake recipe. If it has no saved size, enter frosting amounts manually." : size ? `Selected cake reference: ${size.diameterInches}-inch · ${size.layers} layer${Number(size.layers) === 1 ? "" : "s"}. Only matching, explicitly saved frosting usage amounts will be suggested.` : "This cake recipe has no saved diameter and layer count. You can still add frostings and enter the amounts manually.";
    [...els.cakeRows.querySelectorAll(".cake-frosting-row")].forEach(row => row.querySelector(".cake-frosting-select").dispatchEvent(new Event("change")));
  }
  function updateCakeTotal() {
    let total = 0;
    els.cakeRows.querySelectorAll(".cake-frosting-row").forEach(row => {
      const frosting = frostings.find(item => item.id === row.querySelector(".cake-frosting-select").value);
      const q = Number(row.querySelector(".cake-frosting-amount").value), unit = row.querySelector(".cake-frosting-unit").value;
      if (frosting && q > 0 && dim(unit) === dim(frosting.yield.unit)) {
        total += frostingBatchCost(frosting) / base(frosting.yield.quantity, frosting.yield.unit) * base(q, unit);
      }
    });
    els.cakeTotal.textContent = `Frosting total: ${money(total)}`;
  }
  // Recalculate all displayed row costs and the cake total after any user changes.
  els.cakeRows.addEventListener("input", updateCakeTotal);
  els.cakeRows.addEventListener("change", updateCakeTotal);
  els.cakeSelect.addEventListener("change", updateCakeNote);
  $("addCakeFrosting").addEventListener("click", () => { els.cakeRows.append(makeCakeRow()); updateCakeTotal(); });
  const originalMakeCakeRow = makeCakeRow;
  // Ensure the total is refreshed as the row's unit, amount, or frosting selection changes.
  els.cakeRows.addEventListener("click", event => { if (event.target.closest(".cake-frosting-row")) setTimeout(updateCakeTotal, 0); });
  refreshPricing(); renderLibrary();
})();
