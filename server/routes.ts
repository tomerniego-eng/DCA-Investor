import type { Express } from "express";
import { createServer, type Server } from "node:http";

export async function registerRoutes(app: Express): Promise<Server> {
  app.head("/api", (_req, res) => res.sendStatus(200));
  app.get("/api", (_req, res) => res.json({ status: "ok" }));

  const httpServer = createServer(app);

  return httpServer;
}
