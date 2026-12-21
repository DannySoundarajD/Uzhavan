import express from "express";
import { fileURLToPath } from "node:url";
import { siteRoutes } from "../backend/site.js";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const { NGROK_HOST } = loadEnv(mode, process.cwd(), "NGROK_");
  // Serve the same content files in local development and the standalone API.
  const api = "http://localhost:4000";
  function mountContent(server) {
    const content = express();
    content.use(siteRoutes(fileURLToPath(new URL("../backend/data/", import.meta.url)), async (req, res, next) => {
      const session = await fetch(api + "/api/admin/session", {
        headers: { cookie: req.headers.cookie || "" }
      });
      if (!session.ok) return res.status(401).json({ error: "Sign in to edit the homepage." });
      next();
    }));
    server.middlewares.use((req, res, next) => {
      if (/^\/api\/(admin\/)?site(?:\?|$)/.test(req.url)) return content(req, res);
      next();
    });
  }
  return {
    plugins: [react(), { name: "site-content", configureServer: mountContent, configurePreviewServer: mountContent }],
    server: {
      allowedHosts: NGROK_HOST ? [NGROK_HOST] : [],
      proxy: {
        "/api": api,
      },
    },
  };
});
