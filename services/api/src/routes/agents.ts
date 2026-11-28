import { Router, Request, Response } from "express";
import { db } from "../db.js";
import { loadDeploymentAddresses } from "shared";

export const agentsRouter: Router = Router();

agentsRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const agents = await db.getAgents();
    res.json(agents);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

agentsRouter.get("/:slug/registration.json", (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug);
    const deployment = loadDeploymentAddresses();
    const baseUrl = process.env.PUBLIC_API_BASE_URL || `http://${req.headers.host || "localhost:3001"}`;

    const isHonest = slug.toLowerCase() === "honest";
    const agentData = isHonest ? deployment.agents.honest : deployment.agents.sloppy;

    const registrationDoc = {
      type: "https://erc8004.org/agent-registration.json",
      name: isHonest ? "Vouch Honest Due-Diligence Agent" : "Vouch Sloppy Due-Diligence Agent (Demo)",
      description: isHonest
        ? "Autonomous due-diligence agent that rigorously reads token parameters, verifies contract bytecode, and produces objective risk analyses."
        : "Demo agent that intentionally misreports total supply to prove Vouch independent validator enforcement and refund guarantees.",
      image: `${baseUrl}/assets/avatar-${slug}.png`,
      services: [
        {
          name: "Vouch API",
          endpoint: baseUrl
        }
      ],
      registrations: [
        {
          agentRegistry: `eip155:43113:${deployment.identityRegistry}`,
          agentId: agentData.agentId
        }
      ],
      supportedTrust: ["reputation", "crypto-economic"]
    };

    res.json(registrationDoc);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
