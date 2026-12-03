const STORAGE_KEY = "evieBakerIngredients";

const form = document.getElementById("ingredientForm");
const nameInput = document.getElementById("ingredientName");
const quantityInput = document.getElementById("purchaseQuantity");
const unitInput = document.getElementById("purchaseUnit");
const priceInput = document.getElementById("purchasePrice");
const idInput = document.getElementById("ingredientId");
const formTitle = document.getElementById("formTitle");
const saveButton = document.getElementById("saveButton");
const cancelButton = document.getElementById("cancelButton");
const formError = document.getElementById("formError");
const costPreview = document.getElementById("costPreview");
const list = document.getElementById("ingredientList");
const emptyState = document.getElementById("emptyState");
const ingredientCount = document.getElementById("ingredientCount");
const searchInput = document.getElementById("searchInput");

let ingredients = loadIngredients();

function loadIngredients() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (error) {
    return [];
  }
}

function saveIngredients() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ingredients));
}

function unitLabel(unit) {
  const labels = { kg: "kg", g: "g", litres: "litres", ml: "ml", pieces: "pieces" };
  return labels[unit] || unit;
}

function baseUnitLabel(unit) {
  if (unit === "kg" || unit === "g") return "gram";
  if (unit === "litres" || unit === "ml") return "millilitre";
  return "piece";
}

function baseQuantity(quantity, unit) {
  if (unit === "kg") return quantity * 1000;
  if (unit === "litres") return quantity * 1000;
  return quantity;
}

function costPerBaseUnit(quantity, unit, price) {
  const base = baseQuantity(quantity, unit);
  return base > 0 ? price / base : 0;
}

function formatMoney(amount) {
  return `GHS ${Number(amount).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatUnitCost(amount) {
  return `GHS ${Number(amount).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4
  })}`;
}

function updateCostPreview() {
  const quantity = Number(quantityInput.value);
  const price = Number(priceInput.value);
  const unit = unitInput.value;

  if (quantity > 0 && price >= 0) {
    const cost = costPerBaseUnit(quantity, unit, price);
    costPreview.textContent = `${formatUnitCost(cost)} per ${baseUnitLabel(unit)}`;
  } else {
    costPreview.textContent = "GHS 0.00 per unit";
  }
}

function createDetail(label, value, extraClass = "") {
  const wrapper = document.createElement("div");
  wrapper.className = extraClass;

  const labelElement = document.createElement("span");
  labelElement.className = "detail-label";
  labelElement.textContent = label;

  const valueElement = document.createElement("span");
  valueElement.className = "detail-value";
  valueElement.textContent = value;

  wrapper.append(labelElement, valueElement);
  return wrapper;
}

function renderIngredients() {
  const search = searchInput.value.trim().toLowerCase();
  const visible = ingredients.filter((ingredient) =>
    ingredient.name.toLowerCase().includes(search)
  );

  list.replaceChildren();

  visible.forEach((ingredient) => {
    const card = document.createElement("article");
    card.className = "ingredient-card";

    const name = document.createElement("div");
    name.className = "ingredient-name";
    name.textContent = ingredient.name;

    const purchase = createDetail(
      "Purchase",
      `${Number(ingredient.quantity).toLocaleString("en-GH", { maximumFractionDigits: 6 })} ${unitLabel(ingredient.unit)}`
    );

    const price = createDetail("Purchase price", formatMoney(ingredient.price));

    const unitCost = costPerBaseUnit(ingredient.quantity, ingredient.unit, ingredient.price);
    const cost = createDetail(
      `Cost per ${baseUnitLabel(ingredient.unit)}`,
      formatUnitCost(unitCost),
      "cost-detail"
    );
    cost.querySelector(".detail-value").classList.add("cost-value");

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "icon-button";
    editButton.title = `Edit ${ingredient.name}`;
    editButton.setAttribute("aria-label", `Edit ${ingredient.name}`);
    editButton.textContent = "✎";
    editButton.addEventListener("click", () => startEditing(ingredient.id));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "icon-button delete";
    deleteButton.title = `Delete ${ingredient.name}`;
    deleteButton.setAttribute("aria-label", `Delete ${ingredient.name}`);
    deleteButton.textContent = "×";
    deleteButton.addEventListener("click", () => deleteIngredient(ingredient.id));

    actions.append(editButton, deleteButton);
    card.append(name, purchase, price, cost, actions);
    list.appendChild(card);
  });

  const count = ingredients.length;
  ingredientCount.textContent = `${count} ${count === 1 ? "ingredient" : "ingredients"}`;
  emptyState.hidden = visible.length !== 0;
}

function resetForm() {
  form.reset();
  idInput.value = "";
  unitInput.value = "kg";
  formTitle.textContent = "Add ingredient";
  saveButton.textContent = "Save ingredient";
  cancelButton.hidden = true;
  formError.textContent = "";
  costPreview.textContent = "GHS 0.00 per unit";
}

function startEditing(id) {
  const ingredient = ingredients.find((item) => item.id === id);
  if (!ingredient) return;

  idInput.value = ingredient.id;
  nameInput.value = ingredient.name;
  quantityInput.value = ingredient.quantity;
  unitInput.value = ingredient.unit;
  priceInput.value = ingredient.price;
  formTitle.textContent = "Edit ingredient";
  saveButton.textContent = "Update ingredient";
  cancelButton.hidden = false;
  formError.textContent = "";
  updateCostPreview();
  document.querySelector(".form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  nameInput.focus();
}

function deleteIngredient(id) {
  const ingredient = ingredients.find((item) => item.id === id);
  if (!ingredient) return;

  if (!window.confirm(`Delete ${ingredient.name}?`)) return;

  ingredients = ingredients.filter((item) => item.id !== id);
  saveIngredients();

  if (idInput.value === id) resetForm();
  renderIngredients();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const quantity = Number(quantityInput.value);
  const unit = unitInput.value;
  const price = Number(priceInput.value);

  if (!name) {
    formError.textContent = "Please enter an ingredient name.";
    nameInput.focus();
    return;
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    formError.textContent = "Please enter a valid purchase quantity.";
    quantityInput.focus();
    return;
  }
  if (!Number.isFinite(price) || price <= 0) {
    formError.textContent = "Please enter a valid purchase price in GHS.";
    priceInput.focus();
    return;
  }

  const existingId = idInput.value;
  if (existingId) {
    ingredients = ingredients.map((ingredient) =>
      ingredient.id === existingId
        ? { ...ingredient, name, quantity, unit, price }
        : ingredient
    );
  } else {
    ingredients.unshift({
      id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
      name,
      quantity,
      unit,
      price
    });
  }

  saveIngredients();
  resetForm();
  renderIngredients();
});

cancelButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderIngredients);
quantityInput.addEventListener("input", updateCostPreview);
unitInput.addEventListener("change", updateCostPreview);
priceInput.addEventListener("input", updateCostPreview);

renderIngredients();
