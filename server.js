const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-this-password";
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_FILE = path.join(DATA_DIR, "orders.json");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, "[]");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safe}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 8 },
  fileFilter: (_, file, cb) => {
    const ok = /\.(pdf|jpg|jpeg|png|webp)$/i.test(file.originalname);
    cb(ok ? null : new Error("Only PDF, JPG, PNG and WEBP files are allowed."), ok);
  }
});

function readOrders() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return []; }
}
function writeOrders(orders) {
  fs.writeFileSync(DB_FILE, JSON.stringify(orders, null, 2));
}
function requireAdmin(req, res, next) {
  const token = req.headers.authorization || "";
  if (token !== `Bearer ${ADMIN_PASSWORD}`) return res.status(401).json({ error: "Admin login required." });
  next();
}
function pickupCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

app.get("/api/health", (_, res) => res.json({ ok: true, shop: "Goldan Studio" }));

app.post("/api/orders", upload.array("documents", 8), (req, res) => {
  try {
    const body = req.body;
    if (!req.files || !req.files.length) return res.status(400).json({ error: "Please upload at least one document." });
    const order = {
      id: crypto.randomUUID(),
      pickupCode: pickupCode(),
      customerName: String(body.customerName || "Customer").slice(0, 80),
      phone: String(body.phone || "").slice(0, 20),
      printType: body.printType === "bw" ? "Black & White" : body.printType === "aadhaar" ? "Aadhaar Print" : "Colour",
      sides: body.sides === "both" ? "Front & Back" : "Single Side",
      copies: Math.max(1, Math.min(100, Number(body.copies) || 1)),
      notes: String(body.notes || "").slice(0, 500),
      files: req.files.map(f => ({ name: f.originalname, url: `/uploads/${f.filename}`, size: f.size })),
      status: "New",
      createdAt: new Date().toISOString()
    };
    const orders = readOrders();
    orders.unshift(order);
    writeOrders(orders);
    res.status(201).json({ message: "Order received.", pickupCode: order.pickupCode, orderId: order.id });
  } catch (e) { res.status(500).json({ error: "Could not save order." }); }
});

app.post("/api/admin/login", (req, res) => {
  if (String(req.body.password || "") !== ADMIN_PASSWORD) return res.status(401).json({ error: "Incorrect password." });
  res.json({ token: ADMIN_PASSWORD });
});
app.get("/api/admin/orders", requireAdmin, (_, res) => res.json(readOrders()));
app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const allowed = ["New", "Printing", "Ready", "Completed", "Cancelled"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ error: "Invalid status." });
  const orders = readOrders();
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  order.status = req.body.status;
  writeOrders(orders);
  res.json(order);
});
app.get("/api/admin/settings", requireAdmin, (_, res) => {
  const settingsFile = path.join(DATA_DIR, "settings.json");
  const defaults = { bw: 2, colour: 10, aadhaar: 5 };
  if (!fs.existsSync(settingsFile)) fs.writeFileSync(settingsFile, JSON.stringify(defaults));
  res.json(JSON.parse(fs.readFileSync(settingsFile, "utf8")));
});
app.put("/api/admin/settings", requireAdmin, (req, res) => {
  const settings = {
    bw: Math.max(0, Number(req.body.bw) || 0),
    colour: Math.max(0, Number(req.body.colour) || 0),
    aadhaar: Math.max(0, Number(req.body.aadhaar) || 0)
  };
  fs.writeFileSync(path.join(DATA_DIR, "settings.json"), JSON.stringify(settings, null, 2));
  res.json(settings);
});

app.get("/admin", (_, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err) return res.status(400).json({ error: err.message || "Request failed." });
  next();
});

app.listen(PORT, () => console.log(`Goldan Studio running on port ${PORT}`));