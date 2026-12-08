import { defineConfig } from "@playwright/test";
import { createPlaywrightConfig } from "@cognotik/e2e-demo-kit";

export default defineConfig(
  createPlaywrightConfig({
    webgl: false,
  }),
);
