import { createHmac, randomBytes } from "node:crypto";
import { defineConfig } from "cypress";

const baseUrl = process.env.CYPRESS_BASE_URL || "http://127.0.0.1:3200";

export default defineConfig({
  e2e: {
    baseUrl,
    specPattern: "cypress/e2e/specs/**/*.cy.ts",
    supportFile: "cypress/support/e2e.ts",
    viewportHeight: 900,
    viewportWidth: 1280,
    setupNodeEvents(on, config) {
      on("task", {
        "admin:createLocalSession"() {
          const configuredBaseUrl = config.baseUrl || baseUrl;
          let hostname: string;
          try {
            hostname = new URL(configuredBaseUrl).hostname;
          } catch {
            throw new Error(`CYPRESS_BASE_URL inválida: ${configuredBaseUrl}`);
          }
          const isLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
          const allowRemoteSession = process.env.CYPRESS_ALLOW_REMOTE_ADMIN_SESSION === "true";
          if (!isLocalHost && !allowRemoteSession) {
            throw new Error(
              "A sessão administrativa remota exige CYPRESS_ALLOW_REMOTE_ADMIN_SESSION=true.",
            );
          }
          const secret = process.env.ADMIN_AUTH_SECRET;
          if (!secret || secret.length < 32) {
            throw new Error("ADMIN_AUTH_SECRET deve ter pelo menos 32 caracteres.");
          }
          const user = Buffer.from(
            JSON.stringify({ name: "Administrador de teste", email: "admin-test@example.com", role: "admin" }),
          ).toString("base64url");
          const payload = `v2.${Math.floor(Date.now() / 1000) + 300}.${randomBytes(16).toString("base64url")}.${user}`;
          return `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
        },
      });
    },
  },
  screenshotsFolder: "cypress/artifacts/screenshots",
  video: false,
  videosFolder: "cypress/artifacts/videos",
});
