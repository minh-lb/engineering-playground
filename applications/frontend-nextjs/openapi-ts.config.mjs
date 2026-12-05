import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "../api-docs/openapi.yaml",
  output: "src/lib/api/generated",
  plugins: ["@hey-api/client-fetch", "@hey-api/typescript", "@hey-api/sdk"],
});
