const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, "../../uploads");
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx", ".xlsx", ".csv", ".txt"]);

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Secure base64 attachment upload
router.post("/", requireAuth, (req, res) => {
  try {
    const { fileName, dataBase64 } = req.body;
    if (!fileName || !dataBase64) {
      return res.status(400).json({ error: "fileName and dataBase64 are required" });
    }

    const cleanName = path.basename(String(fileName)).replace(/[^a-zA-Z0-9._-]/g, "_");
    const ext = path.extname(cleanName).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return res.status(400).json({ error: `Unsupported file type (${ext})` });
    }

    const base64Data = String(dataBase64).includes(",")
      ? String(dataBase64).split(",")[1]
      : String(dataBase64);
    const buffer = Buffer.from(base64Data, "base64");

    if (buffer.length > MAX_SIZE_BYTES) {
      return res.status(400).json({ error: "File exceeds 5MB limit" });
    }

    const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${cleanName}`;
    const targetPath = path.join(UPLOAD_DIR, uniqueName);
    fs.writeFileSync(targetPath, buffer);

    return res.status(201).json({
      attachment: {
        name: cleanName,
        url: `/api/uploads/${uniqueName}`,
        size: buffer.length,
        uploadedAt: new Date(),
      },
    });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ error: "Failed to upload file" });
  }
});

// Download / serve uploaded attachment
router.get("/:filename", requireAuth, (req, res) => {
  try {
    const safeFile = path.basename(req.params.filename);
    const filePath = path.join(UPLOAD_DIR, safeFile);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "File not found" });
    }
    return res.sendFile(filePath);
  } catch (err) {
    console.error("Download error:", err);
    return res.status(500).json({ error: "Failed to retrieve file" });
  }
});

module.exports = router;
