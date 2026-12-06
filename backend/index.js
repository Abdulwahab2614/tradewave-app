const express = require("express");
require("dotenv").config();
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");
const crypto = require("crypto");
const path = require("path");
const { HoldingModel } = require("./model/HoldingModel");
const { PositionsModel } = require("./model/PostionsModel");
const { OrdersModel } = require("./model/OrdersModel");
const { UserModel } = require("./model/UserModel");

const PORT = process.env.PORT || 5000;
const url = process.env.MONGO_URL;

if (process.env.NODE_ENV === "production" && !process.env.AUTH_SECRET) {
  console.error("AUTH_SECRET must be set in production.");
  process.exit(1);
}
const authSecret = process.env.AUTH_SECRET || "tradewave-dev-secret";

const app = express();
app.use(cors({
  origin: [
    "https://tradewave-app-weld.vercel.app",
    "https://tradewave-app-qnm8.vercel.app",
    "http://localhost:3000",
    "http://localhost:3001"
  ],
  credentials: true
}));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public", "frontend")));
app.use("/dashboard", express.static(path.join(__dirname, "public", "dashboard")));

/* ---------------- auth helpers ---------------- */

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const passwordHash = crypto
    .pbkdf2Sync(password, salt, 100000, 64, "sha512")
    .toString("hex");

  return { passwordHash, passwordSalt: salt };
}

function verifyPassword(password, passwordSalt, passwordHash) {
  const hashedPassword = crypto
    .pbkdf2Sync(password, passwordSalt, 100000, 64, "sha512")
    .toString("hex");

  return crypto.timingSafeEqual(
    Buffer.from(hashedPassword, "hex"),
    Buffer.from(passwordHash, "hex")
  );
}

function createToken(user) {
  const payload = {
    id: user._id.toString(),
    email: user.email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", authSecret)
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

function verifyToken(token) {
  if (!token || !token.includes(".")) {
    return null;
  }

  const [encodedPayload, signature] = token.split(".");
  const expectedSignature = crypto
    .createHmac("sha256", authSecret)
    .update(encodedPayload)
    .digest("base64url");

  const a = Buffer.from(signature || "");
  const b = Buffer.from(expectedSignature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));

    if (!payload.exp || payload.exp < Date.now()) {
      return null;
    }

    return payload;
  } catch (error) {
    return null;
  }
}

function sanitizeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
  };
}

// Protects routes: requires "Authorization: Bearer <token>"
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({ message: "Authentication required." });
  }

  req.user = payload;
  next();
}

/* ---------------- auth routes ---------------- */

app.post("/auth/signup", async (req, res) => {
  try {
    const { fullName, email, password } = req.body || {};

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: "Full name, email, and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters long." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await UserModel.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const { passwordHash, passwordSalt } = hashPassword(password);
    const user = await UserModel.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      passwordSalt,
    });

    return res.status(201).json({
      message: "Account created successfully.",
      token: createToken(user),
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("signup error:", error.message);
    return res.status(500).json({ message: "Unable to create account right now." });
  }
});

app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await UserModel.findOne({ email: email.trim().toLowerCase() });

    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    return res.json({
      message: "Login successful.",
      token: createToken(user),
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("login error:", error.message);
    return res.status(500).json({ message: "Unable to log in right now." });
  }
});

app.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const user = await UserModel.findById(req.user.id);

    if (!user) {
      return res.status(401).json({ message: "User not found." });
    }

    return res.json({ user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: "Unable to verify the current user." });
  }
});

/* ---------------- data routes (login required) ---------------- */

app.get("/allHoldings", requireAuth, async (req, res) => {
  try {
    res.json(await HoldingModel.find({}));
  } catch (error) {
    res.status(500).json({ message: "Unable to load holdings." });
  }
});

app.get("/allPositions", requireAuth, async (req, res) => {
  try {
    res.json(await PositionsModel.find({}));
  } catch (error) {
    res.status(500).json({ message: "Unable to load positions." });
  }
});

app.get("/allOrders", requireAuth, async (req, res) => {
  try {
    res.json(await OrdersModel.find({ user: req.user.id }).sort({ _id: -1 }));
  } catch (error) {
    res.status(500).json({ message: "Unable to load orders." });
  }
});

app.post("/newOrder", requireAuth, async (req, res) => {
  try {
    const { name, qty, price, mode } = req.body || {};
    const quantity = Number(qty);
    const orderPrice = Number(price);
    const orderMode = String(mode || "").toUpperCase();

    if (!name || !(quantity >= 1) || !(orderPrice >= 0) || !["BUY", "SELL"].includes(orderMode)) {
      return res.status(400).json({
        message: "Invalid order. Name, quantity (1 or more), price and mode (BUY/SELL) are required.",
      });
    }

    const order = await OrdersModel.create({
      user: req.user.id,
      name,
      qty: quantity,
      price: orderPrice,
      mode: orderMode,
    });

    res.status(201).json(order);
  } catch (error) {
    console.error("order error:", error.message);
    res.status(500).json({ message: "Unable to place the order." });
  }
});

/* ---------------- serve the built React apps ---------------- */

const sendIndex = (folder) => (req, res) => {
  res.sendFile(path.join(__dirname, "public", folder, "index.html"), (err) => {
    if (err && !res.headersSent) res.status(404).send("Not found");
  });
};

app.get(/^\/dashboard(?:\/.*)?$/, sendIndex("dashboard"));

app.get(
  /^(?!\/auth(?:\/|$)|\/allHoldings$|\/allPositions$|\/allOrders$|\/newOrder$).*/,
  sendIndex("frontend")
);

/* ---------------- start ---------------- */

async function start() {
  if (!url) {
    console.error("MONGO_URL is not set. Create backend/.env (see .env.example).");
    process.exit(1);
  }

  try {
    await mongoose.connect(url);
    console.log("Db started");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    if (/auth/i.test(error.message)) {
      console.error(
        "Check the username/password in MONGO_URL: remove any < > brackets and URL-encode special characters."
      );
    }
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Your Application is now running on port ${PORT}`);
  });
}

if (require.main === module) {
  start();
}

module.exports = app;
