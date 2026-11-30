import "dotenv/config";
import os from "node:os";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import notesRouter from "./routes/notes.js";

const PORT = Number(process.env.PORT) || 3000;
const POD_NAME = process.env.POD_NAME || os.hostname();
const DB_RETRY_DELAY_MS = 5000;

function buildMongoUri() {
  if (process.env.MONGO_URI) {
    return process.env.MONGO_URI;
  }

  const host = process.env.MONGO_HOST || "localhost";
  const port = process.env.MONGO_PORT || "27017";
  const db = process.env.MONGO_DB || "notesdb";
  const user = process.env.MONGO_USER;
  const password = process.env.MONGO_PASSWORD;
  const authSource = process.env.MONGO_AUTH_SOURCE || "admin";

  if (user && password) {
    const encodedUser = encodeURIComponent(user);
    const encodedPass = encodeURIComponent(password);
    return `mongodb://${encodedUser}:${encodedPass}@${host}:${port}/${db}?authSource=${authSource}`;
  }

  return `mongodb://${host}:${port}/${db}`;
}

const MONGO_URI = buildMongoUri();

const app = express();

app.use(cors());
app.use(express.json());

// Expose pod/container hostname in response headers for easy K8s load-balancing checks
app.use((_req, res, next) => {
  res.setHeader("X-Pod-Name", POD_NAME);
  next();
});

// Kubernetes Liveness Probe - is the Node process running?
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    pod: POD_NAME,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// Kubernetes Readiness Probe - is the app connected to MongoDB and ready for traffic?
app.get("/ready", (_req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  if (!isConnected) {
    return res.status(503).json({
      status: "not_ready",
      pod: POD_NAME,
      dbConnected: false,
    });
  }
  res.status(200).json({
    status: "ready",
    pod: POD_NAME,
    dbConnected: true,
  });
});

// Lightweight runtime info endpoint used by the frontend status indicator
app.get("/api/info", (_req, res) => {
  res.json({
    service: "notes-backend",
    pod: POD_NAME,
    dbConnected: mongoose.connection.readyState === 1,
  });
});

app.use("/api/notes", notesRouter);

// Error handler
app.use((err, _req, res, _next) => {
  console.error("[error]", err);
  if (err.name === "ValidationError") {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: "Internal server error" });
});

let retryTimer = null;
let isShuttingDown = false;

async function connectToMongo() {
  if (isShuttingDown) return;

  try {
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[db] Connected to MongoDB`);
  } catch (err) {
    console.error(
      `[db] Connection failed (${err.message}). Retrying in ${DB_RETRY_DELAY_MS / 1000}s...`
    );
    retryTimer = setTimeout(connectToMongo, DB_RETRY_DELAY_MS);
  }
}

mongoose.connection.on("disconnected", () => {
  if (!isShuttingDown) {
    console.warn("[db] Disconnected from MongoDB");
  }
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`[server] Notes API listening on port ${PORT} (pod: ${POD_NAME})`);
  connectToMongo();
});

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[server] Received ${signal}, shutting down gracefully...`);

  if (retryTimer) {
    clearTimeout(retryTimer);
  }

  server.close(async () => {
    try {
      await mongoose.connection.close();
      console.log("[db] MongoDB connection closed");
    } catch (err) {
      console.error("[db] Error closing MongoDB connection:", err);
    }
    process.exit(0);
  });

  // Fallback forced exit if connections hang
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
