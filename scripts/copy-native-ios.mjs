/**
 * Copies the Epson printer plugin sources into the generated Xcode project.
 * Run automatically by `npm run ios:add` / `npm run ios:sync`.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const target = join(process.cwd(), "ios", "App", "App");
if (!existsSync(target)) {
  console.error("ios/App/App not found — run `npx cap add ios` first.");
  process.exit(1);
}
mkdirSync(target, { recursive: true });

// Remove legacy files that can keep an old plugin/controller implementation in
// the App target. Xcode resolves these by file path, so leaving them beside the
// generated ViewController can make a clean build continue loading stale code.
for (const file of readdirSync(target)) {
  if (
    file === "EpsonPrinterPlugin.m" ||
    /^(?:EpsonPrinterPlugin|ViewController|SceneDelegate|AppDelegate) 2\.(swift|m)$/.test(file)
  ) {
    rmSync(join(target, file));
    console.log(`removed obsolete ${file}`);
  }
}

for (const file of [
  "EpsonPrinterPlugin.swift",
  "ViewController.swift",
  "SceneDelegate.swift",
  "AppDelegate.swift",
]) {
  copyFileSync(join(process.cwd(), "native", "ios", file), join(target, file));
  console.log(`copied ${file} -> ios/App/App/`);
}

console.log(
  "\nThe Epson native files are ready for Capacitor sync.\n" +
    "Keep the bridging header import <ePOS2/ePOS2.h> and ePOS2.xcframework set to Embed & Sign.",
);
