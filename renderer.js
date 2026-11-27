document.addEventListener("input", function (e) {
  const row = e.target.closest("tr");
  if (!row) return;

  const descInput = row.querySelector(".item-desc");
  const codeInput = row.querySelector(".item-code");
  const qtyInput = row.querySelector(".item-qty");
  const priceInput = row.querySelector(".item-price");
  const totalCell = row.querySelector(".item-total");

  /* ===== DESC → CODE ===== */
  if (e.target.classList.contains("item-desc")) {
    const start = descInput.selectionStart;
    const end = descInput.selectionEnd;
    descInput.value = capitalizeFirstLetter(descInput.value);
    descInput.setSelectionRange(start, end);
    descInput.title = descInput.value;
    const option = Array.from(document.querySelectorAll("#itemList option"))
      .find(item => item.value === descInput.value);
    if (option) {
      codeInput.value = option.dataset.code || "";
    }
  }

  /* ===== CODE → DESC ===== */
  if (e.target.classList.contains("item-code")) {
    const option = Array.from(document.querySelectorAll("#codeList option"))
      .find(item => item.value === codeInput.value);
    if (option) {
      descInput.value = capitalizeFirstLetter(option.dataset.name || "");
      descInput.title = descInput.value;
    }
  }

  /* ===== CALCULATION ===== */
  const qty = parseFloat(qtyInput?.value) || 0;
  const price = parseFloat(priceInput?.value) || 0;
  const total = qty * price;

  if (totalCell) totalCell.textContent = total.toFixed(2);
  calculateSummary();
});

/* ===== SUMMARY ===== */
function calculateSummary() {
  let sum = 0;
  document.querySelectorAll(".item-total").forEach(td => {
    sum += parseFloat(td.textContent) || 0;
  });

  document.getElementById("total").textContent = sum.toFixed(2);

  const advance = parseFloat(document.querySelector(".advance")?.value) || 0;
  document.getElementById("due").textContent = (sum - advance).toFixed(2);
}

/* ===== ADVANCE CHANGE ===== */
document.querySelector(".advance").addEventListener("input", calculateSummary);

/* ===== ADD ROW ===== */
document.getElementById("addRow").addEventListener("click", () => {
  const body = document.getElementById("itemsBody");
  const lastRow = body.lastElementChild;
  const newRow = lastRow.cloneNode(true);

  newRow.querySelectorAll("input").forEach(i => i.value = "");
  newRow.querySelector(".item-desc").title = "";
  newRow.querySelector(".item-total").textContent = "0.00";

  body.appendChild(newRow);
  updateSl();
});

/* ===== REMOVE ROW ===== */
document.getElementById("removeRow").addEventListener("click", () => {
  const body = document.getElementById("itemsBody");
  if (body.children.length > 1) {
    body.removeChild(body.lastElementChild);
    calculateSummary();
    updateSl();
  }
});

/* ===== SERIAL ===== */
function updateSl() {
  document.querySelectorAll(".sl").forEach((td, i) => {
    td.textContent = i + 1;
  });
}

/* ===== PRINT ===== */
document.getElementById("printBtn").addEventListener("click", () => {
  window.api.printPage();
});

document.getElementById("previewPrintBtn").addEventListener("click", () => {
  document.body.classList.add("print-preview");
  document.getElementById("previewActions").hidden = false;
  window.scrollTo(0, 0);
});

document.getElementById("printFromPreviewBtn").addEventListener("click", () => {
  window.api.printPage();
});

document.getElementById("closePreviewBtn").addEventListener("click", () => {
  document.body.classList.remove("print-preview");
  document.getElementById("previewActions").hidden = true;
});


let currentInvoiceId = null;
let currentInvoiceDeliveryStatus = null;
let savedInvoices = [];
let currentViewingInvoice = null;

function getTodayDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${day}/${month}/${today.getFullYear()}`;
}

function formatDateForDisplay(value) {
  const isoDate = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDate) return `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`;
  return String(value || "");
}

function formatDateForInput(value) {
  const displayDate = String(value || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (displayDate) return `${displayDate[3]}-${displayDate[2]}-${displayDate[1]}`;
  return String(value || "").match(/^\d{4}-\d{2}-\d{2}$/) ? value : "";
}

function isValidDisplayDate(value) {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day;
}

function capitalizeFirstLetter(value) {
  return value.toLowerCase().replace(/(^|\s)(\S)/g, (match, whitespace, letter) =>
    whitespace + letter.toUpperCase()
  );
}

document.querySelector(".customer-name").addEventListener("input", event => {
  const input = event.target;
  const start = input.selectionStart;
  const end = input.selectionEnd;
  input.value = capitalizeFirstLetter(input.value);
  input.setSelectionRange(start, end);
});

document.querySelector(".customer-address").addEventListener("input", event => {
  const input = event.target;
  const start = input.selectionStart;
  const end = input.selectionEnd;
  input.value = capitalizeFirstLetter(input.value);
  input.setSelectionRange(start, end);
});

document.querySelector(".customer-phone").addEventListener("input", event => {
  event.target.value = event.target.value.replace(/\D/g, "").slice(0, 11);
});

function collectInvoice() {
  const invoice = {
    id: currentInvoiceId,
    invoiceNo: document.querySelector(".account-no").value.trim(),
    issueDate: formatDateForDisplay(document.querySelector(".issue-date").value),
    dueDate: formatDateForDisplay(document.querySelector(".due-date").value),
    customer: {
      name: capitalizeFirstLetter(
        document.querySelector(".customer-name").value.trim()
      ),
      address: capitalizeFirstLetter(
        document.querySelector(".customer-address").value.trim()
      ),
      phone: document.querySelector(".customer-phone").value.trim()
    },
    items: Array.from(document.querySelectorAll("#itemsBody tr")).map(row => ({
      description: capitalizeFirstLetter(
        row.querySelector(".item-desc")?.value.trim() || ""
      ),
      code: row.querySelector(".item-code")?.value.trim() || "",
      qty: parseFloat(row.querySelector(".item-qty")?.value) || 0,
      price: parseFloat(row.querySelector(".item-price")?.value) || 0,
      total: parseFloat(row.querySelector(".item-total")?.textContent) || 0
    })).filter(item => item.description || item.code || item.qty || item.price),
    total: parseFloat(document.getElementById("total").textContent) || 0,
    advance: parseFloat(document.querySelector(".advance").value) || 0,
    paymentMethod: document.querySelector(".payment-method").value,
    due: parseFloat(document.getElementById("due").textContent) || 0,
    note: document.querySelector(".noteArea").value,
    deliveryStatus: currentInvoiceDeliveryStatus || "Pending"
  };
  invoice.status = getPaymentStatus(invoice);
  return invoice;
}

function getPaymentStatus(invoice) {
  const total = Math.max(0, Number(invoice.total) || 0);
  const advance = Math.max(0, Number(invoice.advance) || 0);
  if (total <= 0.005) return "Unpaid";
  if (advance + 0.005 >= total) return "Paid";
  return advance > 0.005 ? "Partial" : "Unpaid";
}

function getInvoiceDueAmount(invoice) {
  const totalCents = Math.max(0, Math.round((Number(invoice.total) || 0) * 100));
  const advanceCents = Math.max(0, Math.round((Number(invoice.advance) || 0) * 100));
  return Math.max(0, totalCents - advanceCents) / 100;
}

function getPaymentHistory(invoice) {
  if (Array.isArray(invoice.paymentHistory) && invoice.paymentHistory.length) {
    return invoice.paymentHistory;
  }
  const advance = Math.max(0, Number(invoice.advance) || 0);
  if (advance <= 0.005) return [];
  return [{
    amount: advance,
    method: invoice.paymentMethod || "Cash",
    paidAt: invoice.updatedAt || invoice.createdAt || invoice.issueDate
  }];
}

function formatPaymentDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? formatDateForDisplay(value)
    : date.toLocaleString();
}

function getDeliveryStatus(invoice) {
  return invoice.deliveryStatus === "Delivered" ? "Delivered" : "Pending";
}

function getOutstandingInvoiceBalance(invoice) {
  const storedDue = Number(invoice.due);
  const calculatedDue = (Number(invoice.total) || 0) - (Number(invoice.advance) || 0);
  return Math.max(0, Number.isFinite(storedDue) ? storedDue : 0, calculatedDue);
}

async function saveCurrentInvoice(showConfirmation = true) {
  const invoice = collectInvoice();
  if (!invoice.customer.name) {
    alert("Customer name দিন।");
    document.querySelector(".customer-name").focus();
    return null;
  }
  if (invoice.customer.phone && !/^\d{11}$/.test(invoice.customer.phone)) {
    alert("Customer phone number ১১ digit হতে হবে।");
    document.querySelector(".customer-phone").focus();
    return null;
  }
  for (const selector of [".issue-date", ".due-date"]) {
    const dateInput = document.querySelector(selector);
    if (dateInput.value && !isValidDisplayDate(formatDateForDisplay(dateInput.value))) {
      alert("Date DD/MM/YYYY format-এ দিন।");
      dateInput.focus();
      return null;
    }
  }

  const result = await window.api.saveInvoice(invoice);
  if (!result.success) {
    alert("Invoice save করা যায়নি:\n" + result.error);
    return null;
  }

  currentInvoiceId = result.invoice.id;
  currentInvoiceDeliveryStatus = getDeliveryStatus(result.invoice);
  document.querySelector(".account-no").value = result.invoice.invoiceNo;
  if (showConfirmation) {
    const action = result.created ? "saved" : "updated";
    alert(`✅ Invoice ${action}: ${result.invoice.invoiceNo}`);
  }
  await refreshSavedInvoices();
  return { invoice: result.invoice, created: result.created };
}

function clearInvoiceForm() {
  currentInvoiceId = null;
  currentInvoiceDeliveryStatus = null;
  document.querySelector(".customer-name").value = "";
  document.querySelector(".customer-address").value = "";
  document.querySelector(".customer-phone").value = "";
  document.querySelector(".issue-date").value = getTodayDate();
  document.querySelector(".due-date").value = "";
  document.querySelector(".advance").value = "";
  document.querySelector(".payment-method").value = "Cash";
  document.querySelector(".noteArea").value = "";

  const body = document.getElementById("itemsBody");
  const firstRow = body.firstElementChild;
  Array.from(body.children).slice(1).forEach(row => row.remove());
  firstRow.querySelectorAll("input").forEach(input => input.value = "");
  firstRow.querySelector(".item-desc").title = "";
  firstRow.querySelector(".item-total").textContent = "0.00";
  calculateSummary();
  updateSl();
}

async function startNewInvoice() {
  clearInvoiceForm();
  document.querySelector(".account-no").value =
    await window.api.getNextInvoiceNumber();
  document.querySelector(".customer-name").focus();
}

function populateInvoiceForm(invoice) {
  document.querySelector(".account-no").value = invoice.invoiceNo || "";
  document.querySelector(".issue-date").value = formatDateForDisplay(invoice.issueDate);
  document.querySelector(".due-date").value = formatDateForDisplay(invoice.dueDate);
  document.querySelector(".customer-name").value =
    capitalizeFirstLetter(invoice.customer?.name || "");
  document.querySelector(".customer-address").value =
    capitalizeFirstLetter(invoice.customer?.address || "");
  document.querySelector(".customer-phone").value = invoice.customer?.phone || "";
  document.querySelector(".advance").value = invoice.advance || "";
  document.querySelector(".payment-method").value = invoice.paymentMethod || "Cash";
  document.querySelector(".noteArea").value = invoice.note || "";

  const body = document.getElementById("itemsBody");
  const rowTemplate = body.firstElementChild.cloneNode(true);
  body.innerHTML = "";
  (invoice.items?.length ? invoice.items : [{}]).forEach((item, index) => {
    const row = rowTemplate.cloneNode(true);
    row.querySelectorAll("input").forEach(input => input.value = "");
    row.querySelector(".sl").textContent = index + 1;
    row.querySelector(".item-total").textContent = "0.00";
    row.querySelector(".item-desc").value =
      capitalizeFirstLetter(item.description || "");
    row.querySelector(".item-desc").title =
      row.querySelector(".item-desc").value;
    row.querySelector(".item-code").value = item.code || "";
    row.querySelector(".item-qty").value = item.qty || "";
    row.querySelector(".item-price").value = item.price || "";
    row.querySelector(".item-total").textContent =
      (parseFloat(item.total) || 0).toFixed(2);
    body.appendChild(row);
  });
  calculateSummary();
}

function loadInvoice(invoice) {
  currentInvoiceId = invoice.id;
  currentInvoiceDeliveryStatus = getDeliveryStatus(invoice);
  populateInvoiceForm(invoice);

  const dialog = document.getElementById("invoiceDetailsDialog");
  if (dialog.open) dialog.close();
  showPosView();
  document.querySelector(".customer-name").focus();
}

async function withInvoiceOnForm(invoice, action) {
  const currentInvoice = collectInvoice();
  const previousInvoiceId = currentInvoiceId;
  const previousInvoiceDeliveryStatus = currentInvoiceDeliveryStatus;
  const wasSalesView = document.getElementById("savedInvoices").classList.contains("open");
  try {
    populateInvoiceForm(invoice);
    document.getElementById("posView").hidden = false;
    document.getElementById("savedInvoices").classList.remove("open");
    return await action();
  } finally {
    currentInvoiceId = previousInvoiceId;
    currentInvoiceDeliveryStatus = previousInvoiceDeliveryStatus;
    populateInvoiceForm(currentInvoice);
    document.getElementById("posView").hidden = wasSalesView;
    document.getElementById("savedInvoices").classList.toggle("open", wasSalesView);
  }
}

async function exportSavedInvoicePdf(invoice) {
  try {
    const result = await withInvoiceOnForm(invoice, () =>
      window.api.savePdf(invoice.invoiceNo)
    );
    if (result.success) {
      alert("✅ PDF Saved:\n" + result.path);
    } else {
      alert("PDF save করা যায়নি:\n" + result.error);
    }
  } catch (error) {
    alert("PDF save করা যায়নি:\n" + error.message);
  }
}

async function printSavedInvoice(invoice) {
  try {
    await withInvoiceOnForm(invoice, () => window.api.printPage());
  } catch (error) {
    alert("Invoice print করা যায়নি:\n" + error.message);
  }
}

function createItemRow(serial) {
  const template = document.querySelector("#itemsBody tr");
  const row = template
    ? template.cloneNode(true)
    : null;
  if (!row) return document.createElement("tr");
  row.querySelectorAll("input").forEach(input => input.value = "");
  row.querySelector(".sl").textContent = serial;
  row.querySelector(".item-total").textContent = "0.00";
  return row;
}

async function refreshSavedInvoices() {
  savedInvoices = await window.api.listInvoices();
  renderSavedInvoices();
}

function renderSavedInvoices(filter = "") {
  const list = document.getElementById("savedList");
  const term = filter.toLowerCase();
  const filtered = savedInvoices.filter(invoice =>
    `${invoice.invoiceNo || ""} ${invoice.customer?.name || ""} ${invoice.customer?.phone || ""}`
      .toLowerCase()
      .includes(term)
  );

  list.innerHTML = "";
  document.getElementById("invoiceCount").textContent = term
    ? `${filtered.length} of ${savedInvoices.length} invoices`
    : `${savedInvoices.length} ${savedInvoices.length === 1 ? "invoice" : "invoices"}`;

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "invoice-empty";
    empty.textContent = savedInvoices.length
      ? "No invoices match your search."
      : "No saved invoices yet.";
    list.appendChild(empty);
    return;
  }

  const cards = document.createElement("div");
  cards.className = "invoice-card-list";
  filtered.forEach(invoice => {
    const card = document.createElement("article");
    card.className = "invoice-card";
    const hasOutstandingDue = getOutstandingInvoiceBalance(invoice) > 0.005;

    const header = document.createElement("div");
    header.className = "invoice-card-header";
    const title = document.createElement("h3");
    title.textContent = invoice.invoiceNo || "Invoice";

    const paymentStatus = document.createElement("strong");
    paymentStatus.className = `invoice-status status-${getPaymentStatus(invoice).toLowerCase()}`;
    paymentStatus.setAttribute("aria-label", `Payment status for ${invoice.invoiceNo}`);
    paymentStatus.textContent = getPaymentStatus(invoice);

    const deliverySelect = document.createElement("select");
    deliverySelect.className = `delivery-status delivery-${getDeliveryStatus(invoice).toLowerCase()}`;
    deliverySelect.setAttribute("aria-label", `Work delivery status for ${invoice.invoiceNo}`);
    ["Pending", "Delivered"].forEach(status => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status === "Pending" ? "Delivery Pending" : "Delivered";
      deliverySelect.appendChild(option);
    });
    deliverySelect.value = getDeliveryStatus(invoice);
    deliverySelect.addEventListener("change", () => {
      deliverySelect.className = `delivery-status delivery-${deliverySelect.value.toLowerCase()}`;
      updateInvoiceDeliveryStatus(invoice, deliverySelect);
    });

    header.append(title, deliverySelect);
    card.appendChild(header);

    const fields = document.createElement("div");
    fields.className = "invoice-card-fields";
    [
      ["Customer Name", capitalizeFirstLetter(invoice.customer?.name || "")],
      ["Customer Number", invoice.customer?.phone || "-"],
      ["Total Amount", (parseFloat(invoice.total) || 0).toFixed(2)],
      ["Advance", (parseFloat(invoice.advance) || 0).toFixed(2)],
      ["Due", getInvoiceDueAmount(invoice).toFixed(2)]
    ].forEach(([label, value]) => {
      const field = document.createElement("div");
      field.className = "invoice-card-field";
      const fieldLabel = document.createElement("span");
      fieldLabel.textContent = label;
      const fieldValue = document.createElement("strong");
      fieldValue.textContent = value;
      field.append(fieldLabel, fieldValue);
      fields.appendChild(field);
    });
    const paymentField = document.createElement("div");
    paymentField.className = "invoice-card-field";
    const paymentLabel = document.createElement("span");
    paymentLabel.textContent = "Payment Status";
    paymentField.append(paymentLabel, paymentStatus);
    fields.appendChild(paymentField);
    card.appendChild(fields);

    const actions = [
      ["View", "invoice-view", () => showInvoiceDetails(invoice)],
      ["Edit", "invoice-edit", () => loadInvoice(invoice)],
      ["Print", "invoice-print", () => printSavedInvoice(invoice)],
      ["Save / Download", "invoice-download", () => exportSavedInvoicePdf(invoice)],
      ["Delete", "delete-invoice", async () => {
        if (getOutstandingInvoiceBalance(invoice) > 0.005) {
          alert("বাকি টাকা থাকলে Sales Invoice delete করা যাবে না।");
          return;
        }
        if (!confirm(`"${invoice.invoiceNo}" delete করতে চান?`)) return;
        try {
          const result = await window.api.deleteInvoice(invoice.id);
          if (result.success) {
            if (currentInvoiceId === invoice.id) await startNewInvoice();
            await refreshSavedInvoices();
          } else {
            alert(result.error);
          }
        } catch (error) {
          alert("Invoice delete করা যায়নি:\n" + error.message);
        }
      }]
    ];

    const actionBar = document.createElement("div");
    actionBar.className = "invoice-card-actions";
    actions.forEach(([label, className, handler]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.textContent = label;
      if (className === "delete-invoice" && hasOutstandingDue) {
        button.disabled = true;
        button.title = "Due payment বাকি থাকলে invoice delete করা যাবে না";
        button.setAttribute("aria-label", `Delete disabled: outstanding due for ${invoice.invoiceNo}`);
      }
      button.addEventListener("click", handler);
      actionBar.appendChild(button);
    });
    card.appendChild(actionBar);
    cards.appendChild(card);
  });
  list.appendChild(cards);
}

async function updateInvoiceDeliveryStatus(invoice, deliverySelect) {
  try {
    const result = await window.api.saveInvoice({
      ...invoice,
      status: getPaymentStatus(invoice),
      deliveryStatus: deliverySelect.value
    });
    if (!result.success) {
      deliverySelect.value = getDeliveryStatus(invoice);
      deliverySelect.className =
        `delivery-status delivery-${deliverySelect.value.toLowerCase()}`;
      alert("Delivery status update করা যায়নি:\n" + result.error);
      return;
    }

    Object.assign(invoice, result.invoice);
    savedInvoices = savedInvoices.map(item =>
      item.id === result.invoice.id ? invoice : item
    );
    if (currentInvoiceId === result.invoice.id) {
      currentInvoiceDeliveryStatus = getDeliveryStatus(result.invoice);
    }
  } catch (error) {
    deliverySelect.value = getDeliveryStatus(invoice);
    deliverySelect.className =
      `delivery-status delivery-${deliverySelect.value.toLowerCase()}`;
    alert("Delivery status update করা যায়নি:\n" + error.message);
  }
}

async function addPaymentToViewedInvoice(event) {
  event.preventDefault();
  const errorMessage = document.getElementById("addPaymentError");
  const saveButton = document.getElementById("saveAddedPayment");
  const amountInput = document.getElementById("newPaymentAmount");
  const amount = Number(amountInput.value);
  const amountCents = Math.round(amount * 100);
  const invoice = currentViewingInvoice;

  errorMessage.textContent = "";
  if (!invoice) {
    errorMessage.textContent = "Invoice নির্বাচন করা যায়নি।";
    return;
  }
  if (!Number.isFinite(amount) || amountCents <= 0) {
    errorMessage.textContent = "সঠিক payment amount লিখুন।";
    amountInput.focus();
    return;
  }

  const totalCents = Math.max(0, Math.round((Number(invoice.total) || 0) * 100));
  const previousAdvanceCents = Math.max(
    0,
    Math.round((Number(invoice.advance) || 0) * 100)
  );
  const dueCents = Math.max(0, totalCents - previousAdvanceCents);
  if (amountCents > dueCents) {
    errorMessage.textContent = `সর্বোচ্চ payment ${(dueCents / 100).toFixed(2)} টাকা হতে পারে।`;
    amountInput.focus();
    return;
  }

  const nextAdvance = (previousAdvanceCents + amountCents) / 100;
  const paymentMethod = document.getElementById("newPaymentMethod").value;
  const updatedInvoice = {
    ...invoice,
    advance: nextAdvance,
    due: (dueCents - amountCents) / 100,
    paymentMethod,
    status: getPaymentStatus({ ...invoice, advance: nextAdvance })
  };

  saveButton.disabled = true;
  try {
    const result = await window.api.saveInvoice(updatedInvoice);
    if (!result.success) {
      errorMessage.textContent = "Payment save করা যায়নি:\n" + result.error;
      return;
    }

    currentViewingInvoice = result.invoice;
    const foundInvoice = savedInvoices.some(item => item.id === result.invoice.id);
    savedInvoices = foundInvoice
      ? savedInvoices.map(item => item.id === result.invoice.id ? result.invoice : item)
      : [result.invoice, ...savedInvoices];
    renderSavedInvoices(document.getElementById("savedSearch").value);

    if (currentInvoiceId === result.invoice.id) {
      document.querySelector(".advance").value = result.invoice.advance;
      document.querySelector(".payment-method").value = result.invoice.paymentMethod;
      currentInvoiceDeliveryStatus = getDeliveryStatus(result.invoice);
      calculateSummary();
    }

    document.getElementById("invoiceDetailsDialog").close();
    showInvoiceDetails(result.invoice);
  } catch (error) {
    errorMessage.textContent = "Payment save করা যায়নি:\n" + error.message;
  } finally {
    saveButton.disabled = false;
  }
}

function createInvoiceDetailField(label, value, fullWidth = false) {
  const field = document.createElement("div");
  field.className = `invoice-detail-field${fullWidth ? " full-width" : ""}`;
  const fieldLabel = document.createElement("span");
  fieldLabel.textContent = label;
  const fieldValue = document.createElement("strong");
  fieldValue.textContent = value == null || value === "" ? "-" : String(value);
  field.append(fieldLabel, fieldValue);
  return field;
}

function createInvoiceStatusChip(label, status, type) {
  const chip = document.createElement("span");
  chip.className = `invoice-detail-status-chip ${type}-${status.toLowerCase()}`;
  chip.textContent = `${label}: ${status}`;
  return chip;
}

function showInvoiceDetails(invoice) {
  currentViewingInvoice = invoice;
  const paymentForm = document.getElementById("addPaymentForm");
  paymentForm.reset();
  paymentForm.hidden = true;
  document.getElementById("addPaymentError").textContent = "";
  const dueAmount = getInvoiceDueAmount(invoice);
  document.getElementById("addPaymentBtn").hidden = dueAmount <= 0.005;
  document.getElementById("editViewedInvoice").hidden = false;
  document.getElementById("printViewedInvoice").hidden = false;
  document.getElementById("downloadViewedInvoice").hidden = false;
  document.getElementById("cancelInvoiceEdit").hidden = true;
  document.getElementById("saveInvoiceEdit").hidden = true;
  document.getElementById("invoiceDetailsHeading").textContent = "Invoice Details";
  document.getElementById("newPaymentAmount").max = dueAmount.toFixed(2);
  document.getElementById("invoiceDetailsInvoiceNo").textContent =
    invoice.invoiceNo || "Invoice";

  const content = document.getElementById("invoiceDetailsContent");
  content.innerHTML = "";

  const overview = document.createElement("section");
  overview.className = "invoice-detail-overview";
  const overviewHeading = document.createElement("h3");
  overviewHeading.textContent = "Payment Overview";
  overview.appendChild(overviewHeading);

  const amountCards = document.createElement("div");
  amountCards.className = "invoice-detail-amount-cards";
  [
    ["Total Amount", (Number(invoice.total) || 0).toFixed(2), "total"],
    ["Advance Paid", (Number(invoice.advance) || 0).toFixed(2), "advance"],
    ["Due Balance", dueAmount.toFixed(2), "due"]
  ].forEach(([label, value, type]) => {
    const card = document.createElement("div");
    card.className = `invoice-detail-amount-card amount-${type}`;
    const cardLabel = document.createElement("span");
    cardLabel.textContent = label;
    const cardValue = document.createElement("strong");
    cardValue.textContent = value;
    card.append(cardLabel, cardValue);
    amountCards.appendChild(card);
  });
  overview.appendChild(amountCards);

  const statuses = document.createElement("div");
  statuses.className = "invoice-detail-statuses";
  statuses.append(
    createInvoiceStatusChip("Payment", getPaymentStatus(invoice), "payment"),
    createInvoiceStatusChip("Delivery", getDeliveryStatus(invoice), "delivery")
  );
  overview.appendChild(statuses);
  content.appendChild(overview);

  const informationPanels = document.createElement("div");
  informationPanels.className = "invoice-detail-panels";

  const customerPanel = document.createElement("section");
  customerPanel.className = "invoice-detail-panel";
  const customerHeading = document.createElement("h3");
  customerHeading.textContent = "Customer Information";
  customerPanel.appendChild(customerHeading);
  const customerFields = document.createElement("div");
  customerFields.className = "invoice-detail-fields";
  customerFields.append(
    createInvoiceDetailField(
      "Customer Name",
      capitalizeFirstLetter(invoice.customer?.name || "")
    ),
    createInvoiceDetailField("Phone", invoice.customer?.phone || "-"),
    createInvoiceDetailField(
      "Address",
      capitalizeFirstLetter(invoice.customer?.address || ""),
      true
    )
  );
  customerPanel.appendChild(customerFields);

  const invoicePanel = document.createElement("section");
  invoicePanel.className = "invoice-detail-panel";
  const invoiceHeading = document.createElement("h3");
  invoiceHeading.textContent = "Invoice Information";
  invoicePanel.appendChild(invoiceHeading);
  const invoiceFields = document.createElement("div");
  invoiceFields.className = "invoice-detail-fields";
  invoiceFields.append(
    createInvoiceDetailField("Issue Date", formatDateForDisplay(invoice.issueDate)),
    createInvoiceDetailField("Due Date", formatDateForDisplay(invoice.dueDate)),
    createInvoiceDetailField(
      "Latest Payment Method",
      Number(invoice.advance) > 0 ? invoice.paymentMethod || "Cash" : "-"
    )
  );
  invoicePanel.appendChild(invoiceFields);
  informationPanels.append(customerPanel, invoicePanel);
  content.appendChild(informationPanels);

  if (invoice.note) {
    const notePanel = document.createElement("section");
    notePanel.className = "invoice-detail-panel invoice-detail-note";
    const noteHeading = document.createElement("h3");
    noteHeading.textContent = "Note";
    const noteText = document.createElement("p");
    noteText.textContent = invoice.note;
    notePanel.append(noteHeading, noteText);
    content.appendChild(notePanel);
  }

  const paymentHistory = getPaymentHistory(invoice);
  const paymentSection = document.createElement("section");
  paymentSection.className = "invoice-detail-section";
  const paymentSectionHeading = document.createElement("div");
  paymentSectionHeading.className = "invoice-detail-section-heading";
  const paymentTitle = document.createElement("h3");
  paymentTitle.textContent = "Payment History";
  const paymentCount = document.createElement("span");
  paymentCount.textContent = `${paymentHistory.length} ${
    paymentHistory.length === 1 ? "payment" : "payments"
  }`;
  paymentSectionHeading.append(paymentTitle, paymentCount);
  paymentSection.appendChild(paymentSectionHeading);

  if (paymentHistory.length) {
    const paymentTable = document.createElement("table");
    paymentTable.className = "invoice-details-table payment-history-table";
    const paymentHead = document.createElement("thead");
    const paymentHeadingRow = document.createElement("tr");
    ["Date", "Payment Method", "Amount"].forEach(heading => {
      const th = document.createElement("th");
      th.textContent = heading;
      paymentHeadingRow.appendChild(th);
    });
    paymentHead.appendChild(paymentHeadingRow);
    paymentTable.appendChild(paymentHead);

    const paymentBody = document.createElement("tbody");
    paymentHistory.forEach(payment => {
      const row = document.createElement("tr");
      [
        formatPaymentDate(payment.paidAt),
        payment.method || "Cash",
        (Number(payment.amount) || 0).toFixed(2)
      ].forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        if (index === 2) cell.className = "payment-history-amount";
        row.appendChild(cell);
      });
      paymentBody.appendChild(row);
    });
    paymentTable.appendChild(paymentBody);
    paymentSection.appendChild(paymentTable);
  } else {
    const emptyHistory = document.createElement("p");
    emptyHistory.className = "invoice-detail-empty";
    emptyHistory.textContent = "No payment history yet.";
    paymentSection.appendChild(emptyHistory);
  }
  content.appendChild(paymentSection);

  const productsSection = document.createElement("section");
  productsSection.className = "invoice-detail-section";
  const productsHeading = document.createElement("div");
  productsHeading.className = "invoice-detail-section-heading";
  const productsTitle = document.createElement("h3");
  productsTitle.textContent = "Products";
  const productsCount = document.createElement("span");
  const products = invoice.items || [];
  productsCount.textContent = `${products.length} ${
    products.length === 1 ? "item" : "items"
  }`;
  productsHeading.append(productsTitle, productsCount);
  productsSection.appendChild(productsHeading);

  const productsTable = document.createElement("table");
  productsTable.className = "invoice-details-table";
  const thead = document.createElement("thead");
  const headingRow = document.createElement("tr");
  ["Product", "Item Code", "Qty", "Unit Price", "Total"].forEach(heading => {
    const th = document.createElement("th");
    th.textContent = heading;
    headingRow.appendChild(th);
  });
  thead.appendChild(headingRow);
  productsTable.appendChild(thead);

  const tbody = document.createElement("tbody");
  if (products.length) {
    products.forEach(product => {
      const row = document.createElement("tr");
      [
        product.description,
        product.code,
        product.qty,
        (parseFloat(product.price) || 0).toFixed(2),
        (parseFloat(product.total) || 0).toFixed(2)
      ].forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value == null ? "" : String(value);
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
  } else {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.className = "invoice-detail-empty";
    cell.textContent = "No products recorded.";
    row.appendChild(cell);
    tbody.appendChild(row);
  }
  productsTable.appendChild(tbody);
  productsSection.appendChild(productsTable);
  content.appendChild(productsSection);

  const dialog = document.getElementById("invoiceDetailsDialog");
  if (!dialog.open) dialog.showModal();
}

function createInvoiceEditField(label, name, value, type = "text", fullWidth = false) {
  const field = document.createElement("label");
  field.className = `invoice-edit-field${fullWidth ? " full-width" : ""}`;
  const fieldLabel = document.createElement("span");
  fieldLabel.textContent = label;
  const input = document.createElement(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  input.name = name;
  input.value = value || "";
  field.append(fieldLabel, input);
  return field;
}

function createInvoiceEditProductRow(item = {}) {
  const row = document.createElement("tr");
  row.className = "invoice-edit-product-row";
  [
    ["description", "text", item.description || ""],
    ["code", "text", item.code || ""],
    ["qty", "number", item.qty == null ? "" : item.qty],
    ["price", "number", item.price == null ? "" : item.price]
  ].forEach(([name, type, value]) => {
    const cell = document.createElement("td");
    const input = document.createElement("input");
    input.type = type;
    input.dataset.field = name;
    input.value = String(value);
    if (type === "number") {
      input.min = "0";
      input.step = name === "qty" ? "any" : "0.01";
    }
    if (name === "description") input.setAttribute("aria-label", "Product name");
    if (name === "code") input.setAttribute("aria-label", "Item code");
    if (name === "qty") input.setAttribute("aria-label", "Quantity");
    if (name === "price") input.setAttribute("aria-label", "Unit price");
    cell.appendChild(input);
    row.appendChild(cell);
  });

  const totalCell = document.createElement("td");
  totalCell.className = "invoice-edit-line-total";
  totalCell.textContent =
    ((Number(item.qty) || 0) * (Number(item.price) || 0)).toFixed(2);
  row.appendChild(totalCell);

  const actionCell = document.createElement("td");
  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "remove-edit-item";
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", "Remove product row");
  actionCell.appendChild(removeButton);
  row.appendChild(actionCell);
  return row;
}

function updateInvoiceEditTotals(form, invoice) {
  let totalCents = 0;
  form.querySelectorAll(".invoice-edit-product-row").forEach(row => {
    const qty = Number(row.querySelector('[data-field="qty"]').value) || 0;
    const price = Number(row.querySelector('[data-field="price"]').value) || 0;
    const lineCents = Math.round(qty * price * 100);
    totalCents += lineCents;
    row.querySelector(".invoice-edit-line-total").textContent =
      (lineCents / 100).toFixed(2);
  });
  const advanceCents = Math.max(0, Math.round((Number(invoice.advance) || 0) * 100));
  form.querySelector("#editInvoiceTotal").textContent = (totalCents / 100).toFixed(2);
  form.querySelector("#editInvoiceAdvance").textContent =
    (advanceCents / 100).toFixed(2);
  form.querySelector("#editInvoiceDue").textContent =
    (Math.max(0, totalCents - advanceCents) / 100).toFixed(2);
}

function showInvoiceEdit(invoice) {
  currentViewingInvoice = invoice;
  document.getElementById("addPaymentForm").hidden = true;
  document.getElementById("addPaymentBtn").hidden = true;
  document.getElementById("editViewedInvoice").hidden = true;
  document.getElementById("printViewedInvoice").hidden = true;
  document.getElementById("downloadViewedInvoice").hidden = true;
  document.getElementById("cancelInvoiceEdit").hidden = false;
  document.getElementById("saveInvoiceEdit").hidden = false;
  document.getElementById("invoiceDetailsHeading").textContent = "Edit Invoice";
  document.getElementById("invoiceDetailsInvoiceNo").textContent =
    invoice.invoiceNo || "Invoice";

  const content = document.getElementById("invoiceDetailsContent");
  content.innerHTML = "";
  const form = document.createElement("form");
  form.id = "invoiceEditForm";
  form.className = "invoice-edit-form";

  const customerPanel = document.createElement("section");
  customerPanel.className = "invoice-edit-panel";
  const customerHeading = document.createElement("h3");
  customerHeading.textContent = "Customer Information";
  const customerFields = document.createElement("div");
  customerFields.className = "invoice-edit-fields";
  customerFields.append(
    createInvoiceEditField(
      "Customer Name",
      "customerName",
      invoice.customer?.name || ""
    ),
    createInvoiceEditField(
      "Phone",
      "customerPhone",
      invoice.customer?.phone || "",
      "tel"
    ),
    createInvoiceEditField(
      "Address",
      "customerAddress",
      invoice.customer?.address || "",
      "textarea",
      true
    )
  );
  customerPanel.append(customerHeading, customerFields);

  const invoicePanel = document.createElement("section");
  invoicePanel.className = "invoice-edit-panel";
  const invoiceHeading = document.createElement("h3");
  invoiceHeading.textContent = "Invoice Information";
  const invoiceFields = document.createElement("div");
  invoiceFields.className = "invoice-edit-fields";
  invoiceFields.append(
    createInvoiceEditField(
      "Issue Date",
      "issueDate",
      formatDateForInput(invoice.issueDate),
      "date"
    ),
    createInvoiceEditField(
      "Due Date",
      "dueDate",
      formatDateForInput(invoice.dueDate),
      "date"
    )
  );
  invoicePanel.append(invoiceHeading, invoiceFields);

  const productPanel = document.createElement("section");
  productPanel.className = "invoice-edit-panel invoice-edit-product-panel";
  const productHeading = document.createElement("div");
  productHeading.className = "invoice-edit-panel-heading";
  const productTitle = document.createElement("h3");
  productTitle.textContent = "Products";
  const addItemButton = document.createElement("button");
  addItemButton.type = "button";
  addItemButton.className = "add-edit-item";
  addItemButton.textContent = "Add Product";
  productHeading.append(productTitle, addItemButton);

  const productsTable = document.createElement("table");
  productsTable.className = "invoice-details-table invoice-edit-products-table";
  const productHead = document.createElement("thead");
  const productHeaderRow = document.createElement("tr");
  ["Product", "Item Code", "Qty", "Unit Price", "Total", ""].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    productHeaderRow.appendChild(th);
  });
  productHead.appendChild(productHeaderRow);
  productsTable.appendChild(productHead);
  const productBody = document.createElement("tbody");
  (invoice.items?.length ? invoice.items : [{}]).forEach(item => {
    productBody.appendChild(createInvoiceEditProductRow(item));
  });
  productsTable.appendChild(productBody);

  const totalSummary = document.createElement("div");
  totalSummary.className = "invoice-edit-total-summary";
  [
    ["Total", "editInvoiceTotal", "total"],
    ["Advance Paid", "editInvoiceAdvance", "advance"],
    ["Due", "editInvoiceDue", "due"]
  ].forEach(([label, id, type]) => {
    const summaryItem = document.createElement("div");
    summaryItem.className = `edit-total-${type}`;
    const summaryLabel = document.createElement("span");
    summaryLabel.textContent = label;
    const summaryValue = document.createElement("strong");
    summaryValue.id = id;
    summaryItem.append(summaryLabel, summaryValue);
    totalSummary.appendChild(summaryItem);
  });
  productPanel.append(productHeading, productsTable, totalSummary);

  const notePanel = document.createElement("section");
  notePanel.className = "invoice-edit-panel";
  const noteHeading = document.createElement("h3");
  noteHeading.textContent = "Note";
  notePanel.append(
    noteHeading,
    createInvoiceEditField("Invoice Note", "note", invoice.note || "", "textarea", true)
  );

  const errorMessage = document.createElement("p");
  errorMessage.id = "invoiceEditError";
  errorMessage.className = "invoice-edit-error";
  errorMessage.setAttribute("role", "alert");
  form.append(customerPanel, invoicePanel, productPanel, notePanel, errorMessage);
  content.appendChild(form);

  addItemButton.addEventListener("click", () => {
    productBody.appendChild(createInvoiceEditProductRow());
    updateInvoiceEditTotals(form, invoice);
  });
  productBody.addEventListener("click", event => {
    const removeButton = event.target.closest(".remove-edit-item");
    if (!removeButton) return;
    removeButton.closest("tr").remove();
    updateInvoiceEditTotals(form, invoice);
  });
  form.addEventListener("input", () => updateInvoiceEditTotals(form, invoice));
  form.addEventListener("submit", saveEditedInvoice);
  updateInvoiceEditTotals(form, invoice);

  const dialog = document.getElementById("invoiceDetailsDialog");
  if (!dialog.open) dialog.showModal();
}

async function saveEditedInvoice(event) {
  event.preventDefault();
  const form = document.getElementById("invoiceEditForm");
  const errorMessage = document.getElementById("invoiceEditError");
  const saveButton = document.getElementById("saveInvoiceEdit");
  const invoice = currentViewingInvoice;
  errorMessage.textContent = "";

  const customerName = form.elements.customerName.value.trim();
  const customerPhone = form.elements.customerPhone.value.trim();
  if (!customerName) {
    errorMessage.textContent = "Customer name দিন।";
    form.elements.customerName.focus();
    return;
  }
  if (customerPhone && !/^\d{11}$/.test(customerPhone)) {
    errorMessage.textContent = "Customer phone number ১১ digit হতে হবে।";
    form.elements.customerPhone.focus();
    return;
  }

  const items = Array.from(form.querySelectorAll(".invoice-edit-product-row"))
    .map(row => {
      const description = capitalizeFirstLetter(
        row.querySelector('[data-field="description"]').value.trim()
      );
      const code = row.querySelector('[data-field="code"]').value.trim();
      const qty = Number(row.querySelector('[data-field="qty"]').value) || 0;
      const price = Number(row.querySelector('[data-field="price"]').value) || 0;
      const total = Math.round(qty * price * 100) / 100;
      return { description, code, qty, price, total };
    })
    .filter(item => item.description || item.code || item.qty || item.price);

  if (items.some(item => !item.description)) {
    errorMessage.textContent = "প্রতিটি পণ্যের Product Name দিন।";
    return;
  }

  const totalCents = items.reduce(
    (sum, item) => sum + Math.round(item.total * 100),
    0
  );
  const advanceCents = Math.max(0, Math.round((Number(invoice.advance) || 0) * 100));
  if (advanceCents > totalCents) {
    errorMessage.textContent = "Total amount আগের payment-এর চেয়ে কম হতে পারবে না।";
    return;
  }

  const updatedInvoice = {
    ...invoice,
    issueDate: formatDateForDisplay(form.elements.issueDate.value),
    dueDate: formatDateForDisplay(form.elements.dueDate.value),
    customer: {
      ...invoice.customer,
      name: capitalizeFirstLetter(customerName),
      address: capitalizeFirstLetter(form.elements.customerAddress.value.trim()),
      phone: customerPhone
    },
    items,
    total: totalCents / 100,
    advance: advanceCents / 100,
    due: (totalCents - advanceCents) / 100,
    note: form.elements.note.value.trim(),
    status: getPaymentStatus({
      total: totalCents / 100,
      advance: advanceCents / 100
    })
  };

  saveButton.disabled = true;
  try {
    const result = await window.api.saveInvoice(updatedInvoice);
    if (!result.success) {
      errorMessage.textContent = "Invoice update করা যায়নি:\n" + result.error;
      return;
    }

    currentViewingInvoice = result.invoice;
    savedInvoices = savedInvoices.map(item =>
      item.id === result.invoice.id ? result.invoice : item
    );
    renderSavedInvoices(document.getElementById("savedSearch").value);
    if (currentInvoiceId === result.invoice.id) {
      currentInvoiceDeliveryStatus = getDeliveryStatus(result.invoice);
      populateInvoiceForm(result.invoice);
    }
    showInvoiceDetails(result.invoice);
  } catch (error) {
    errorMessage.textContent = "Invoice update করা যায়নি:\n" + error.message;
  } finally {
    saveButton.disabled = false;
  }
}

function updatePageView() {
  const salesPage = window.location.hash === "#sales-invoices";
  const previousPage = document.getElementById("app").dataset.page;
  document.getElementById("posView").hidden = salesPage;
  document.getElementById("savedInvoices").classList.toggle("open", salesPage);
  document.getElementById("posNavBtn").classList.toggle("active", !salesPage);
  document.getElementById("salesNavBtn").classList.toggle("active", salesPage);
  document.getElementById("app").dataset.page = salesPage ? "sales-invoices" : "pos";

  if (salesPage && previousPage !== "sales-invoices") {
    document.getElementById("savedSearch").value = "";
    refreshSavedInvoices();
  }
}

function navigateToPage(page) {
  const hash = page === "sales-invoices" ? "#sales-invoices" : "#pos";
  if (window.location.hash === hash) {
    updatePageView();
  } else {
    window.location.hash = hash;
    updatePageView();
  }
}

function showSalesInvoices() {
  navigateToPage("sales-invoices");
}

function showPosView() {
  navigateToPage("pos");
}

window.addEventListener("hashchange", updatePageView);
document.getElementById("posNavBtn").addEventListener("click", showPosView);
document.getElementById("salesNavBtn").addEventListener("click", showSalesInvoices);
document.getElementById("savedSearch").addEventListener("input", event =>
  renderSavedInvoices(event.target.value)
);
document.getElementById("closeInvoiceDetails").addEventListener("click", () =>
  document.getElementById("invoiceDetailsDialog").close()
);
document.getElementById("addPaymentBtn").addEventListener("click", () => {
  const form = document.getElementById("addPaymentForm");
  const methodSelect = document.getElementById("newPaymentMethod");
  form.hidden = false;
  document.getElementById("addPaymentBtn").hidden = true;
  methodSelect.value = currentViewingInvoice?.paymentMethod || "Cash";
  if (!methodSelect.value) methodSelect.value = "Cash";
  document.getElementById("newPaymentAmount").focus();
});
document.getElementById("cancelAddPayment").addEventListener("click", () => {
  const form = document.getElementById("addPaymentForm");
  form.reset();
  form.hidden = true;
  document.getElementById("addPaymentError").textContent = "";
  document.getElementById("addPaymentBtn").hidden =
    !currentViewingInvoice || getInvoiceDueAmount(currentViewingInvoice) <= 0.005;
});
document.getElementById("addPaymentForm").addEventListener("submit", addPaymentToViewedInvoice);
document.getElementById("editViewedInvoice").addEventListener("click", () => {
  if (!currentViewingInvoice) return;
  loadInvoice(currentViewingInvoice);
});
document.getElementById("cancelInvoiceEdit").addEventListener("click", () => {
  if (currentViewingInvoice) showInvoiceDetails(currentViewingInvoice);
});
document.getElementById("saveInvoiceEdit").addEventListener("click", () => {
  document.getElementById("invoiceEditForm")?.requestSubmit();
});
document.getElementById("printViewedInvoice").addEventListener("click", () => {
  if (!currentViewingInvoice) return;
  document.getElementById("invoiceDetailsDialog").close();
  printSavedInvoice(currentViewingInvoice);
});
document.getElementById("downloadViewedInvoice").addEventListener("click", () => {
  if (!currentViewingInvoice) return;
  document.getElementById("invoiceDetailsDialog").close();
  exportSavedInvoicePdf(currentViewingInvoice);
});

/* ===== SAVE PDF ===== */
document.getElementById("savePdfBtn").addEventListener("click", async () => {
  if (!confirm("Invoice save ও PDF তৈরি করতে চান?")) return;
  const saveResult = await saveCurrentInvoice(false);
  if (!saveResult) return;
  const { invoice: saved, created: isNewInvoice } = saveResult;

  let result;
  let pdfError = "";
  try {
    result = await window.api.savePdf(saved.invoiceNo);
  } catch (error) {
    pdfError = error.message;
  }

  if (isNewInvoice) {
    await startNewInvoice();
    showPosView();
  }

  if (result?.success) {
    if (isNewInvoice) {
      alert(`✅ PDF Saved:\n${result.path}\nNext invoice: ${document.querySelector(".account-no").value}`);
    } else {
      alert("✅ Invoice updated and PDF saved:\n" + result.path);
    }
  } else {
    const error = pdfError || result?.error || "PDF save did not return success.";
    const nextInvoice = isNewInvoice
      ? `Invoice saved. Next invoice: ${document.querySelector(".account-no").value}\n`
      : "";
    alert(`${nextInvoice}PDF save করা যায়নি:\n${error}`);
  }
});

window.addEventListener("DOMContentLoaded", async () => {
  updatePageView();
  await refreshSavedInvoices();
  if (!document.querySelector(".issue-date").value) {
    document.querySelector(".issue-date").value = getTodayDate();
  }
  if (!document.querySelector(".account-no").value) {
    document.querySelector(".account-no").value =
      await window.api.getNextInvoiceNumber();
  }
});
document.addEventListener("keydown", function (e) {

  /* ===== CTRL SHORTCUTS ===== */
  if (e.ctrlKey) {

    // CTRL + N → Add Row
    if (e.key === "n") {
      e.preventDefault();
      document.getElementById("addRow").click();
    }

    // CTRL + D → Add Row
    if (e.key === "d") {
      e.preventDefault();
      document.getElementById("addRow").click();
    }

    if (!document.getElementById("posView").hidden) {
      const fieldShortcuts = {
        "1": ".customer-name",
        "2": ".customer-address",
        "3": ".customer-phone",
        "8": ".payment-method",
        "9": ".advance"
      };
      const productShortcuts = {
        "4": ".item-desc",
        "5": ".item-code",
        "6": ".item-qty",
        "7": ".item-price"
      };
      let target = fieldShortcuts[e.key]
        ? document.querySelector(fieldShortcuts[e.key])
        : null;

      if (!target && productShortcuts[e.key]) {
        const activeRow = document.activeElement.closest("#itemsBody tr");
        const row = activeRow || document.querySelector("#itemsBody tr");
        target = row?.querySelector(productShortcuts[e.key]) || null;
      }

      if (target) {
        e.preventDefault();
        target.focus();
        return;
      }
    }

    // CTRL + P → Print
    if (e.key === "p") {
      e.preventDefault();
      document.getElementById("printBtn").click();
    }

    // CTRL + S → Save PDF
    if (e.key === "s") {
      e.preventDefault();
      document.getElementById("savePdfBtn").click();
    }

    // CTRL + → Item Code
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const row = document.activeElement.closest("tr");
      row?.querySelector(".item-code")?.focus();
    }

    // CTRL + ← Description
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      const row = document.activeElement.closest("tr");
      row?.querySelector(".item-desc")?.focus();
    }
  }

  /* ===== ENTER = NEXT FIELD ===== */
  if (e.key === "Enter") {
    e.preventDefault();

    const inputs = Array.from(
      document.querySelectorAll(
        ".item-desc, .item-code, .item-qty, .item-price,.top-row input"
      )
    );

    const index = inputs.indexOf(document.activeElement);

    if (index > -1 && index < inputs.length - 1) {
      inputs[index + 1].focus();
    }
  }
  let popupRow = null;
  let activeIndex = 0;

  /* ===== OPEN POPUP (F2) ===== */
  document.addEventListener("keydown", e => {
    if (e.key === "F2") {
      e.preventDefault();
      const active = document.activeElement;

      if (active.classList.contains("item-desc") || active.classList.contains("item-code")) {
        popupRow = active.closest("tr");
        openPopup();
      }
    }

    if (e.key === "Escape") closePopup();
  });

  /* ===== OPEN ===== */
  function openPopup() {
    document.getElementById("itemPopup").classList.remove("hidden");
    document.getElementById("popupSearch").value = "";
    activeIndex = 0;
    renderPopupList("");
    document.getElementById("popupSearch").focus();
  }

  /* ===== CLOSE ===== */
  function closePopup() {
    document.getElementById("itemPopup").classList.add("hidden");
  }

  /* ===== LOAD ITEMS ===== */
  const items = Array.from(document.querySelectorAll("#itemList option")).map(o => ({
    name: o.value,
    code: o.dataset.code
  }));

  /* ===== RENDER LIST ===== */
  function renderPopupList(filter) {
    const list = document.getElementById("popupList");
    list.innerHTML = "";

    const filtered = items.filter(i =>
      i.name.toLowerCase().includes(filter) ||
      i.code.toLowerCase().includes(filter)
    );

    filtered.forEach((item, i) => {
      const li = document.createElement("li");
      li.textContent = `${item.name} (${item.code})`;
      if (i === activeIndex) li.classList.add("active");

      li.onclick = () => selectItem(item);
      list.appendChild(li);
    });
  }

  /* ===== SEARCH ===== */
  document.getElementById("popupSearch").addEventListener("input", e => {
    activeIndex = 0;
    renderPopupList(e.target.value.toLowerCase());
  });

  /* ===== KEY NAVIGATION ===== */
  document.getElementById("popupSearch").addEventListener("keydown", e => {
    const list = document.querySelectorAll("#popupList li");

    if (e.key === "ArrowDown") {
      activeIndex = Math.min(activeIndex + 1, list.length - 1);
    }

    if (e.key === "ArrowUp") {
      activeIndex = Math.max(activeIndex - 1, 0);
    }

    if (e.key === "Enter" && list[activeIndex]) {
      const text = list[activeIndex].textContent;
      const code = text.match(/\((.*?)\)/)[1];
      const item = items.find(i => i.code === code);
      selectItem(item);
    }

    renderPopupList(e.target.value.toLowerCase());
  });

  /* ===== SELECT ITEM ===== */
  function selectItem(item) {
    const description = capitalizeFirstLetter(item.name || "");
    popupRow.querySelector(".item-desc").value = description;
    popupRow.querySelector(".item-desc").title = description;
    popupRow.querySelector(".item-code").value = item.code;
    closePopup();
    popupRow.querySelector(".item-qty").focus();
  }

});
