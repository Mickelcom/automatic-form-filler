const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

const { parseInvoice, createInvoice } = require("./controllers/invoiceController");

const app = express();

app.use(cors());
app.use(express.json());

const upload = multer({
  dest: path.join(__dirname, "uploads"),
});

// Routes
app.post("/api/invoices/parse", upload.single("invoice"), parseInvoice);
app.post("/api/invoices", createInvoice);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
