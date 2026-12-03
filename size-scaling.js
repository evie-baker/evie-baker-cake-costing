(function () {
  const RECIPES_KEY = "evieBakerRecipes";
  const INGREDIENTS_KEY = "evieBakerIngredients";
  const $ = id => document.getElementById(id);
  const recipeSelect = $("sizerRecipe");
  const targetDiameter = $("targetDiameter");
  const targetLayers = $("targetLayers");
  const targetHeight = $("targetHeight");
  const note = $("sizerNote");
  const results = $("sizerResults");
  const factorText = $("sizerFactor");
  const rows = $("sizerIngredientRows");
  const totalText = $("sizerGrandTotal");
  let recipes = readArray(RECIPES_KEY);
  let ingredients = readArray(INGREDIENTS_KEY);
  let currentRecipe = null;

  function readArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  }
  function norm(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function dimension(unit) {
    unit = norm(unit);
    if (["g", "kg"].includes(unit)) return "mass";
    if (["ml", "L", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume";
    if (["pcs", "each"].includes(unit)) return "count";
    return null;
  }
  function base(quantity, unit) {
    const factor = { g: 1, kg: 1000, ml: 1, L: 1000, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 }[norm(unit)];
    return Number(quantity) * factor;
  }
  function unitLabel(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function number(value) { return Number(value).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
  function money(value) { return `GHS ${Number(value || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  function sizeOf(recipe) { return recipe?.cakeSize || recipe?.sizeConfiguration || null; }
  function completeSize(size) { return size && Number(size.diameterInches) > 0 && Number(size.layers) > 0 && Number(size.finishedHeightInches) > 0; }
  function renderRecipeChoices() {
    recipes = readArray(RECIPES_KEY);
    const selected = recipeSelect.value;
    recipeSelect.replaceChildren(new Option("Choose a recipe", ""));
    recipes.forEach(recipe => {
      const size = sizeOf(recipe);
      const suffix = completeSize(size) ? ` · base ${size.diameterInches} in, ${size.layers} layer${Number(size.layers) === 1 ? "" : "s"}, ${size.finishedHeightInches} in high` : " · base size incomplete";
      recipeSelect.add(new Option(`${recipe.name}${suffix}`, recipe.id));
    });
    if (recipes.some(recipe => recipe.id === selected)) recipeSelect.value = selected;
    selectRecipe();
  }
  function estimateFactor(original, target) {
    // Derive layer thicknesses, then total cake volume. This includes layer count
    // without multiplying the finished height by layers a second time.
    const originalPanArea = Math.PI * (Number(original.diameterInches) / 2) ** 2;
    const targetPanArea = Math.PI * (Number(target.diameterInches) / 2) ** 2;
    const originalLayerHeight = Number(original.finishedHeightInches) / Number(original.layers);
    const targetLayerHeight = Number(target.finishedHeightInches) / Number(target.layers);
    const areaRatio = targetPanArea / originalPanArea;
    const layerVolumeRatio = (Number(target.layers) * targetLayerHeight) / (Number(original.layers) * originalLayerHeight);
    return areaRatio * layerVolumeRatio;
  }
  function selectRecipe() {
    recipes = readArray(RECIPES_KEY);
    ingredients = readArray(INGREDIENTS_KEY);
    currentRecipe = recipes.find(recipe => recipe.id === recipeSelect.value) || null;
    const original = currentRecipe && sizeOf(currentRecipe);
    if (!currentRecipe) {
      note.textContent = "Choose a saved recipe with a base cake size to begin.";
      results.hidden = true;
      return;
    }
    if (!completeSize(original)) {
      note.textContent = "This recipe has no complete saved base diameter, layer count and finished height. Edit the recipe to add all three before estimating its new size.";
      results.hidden = true;
      return;
    }
    targetDiameter.value = String(original.diameterInches);
    targetLayers.value = String(original.layers);
    targetHeight.value = String(original.finishedHeightInches);
    note.textContent = `Original saved size: ${original.diameterInches}-inch · ${original.layers} layer${Number(original.layers) === 1 ? "" : "s"} · ${original.finishedHeightInches}-inch finished height.`;
    renderEstimate();
  }
  function ingredientCost(line, quantity) {
    const ingredient = ingredients.find(item => item.id === line.ingredientId);
    if (!ingredient || dimension(ingredient.unit) !== dimension(line.unit)) return null;
    const purchaseBase = base(ingredient.quantity, ingredient.unit);
    if (!(purchaseBase > 0)) return null;
    return Number(ingredient.price) / purchaseBase * base(quantity, line.unit);
  }
  function renderEstimate() {
    const original = sizeOf(currentRecipe);
    const target = { diameterInches: Number(targetDiameter.value), layers: Number(targetLayers.value), finishedHeightInches: Number(targetHeight.value) };
    if (!completeSize(target)) {
      note.textContent = "Enter a valid diameter, whole number of layers, and finished height to see the estimate.";
      results.hidden = true;
      return;
    }
    if (!Number.isInteger(target.layers)) {
      note.textContent = "Layer count must be a whole number.";
      results.hidden = true;
      return;
    }
    const factor = estimateFactor(original, target);
    if (!Number.isFinite(factor) || factor <= 0) {
      note.textContent = "These cake dimensions cannot be used to calculate an estimate.";
      results.hidden = true;
      return;
    }
    note.textContent = `Original: ${original.diameterInches}-inch · ${original.layers} layer${Number(original.layers) === 1 ? "" : "s"} · ${original.finishedHeightInches}-inch high. New cake: ${target.diameterInches}-inch · ${target.layers} layer${target.layers === 1 ? "" : "s"} · ${target.finishedHeightInches}-inch high.`;
    factorText.textContent = `Estimated ingredient multiplier: ${number(factor)}× · Review and adjust the suggested amounts below.`;
    rows.replaceChildren();
    const header = document.createElement("div"); header.className = "recipe-cost-row recipe-cost-header";
    ["Ingredient", "Original amount", "Suggested / adjusted amount", "Cost"].forEach(text => { const cell = document.createElement("span"); cell.textContent = text; header.appendChild(cell); });
    rows.appendChild(header);
    let total = 0;
    (currentRecipe.lines || []).forEach(line => {
      const row = document.createElement("div"); row.className = "recipe-cost-row sizer-row";
      const ingredient = ingredients.find(item => item.id === line.ingredientId);
      const nameCell = document.createElement("span"); nameCell.textContent = ingredient?.name || "Ingredient unavailable";
      const originalCell = document.createElement("span"); originalCell.textContent = `${number(line.quantity)} ${unitLabel(line.unit)}`;
      const adjusted = document.createElement("input"); adjusted.className = "sizer-adjusted-quantity"; adjusted.type = "number"; adjusted.min = "0.0001"; adjusted.step = "any"; adjusted.value = Number(line.quantity) * factor; adjusted.setAttribute("aria-label", `Adjusted quantity for ${ingredient?.name || "ingredient"}`);
      const amountCell = document.createElement("span"); amountCell.className = "sizer-amount-cell"; amountCell.append(adjusted, document.createTextNode(` ${unitLabel(line.unit)}`));
      const costCell = document.createElement("span"); costCell.className = "sizer-line-cost";
      const updateLineCost = () => {
        const lineAmount = Number(adjusted.value);
        const cost = lineAmount > 0 ? ingredientCost(line, lineAmount) : null;
        costCell.textContent = cost === null ? "Unavailable" : money(cost);
        updateTotal();
      };
      adjusted.addEventListener("input", updateLineCost);
      row.append(nameCell, originalCell, amountCell, costCell); rows.appendChild(row);
      updateLineCost();
    });
    function updateTotal() {
      total = 0;
      let unavailable = false;
      rows.querySelectorAll(".sizer-row").forEach(row => {
        const costText = row.querySelector(".sizer-line-cost").textContent;
        if (costText === "Unavailable") unavailable = true;
        else total += Number(costText.replace("GHS", "").replaceAll(",", "").trim());
      });
      totalText.textContent = unavailable ? `Adjusted sponge recipe cost: ${money(total)} · Some ingredient costs are unavailable` : `Adjusted sponge recipe cost: ${money(total)}`;
    }
    results.hidden = false;
  }
  recipeSelect.addEventListener("change", selectRecipe);
  [targetDiameter, targetLayers, targetHeight].forEach(control => control.addEventListener("input", renderEstimate));
  renderRecipeChoices();
})();
