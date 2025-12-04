const fs = require("fs");
const path = require("path");
const axios = require("axios");

const GEMINI_MODEL = "gemini-2.5-flash"; 
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const GEMINI_API_KEY =
  process.env.GEMINI_API_KEY || "AIzaSyCed5NRQjXk56ScA9plLlgh7-Fnu-eMUyg";

// simple in-memory store (demo)
const invoices = [];

// ---------- Helper: clean JSON text from Gemini ----------
function extractJson(text) {
  if (!text) return null;

  // kabhi-kabhi ```json ... ``` ke andar aata hai
  const codeBlockMatch = text.match(/```json([\s\S]*?)```/i);
  if (codeBlockMatch) {
    text = codeBlockMatch[1];
  }

  // outer text ke beech ka first '{' se last '}' tak ka part nikaal lo
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }

  try {
    return JSON.parse(text);
  } catch (e) {
    console.error("Failed to parse JSON from Gemini:", e);
    return null;
  }
}

// ---------- POST /api/invoices/parse ----------
exports.parseInvoice = async (req, res) => {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ message: "Invoice file is required" });
    }

    const filePath = req.file.path;
    const mimeType = req.file.mimetype || "image/jpeg";

    // file -> base64
    const bytes = fs.readFileSync(filePath);
    const base64 = bytes.toString("base64");

    // Prompt: Gemini se direct JSON mango
    const prompt = `
You are an OCR engine for invoices.
Read the text in this image and return ONLY a JSON object with these keys:

- invoiceNumber
- invoiceDate        (in format YYYY-MM-DD if possible, else as in invoice)
- dueDate
- customerName
- customerEmail
- customerAddress
- subtotal
- tax
- total
- notes

If any field is missing in the invoice, return an empty string for that key.
Do NOT add any explanation text, ONLY JSON.
`;

    const body = {
      contents: [
        {
          parts: [
            {
              inline_data: {
                mime_type: mimeType,
                data: base64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],
    };

    const { data } = await axios.post(GEMINI_ENDPOINT, body, {
      headers: {
        "x-goog-api-key": GEMINI_API_KEY,
        "Content-Type": "application/json",
      },
      timeout: 60000,
      maxBodyLength: Infinity,
    });

    // temp file delete
    fs.unlink(filePath, () => {});

    const textResponse =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("") || "";

    const json = extractJson(textResponse);

    if (!json) {
      console.error("Gemini raw response text:", textResponse);
      return res.status(502).json({
        message: "Gemini did not return valid JSON",
        details: textResponse,
      });
    }

    // Ensure all expected keys exist
    const result = {
      invoiceNumber: json.invoiceNumber || "",
      invoiceDate: json.invoiceDate || "",
      dueDate: json.dueDate || "",
      customerName: json.customerName || "",
      customerEmail: json.customerEmail || "",
      customerAddress: json.customerAddress || "",
      subtotal: json.subtotal || "",
      tax: json.tax || "",
      total: json.total || "",
      notes: json.notes || "",
    };

    return res.json(result);
  } catch (err) {
    console.error(
      "parseInvoice error:",
      err?.response?.data || err.message || err
    );
    return res.status(500).json({
      message: "Gemini API error",
      details: err?.response?.data || err.message || String(err),
    });
  }
};

// ---------- POST /api/invoices (save) ----------
exports.createInvoice = async (req, res) => {
  try {
    const invoice = req.body;
    if (!invoice) {
      return res
        .status(400)
        .json({ message: "Invoice payload required" });
    }

    invoice.id = invoices.length + 1;
    invoices.push(invoice);

    return res.status(201).json({
      message: "Invoice saved (in-memory). Replace with DB logic.",
      invoice,
    });
  } catch (err) {
    console.error("Save error:", err);
    return res
      .status(500)
      .json({ message: "Error saving invoice" });
  }
};
