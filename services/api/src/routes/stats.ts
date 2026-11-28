import { Router, Request, Response } from "express";
import { db } from "../db.js";

export const statsRouter: Router = Router();

statsRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const stats = await db.getStats();
    res.json(stats);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
