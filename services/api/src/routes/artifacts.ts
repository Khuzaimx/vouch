import { Router, Request, Response } from "express";
import { db } from "../db.js";
import { hashCanonicalJson } from "shared";

export const artifactsRouter: Router = Router();

artifactsRouter.post("/", async (req: Request, res: Response) => {
  try {
    const raw = req.body;
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ error: "Invalid JSON body" });
      return;
    }

    const payloadStr = JSON.stringify(raw);
    if (Buffer.byteLength(payloadStr, "utf8") > 65536) {
      res.status(413).json({ error: "Document exceeds 64 KB limit" });
      return;
    }

    const hash = hashCanonicalJson(raw);
    await db.saveArtifact(hash, raw);

    const baseUrl = process.env.PUBLIC_API_BASE_URL || `http://${req.headers.host || "localhost:3001"}`;
    res.status(201).json({
      uri: `${baseUrl}/artifacts/${hash}`,
      hash
    });
  } catch (err: any) {
    console.error("[Artifacts POST]", err);
    res.status(500).json({ error: err.message || "Failed to save artifact" });
  }
});

artifactsRouter.get("/:hash", async (req: Request, res: Response) => {
  try {
    const hash = String(req.params.hash);
    const doc = await db.getArtifact(hash);

    if (!doc) {
      res.status(404).json({ error: "Artifact not found" });
      return;
    }

    // Integrity check: recompute hash on read and fail loudly if mismatch
    const recomputedHash = hashCanonicalJson(doc);
    if (recomputedHash.toLowerCase() !== hash.toLowerCase()) {
      res.status(500).json({
        error: "Integrity violation: artifact content hash does not match its URI identifier!"
      });
      return;
    }

    res.status(200).json(doc);
  } catch (err: any) {
    console.error("[Artifacts GET]", err);
    res.status(500).json({ error: err.message || "Failed to retrieve artifact" });
  }
});
