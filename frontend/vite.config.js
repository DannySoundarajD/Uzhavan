import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const { NGROK_HOST } = loadEnv(mode, process.cwd(), "NGROK_");
  return {
    plugins: [react()],
    server: {
      allowedHosts: NGROK_HOST ? [NGROK_HOST] : [],
      proxy: {
        "/api": "http://localhost:4000",
      },
    },
  };
});
