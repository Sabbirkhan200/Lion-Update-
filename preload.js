const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  printPage: () => ipcRenderer.invoke("print-page"),
  savePdf: (invoiceNo) => ipcRenderer.invoke("save-pdf", invoiceNo),
  saveInvoice: (invoice) => ipcRenderer.invoke("invoice-save", invoice),
  listInvoices: () => ipcRenderer.invoke("invoice-list"),
  getNextInvoiceNumber: () => ipcRenderer.invoke("invoice-get-next-number"),
  deleteInvoice: (id) => ipcRenderer.invoke("invoice-delete", id)
});
