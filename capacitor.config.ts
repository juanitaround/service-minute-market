import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native iPad/iPhone wrapper for T.C Services.
 *
 * The native shell loads the published app while the local Capacitor bridge
 * provides native features such as Epson printing. native/web is the required
 * fallback entry point copied by Capacitor during iOS synchronization.
 */
const config: CapacitorConfig = {
  appId: "be.tcservices.portal",
  appName: "T.C Services",
  webDir: "native/web",
  server: {
    url: "https://id-preview--f55fb4f6-03bf-4d50-8bb0-a70f6a91177d.lovable.app",
    cleartext: false,
    allowNavigation: ["*.lovable.app"],
  },
  ios: {
    contentInset: "always",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    StatusBar: { overlaysWebView: false, style: "DARK" },
  },
};

export default config;
