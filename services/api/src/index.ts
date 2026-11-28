import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { db } from "./db.js";
import { artifactsRouter } from "./routes/artifacts.js";
import { tasksRouter } from "./routes/tasks.js";
import { agentsRouter } from "./routes/agents.js";
import { statsRouter } from "./routes/stats.js";
import { indexer } from "./indexer.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Routes
app.use("/artifacts", artifactsRouter);
app.use("/tasks", tasksRouter);
app.use("/agents", agentsRouter);
app.use("/stats", statsRouter);

app.get("/health", async (_req, res) => {
  const stats = await db.getStats();
  res.json({
    status: "ok",
    lastIndexedBlock: stats.lastIndexedBlock,
    uptime: process.uptime()
  });
});

async function start() {
  await db.init();
  indexer.start().catch((err) => console.error("[Indexer Error]", err));

  app.listen(port, () => {
    console.log(`[Vouch API] Server listening on port ${port}`);
  });
}

start().catch(console.error);

