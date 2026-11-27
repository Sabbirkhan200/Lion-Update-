const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

let mainWindow;
const getInvoiceStorePath = () => path.join(app.getPath("userData"), "lion-invoices.json");

function readInvoices() {
  const storePath = getInvoiceStorePath();
  if (!fs.existsSync(storePath)) return [];
  try {
    const invoices = JSON.parse(fs.readFileSync(storePath, "utf8"));
    return Array.isArray(invoices) ? invoices : [];
  } catch (error) {
    console.error("Failed to read invoice store:", error);
    return [];
  }
}

function writeInvoices(invoices) {
  fs.writeFileSync(getInvoiceStorePath(), JSON.stringify(invoices, null, 2), "utf8");
}

function nextInvoiceNumber(invoices) {
  const numbers = invoices.map(invoice => {
    const match = String(invoice.invoiceNo || "").match(/(\d+)$/);
    return match ? parseInt(match[1], 10) : 0;
  });
  const highest = numbers.length ? Math.max(...numbers) : 0;
  return `Lion-${String(highest + 1).padStart(2, "0")}`;
}

function normalizeInvoiceNumber(invoiceNo) {
  return String(invoiceNo || "").trim().toLowerCase();
}

function getOutstandingInvoiceBalance(invoice) {
  const storedDue = Number(invoice.due);
  const calculatedDue = (Number(invoice.total) || 0) - (Number(invoice.advance) || 0);
  return Math.max(0, Number.isFinite(storedDue) ? storedDue : 0, calculatedDue);
}

function updatePaymentHistory(existingInvoice, updatedInvoice, now) {
  const history = Array.isArray(existingInvoice && existingInvoice.paymentHistory)
    ? existingInvoice.paymentHistory.map(payment => ({ ...payment }))
    : [];
  const previousAdvance = Math.max(0, Number(existingInvoice && existingInvoice.advance) || 0);
  const updatedAdvance = Math.max(0, Number(updatedInvoice.advance) || 0);

  if (existingInvoice && history.length === 0 && previousAdvance > 0.005) {
    history.push({
      amount: previousAdvance,
      method: existingInvoice.paymentMethod || "Cash",
      paidAt: existingInvoice.updatedAt || existingInvoice.createdAt || now
    });
  }

  const difference = Math.round((updatedAdvance - previousAdvance) * 100) / 100;
  if (Math.abs(difference) > 0.005) {
    history.push({
      amount: difference,
      method: difference > 0 ? updatedInvoice.paymentMethod || "Cash" : "Adjustment",
      paidAt: now
    });
  }

  return history;
}

app.disableHardwareAcceleration();
app.commandLine.appendSwitch("disable-gpu");
app.commandLine.appendSwitch("disable-software-rasterizer");
app.commandLine.appendSwitch("disable-features", "UseSkiaRenderer");

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 900,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "index.html"));
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.webContents.once("did-finish-load", () => {
    if (mainWindow && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.on("did-fail-load", (event, errorCode, errorDescription, validatedURL) => {
    console.error(
      `Failed to load ${validatedURL}: ${errorDescription} (${errorCode})`
    );
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}


// ================= PRINT =================
ipcMain.handle("print-page", async (event) => {
  if (mainWindow) {
    // Wait a moment for content to fully render
    await new Promise(resolve => setTimeout(resolve, 300));
    
    await mainWindow.webContents.print({
      silent: false,
      printBackground: true,
      pageSize: "A4",
      margins: {
        marginType: "default",
        top: 10,
        bottom: 10,
        left: 10,
        right: 10
      }
    });
  }
});

// ================= SAVE AS PDF =================
ipcMain.handle("save-pdf", async (event, invoiceNo) => {
  try {
    if (!mainWindow) throw new Error("Main window not found");

    // Ensure page fully rendered
    await mainWindow.webContents.executeJavaScript(
      "document.fonts.ready"
    );

    const pdfData = await mainWindow.webContents.printToPDF({
      printBackground: true,
      landscape: false
    });

    const documentsPath = app.getPath("documents");
    const invoiceFolder = path.join(documentsPath, "FNF Invoices");

    if (!fs.existsSync(invoiceFolder)) {
      fs.mkdirSync(invoiceFolder, { recursive: true });
    }

    const safeInvoiceNo = String(invoiceNo || "invoice")
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-");
    const pdfPath = path.join(invoiceFolder, `${safeInvoiceNo}.pdf`);

    fs.writeFileSync(pdfPath, pdfData);

    console.log("✅ PDF saved:", pdfPath);
    return { success: true, path: pdfPath };

  } catch (err) {
    console.error("❌ PDF error:", err);
    return { success: false, error: err.message };
  }
});

// ================= INVOICE STORAGE =================
ipcMain.handle("invoice-save", async (event, invoice) => {
  try {
    if (!invoice || typeof invoice !== "object") {
      throw new Error("Invalid invoice data");
    }

    const invoices = readInvoices();
    const now = new Date().toISOString();
    let saved;
    let created = false;

    if (invoice.id) {
      const index = invoices.findIndex(item => item.id === invoice.id);
      if (index === -1) throw new Error("Invoice not found");
      const invoiceNo = String(invoice.invoiceNo || invoices[index].invoiceNo || "").trim();
      const normalizedInvoiceNo = normalizeInvoiceNumber(invoiceNo);
      const duplicateIndex = normalizedInvoiceNo
        ? invoices.findIndex((item, itemIndex) =>
          itemIndex !== index &&
          normalizeInvoiceNumber(item.invoiceNo) === normalizedInvoiceNo
        )
        : -1;
      if (duplicateIndex !== -1) {
        throw new Error("Invoice number already exists");
      }
      saved = {
        ...invoices[index],
        ...invoice,
        invoiceNo,
        paymentHistory: updatePaymentHistory(invoices[index], invoice, now),
        updatedAt: now
      };
      invoices[index] = saved;
    } else {
      const invoiceNo = String(invoice.invoiceNo || "").trim() ||
        nextInvoiceNumber(invoices);
      const existingIndex = invoices.findIndex(item =>
        normalizeInvoiceNumber(item.invoiceNo) === normalizeInvoiceNumber(invoiceNo)
      );

      if (existingIndex !== -1) {
        const existing = invoices[existingIndex];
        saved = {
          ...existing,
          ...invoice,
          id: existing.id,
          invoiceNo: existing.invoiceNo,
          createdAt: existing.createdAt,
          paymentHistory: updatePaymentHistory(existing, invoice, now),
          updatedAt: now
        };
        invoices[existingIndex] = saved;
      } else {
        saved = {
          ...invoice,
          invoiceNo,
          id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          paymentHistory: updatePaymentHistory(null, invoice, now),
          createdAt: now,
          updatedAt: now
        };
        invoices.push(saved);
        created = true;
      }
    }

    writeInvoices(invoices);
    return { success: true, invoice: saved, created };
  } catch (error) {
    console.error("Invoice save error:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("invoice-list", async () => {
  return readInvoices().sort((a, b) =>
    String(b.updatedAt || b.createdAt || "").localeCompare(
      String(a.updatedAt || a.createdAt || "")
    )
  );
});

ipcMain.handle("invoice-get-next-number", async () => {
  return nextInvoiceNumber(readInvoices());
});

ipcMain.handle("invoice-delete", async (event, id) => {
  try {
    const invoices = readInvoices();
    const invoice = invoices.find(item => item.id === id);
    if (!invoice) {
      throw new Error("Invoice not found");
    }
    if (getOutstandingInvoiceBalance(invoice) > 0.005) {
      throw new Error("Invoice has an outstanding balance and cannot be deleted");
    }
    const filtered = invoices.filter(invoice => invoice.id !== id);
    writeInvoices(filtered);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});


app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (mainWindow === null) {
    createWindow();
  }
});
