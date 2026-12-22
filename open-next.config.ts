import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every Founda page is rendered per request for the signed-in member, so there
// is no incremental (ISR) cache to configure yet.
export default defineCloudflareConfig({});
