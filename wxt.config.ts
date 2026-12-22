import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
    srcDir: "src",
    imports: false,
    modules: ["@wxt-dev/module-react"],
    vite: () => ({ plugins: [tailwindcss()] }),
    manifest: ({ browser }) => ({
        name: "21sum",
        permissions: ["storage", "scripting", "activeTab", "alarms", "webNavigation"],
        host_permissions: [
            "https://*.reddit.com/*",
            "https://news.ycombinator.com/*",
            "https://api.openai.com/*",
            "https://auth.openai.com/*",
        ],
        optional_host_permissions: ["https://*/*", "http://*/*"],
        action: { default_title: "Summarise this page" },
        commands: {
            _execute_action: { suggested_key: { default: "Alt+Shift+S" } },
        },
        web_accessible_resources: [{ resources: ["panel.html"], matches: ["<all_urls>"] }],
        ...(browser === "firefox" && {
            browser_specific_settings: {
                gecko: {
                    id: "21sum@offbeatport",
                    strict_min_version: "140.0",
                    data_collection_permissions: { required: ["websiteContent"] },
                },
            },
        }),
    }),
});
