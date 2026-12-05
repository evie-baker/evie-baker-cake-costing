(function () {
  const RECIPES_KEY = "evieBakerRecipes";
  const COSTINGS_KEY = "evieBakerCostings";
  const $ = id => document.getElementById(id);
  const selector = $("costingSpongeRecipe");
  const lineHost = $("costingSpongeLines");
  const hint = $("spongeCostingHint");
  const cakeLayers = $("costingLayers");
  const cakeDiameter = $("costingDiameter");
  const cakeHeight = $("costingHeight");
  const costingError = $("costingError");
  const legacyField = selector.closest(".field");
  const block = lineHost.closest(".costing-block");
  const state = { groups: [], recipes: [] };

  function read(key) { try { const data = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(data) ? data : []; } catch { return []; } }
  function norm(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function dim(unit) {
    unit = norm(unit);
    if (["g", "kg"].includes(unit)) return "mass";
    if (["ml", "L", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume";
    if (["pcs", "each"].includes(unit)) return "count";
    return null;
  }
  function toBase(quantity, unit) {
    return Number(quantity) * ({ g: 1, kg: 1000, ml: 1, L: 1000, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 }[norm(unit)] || NaN);
  }
  function label(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function money(value) { return `GHS ${Number(value || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  function number(value) { return Number(value || 0).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
  function complete(size) { return size && Number(size.diameterInches) > 0 && Number(size.finishedHeightInches) > 0 && Number(size.layers) > 0; }
  function sourceSize(recipe) { return recipe?.cakeSize || recipe?.sizeConfiguration || null; }
  function targetSize() { return { diameterInches: Number(cakeDiameter.value), layers: Number(cakeLayers.value), finishedHeightInches: Number(cakeHeight.value) }; }
  function estimateFactor(recipe, assignedLayers) {
    const source = sourceSize(recipe), target = targetSize();
    if (!complete(source) || !complete(target) || !Number.isInteger(target.layers) || !Number.isInteger(assignedLayers) || assignedLayers < 1) return 1;
    // Match the existing diameter² × finished-height scaler, then allocate only this recipe's share of the total cake height.
    return (target.diameterInches / Number(source.diameterInches)) ** 2
      * (target.finishedHeightInches / Number(source.finishedHeightInches))
      * (assignedLayers / target.layers);
  }
  function findRecipe(id) { return state.recipes.find(recipe => recipe.id === id); }
  function costFor(line, quantity) {
    const ingredient = state.ingredients.find(item => item.id === line.ingredientId);
    if (!ingredient || dim(ingredient.unit) !== dim(line.unit)) return null;
    const purchaseBase = toBase(ingredient.quantity, ingredient.unit);
    return purchaseBase > 0 ? Number(ingredient.price) / purchaseBase * toBase(quantity, line.unit) : null;
  }
  state.ingredients = read("evieBakerIngredients");

  const controls = document.createElement("div");
  controls.className = "multi-sponge-controls";
  controls.innerHTML = `<p class="costing-hint">Add each sponge flavour once, then set how many cake layers use it. Scaled quantities are estimates based on the saved recipe size and this cake's size.</p><div class="multi-sponge-groups" id="multiSpongeGroups"></div><div class="multi-sponge-footer"><button class="button button-secondary button-small" id="addSpongeRecipe" type="button">+ Add sponge recipe</button><span id="spongeLayerStatus" class="sponge-layer-status" aria-live="polite">Assign the cake layers to sponge recipes.</span></div>`;
  if (legacyField) legacyField.hidden = true;
  block.insertBefore(controls, hint);
  const groupsHost = $("multiSpongeGroups");
  const layerStatus = $("spongeLayerStatus");

  function announceTotals() {
    // The existing costing calculator owns all subtotals and selling-price maths.
    const trigger = document.getElementById("overheadAmount");
    if (trigger) trigger.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function recipeOptions(select, currentId) {
    const usedIds = new Set(state.groups.filter(group => group !== currentId && group.recipeId).map(group => group.recipeId));
    select.replaceChildren(new Option("Choose a sponge recipe", ""));
    state.recipes.forEach(recipe => {
      if (!usedIds.has(recipe.id)) select.add(new Option(recipe.name, recipe.id));
    });
    if (state.recipes.some(recipe => recipe.id === currentId.recipeId)) select.value = currentId.recipeId;
  }
  function updateLayerStatus() {
    const total = Number(cakeLayers.value);
    const assigned = state.groups.reduce((sum, group) => sum + (Number(group.layerInput.value) || 0), 0);
    const whole = Number.isInteger(total) && total > 0 && state.groups.every(group => !group.recipeId || (Number.isInteger(Number(group.layerInput.value)) && Number(group.layerInput.value) > 0));
    const valid = whole && assigned === total;
    layerStatus.textContent = !total ? "Enter the cake's total layer count above." : `Assigned sponge layers: ${assigned} of ${total}${valid ? " — complete" : " — must match"}.`;
    layerStatus.classList.toggle("is-valid", valid);
    layerStatus.classList.toggle("is-invalid", !valid && (assigned > 0 || state.groups.some(group => group.recipeId)));
    return valid;
  }
  function renderGroupIngredients(group) {
    group.ingredients.replaceChildren();
    const recipe = findRecipe(group.recipeId);
    if (!recipe) { group.subtotal.textContent = "Recipe cost: GHS 0.00"; return; }
    const assigned = Number(group.layerInput.value);
    const target = targetSize();
    const factor = estimateFactor(recipe, assigned);
    const source = sourceSize(recipe);
    group.description.textContent = complete(source) && complete(target)
      ? `${number(assigned)} layer(s) · size multiplier ${number(factor)}× · editable estimate`
      : `${number(assigned)} layer(s) · saved base size unavailable; original recipe amounts shown`;
    (recipe.lines || []).forEach(line => {
      const ingredient = state.ingredients.find(item => item.id === line.ingredientId);
      const ingredientName = ingredient?.name || "Ingredient unavailable";
      const suggested = Number(line.quantity) * factor;
      const row = document.createElement("div");
      row.className = "cost-line multi-sponge-line";
      row.dataset.kind = "sponge";
      row.dataset.recipeId = recipe.id;
      row.dataset.recipeName = recipe.name;
      row.dataset.recipeLayers = String(assigned || 0);
      const name = document.createElement("span"); name.className = "cost-line-name"; name.textContent = `${recipe.name} — ${ingredientName}`;
      const quantity = document.createElement("input"); quantity.type = "number"; quantity.min = "0"; quantity.step = "any"; quantity.className = "cost-line-quantity"; quantity.value = suggested; quantity.setAttribute("aria-label", `${recipe.name} ${ingredientName} quantity`);
      const unit = document.createElement("span"); unit.className = "cost-line-unit"; unit.textContent = label(line.unit);
      const price = document.createElement("input"); price.type = "number"; price.min = "0"; price.step = "any"; price.className = "cost-line-price"; price.value = (costFor(line, suggested) || 0).toFixed(2); price.setAttribute("aria-label", `${recipe.name} ${ingredientName} cost in GHS`);
      quantity.addEventListener("input", () => { const cost = costFor(line, Number(quantity.value)); price.value = cost === null ? "0.00" : cost.toFixed(2); announceTotals(); });
      price.addEventListener("input", announceTotals);
      row.append(name, quantity, unit, price);
      group.ingredients.append(row);
    });
    function updateGroupTotal() {
      const sum = [...group.ingredients.querySelectorAll(".cost-line-price")].reduce((acc, input) => acc + (Number(input.value) || 0), 0);
      group.subtotal.textContent = `${recipe.name} (${number(assigned)} layer${assigned === 1 ? "" : "s"}): ${money(sum)}`;
    }
    group.ingredients.addEventListener("input", updateGroupTotal);
    updateGroupTotal();
  }
  function renderGroups() {
    state.recipes = read(RECIPES_KEY);
    state.ingredients = read("evieBakerIngredients");
    groupsHost.replaceChildren();
    state.groups.forEach((group, index) => {
      const card = document.createElement("article"); card.className = "multi-sponge-card";
      const header = document.createElement("div"); header.className = "multi-sponge-card-heading";
      const numberLabel = document.createElement("span"); numberLabel.className = "sponge-flavour-number"; numberLabel.textContent = `Sponge ${index + 1}`;
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = "Remove sponge recipe"; remove.setAttribute("aria-label", "Remove sponge recipe");
      header.append(numberLabel, remove);
      const fields = document.createElement("div"); fields.className = "multi-sponge-fields";
      const recipeField = document.createElement("label"); recipeField.className = "field"; recipeField.append(document.createTextNode("Sponge recipe"));
      const select = document.createElement("select"); select.className = "multi-sponge-recipe"; recipeOptions(select, group); recipeField.append(select);
      const layersField = document.createElement("label"); layersField.className = "field"; layersField.append(document.createTextNode("Layers using this recipe"));
      const layers = document.createElement("input"); layers.type = "number"; layers.min = "1"; layers.step = "1"; layers.placeholder = "e.g. 1"; layers.value = group.layers || ""; layers.className = "multi-sponge-layer-count"; layersField.append(layers);
      fields.append(recipeField, layersField);
      const description = document.createElement("p"); description.className = "costing-hint multi-sponge-description";
      const ingredientHost = document.createElement("div"); ingredientHost.className = "multi-sponge-ingredients costing-lines";
      const subtotal = document.createElement("div"); subtotal.className = "category-subtotal multi-sponge-subtotal"; subtotal.textContent = "Recipe cost: GHS 0.00";
      group.layerInput = layers; group.description = description; group.ingredients = ingredientHost; group.subtotal = subtotal;
      select.addEventListener("change", () => {
        group.recipeId = select.value;
        // Refresh option lists so a recipe cannot be selected twice.
        renderGroups();
      });
      layers.addEventListener("input", () => { renderGroupIngredients(group); updateLayerStatus(); });
      remove.addEventListener("click", () => { state.groups = state.groups.filter(item => item !== group); renderGroups(); });
      card.append(header, fields, description, ingredientHost, subtotal); groupsHost.append(card);
      renderGroupIngredients(group);
    });
    updateLayerStatus();
    announceTotals();
  }
  function addGroup() {
    state.groups.push({ recipeId: "", layers: "", layerInput: null, description: null, ingredients: null, subtotal: null });
    renderGroups();
  }
  function resetGroups() { state.groups = []; renderGroups(); }

  // Keep the existing costing screen's selector, size scaling, totals, and snapshot writer intact.
  $("addSpongeRecipe").addEventListener("click", addGroup);
  $("startCosting").addEventListener("click", () => { resetGroups(); costingError.textContent = ""; });
  [cakeLayers, cakeDiameter, cakeHeight].forEach(control => control.addEventListener("input", renderGroups));
  $("saveCosting").addEventListener("click", event => {
    const hasRecipes = state.groups.some(group => group.recipeId);
    if (!hasRecipes) return;
    const valid = updateLayerStatus();
    if (!valid) {
      event.preventDefault(); event.stopImmediatePropagation();
      costingError.textContent = "Assign a whole number of layers to each selected sponge recipe. The assigned layer total must match the cake's total layers.";
      costingError.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    state.pendingSnapshot = state.groups.filter(group => group.recipeId).map(group => ({
      recipeId: group.recipeId,
      recipeName: findRecipe(group.recipeId)?.name || "Sponge recipe",
      layers: Number(group.layerInput.value),
      ingredients: [...group.ingredients.querySelectorAll(".multi-sponge-line")].map(row => ({
        name: row.querySelector(".cost-line-name").textContent,
        quantity: Number(row.querySelector(".cost-line-quantity").value),
        unit: row.querySelector(".cost-line-unit").textContent,
        cost: Number(row.querySelector(".cost-line-price").value)
      }))
    }));
  }, true);

  // Legacy renderSponge is left in place for compatibility. Hide its single-recipe rows;
  // the displayed multi-recipe rows use the same cost-line-price selector consumed by totals/snapshots.
  const legacyRender = lineHost;
  const observer = new MutationObserver(() => {
    if (!legacyRender.dataset.multiSpongeReady) {
      legacyRender.dataset.multiSpongeReady = "true";
      renderGroups();
    }
  });
  observer.observe(lineHost, { childList: true });
  // Snapshot extension only affects costings saved after this feature is installed.
  const originalSetItem = Storage.prototype.setItem;
  if (!Storage.prototype.__evieSpongeSnapshotWrapped) {
    Storage.prototype.setItem = function (key, value) {
      if (key === COSTINGS_KEY && state.pendingSnapshot) {
        try {
          const records = JSON.parse(value);
          if (Array.isArray(records) && records.length) {
            records[0].spongeRecipes = state.pendingSnapshot;
            records[0].spongeRecipeName = state.pendingSnapshot.map(item => item.recipeName).join(" + ");
            value = JSON.stringify(records);
          }
        } catch { /* Leave existing storage data untouched if it cannot be parsed. */ }
        state.pendingSnapshot = null;
      }
      return originalSetItem.call(this, key, value);
    };
    Storage.prototype.__evieSpongeSnapshotWrapped = true;
  }

  // Seed the recipe groups with the same choices available to the original selector.
  state.recipes = read(RECIPES_KEY);
  if (legacyField) legacyField.hidden = true;
  renderGroups();
})();
