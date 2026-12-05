import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const xcode = require("xcode");
const root = process.cwd();
const projectPath = join(root, "ios", "App", "App.xcodeproj", "project.pbxproj");
const appDir = join(root, "ios", "App", "App");
const configPath = join(appDir, "capacitor.config.json");

const project = xcode.project(projectPath);
project.parseSync();
const targetId = project.getFirstTarget().uuid;
const references = project.pbxFileReferenceSection();

for (const filename of ["EpsonPrinterPlugin.swift", "ViewController.swift", "SceneDelegate.swift", "AppDelegate.swift"]) {
  const exists = Object.entries(references).some(
    ([key, value]) => !key.endsWith("_comment") && String(value?.path ?? "").replaceAll('"', "") === filename,
  );
  if (!exists) {
    project.addSourceFile(filename, { target: targetId }, "App");
    console.log(`added ${filename} to App > Compile Sources`);
  }
}

const storyboardPath = join(appDir, "Base.lproj", "Main.storyboard");
let storyboard = readFileSync(storyboardPath, "utf8");
storyboard = storyboard.replace(
  /customClass="(?:CAPBridgeViewController|AdsProBridgeViewController|ViewController)"(?: customModule="[^"]+")?(?: customModuleProvider="target")?/,
  'customClass="ViewController" customModule="App" customModuleProvider="target"',
);
if (!storyboard.includes('customClass="ViewController"')) {
  throw new Error("Main.storyboard does not instantiate ViewController");
}
writeFileSync(storyboardPath, storyboard);

writeFileSync(projectPath, project.writeSync());

const config = JSON.parse(readFileSync(configPath, "utf8"));
const classes = Array.isArray(config.packageClassList) ? config.packageClassList : [];
if (!classes.includes("EpsonPrinterPlugin")) classes.push("EpsonPrinterPlugin");
config.packageClassList = classes;
writeFileSync(configPath, `${JSON.stringify(config, null, "\t")}\n`);

const savedProject = readFileSync(projectPath, "utf8");
if (!savedProject.includes("EpsonPrinterPlugin.swift in Sources")) {
  throw new Error("EpsonPrinterPlugin.swift is not in App > Compile Sources");
}
if (!savedProject.includes("ViewController.swift in Sources")) {
  throw new Error("ViewController.swift is not in App > Compile Sources");
}
if (!savedProject.includes("SceneDelegate.swift in Sources")) {
  throw new Error("SceneDelegate.swift is not in App > Compile Sources");
}
if (!savedProject.includes("AppDelegate.swift in Sources")) {
  throw new Error("AppDelegate.swift is not in App > Compile Sources");
}
if (!config.packageClassList.includes("EpsonPrinterPlugin")) {
  throw new Error("EpsonPrinterPlugin is missing from capacitor.config.json");
}

const appDelegate = readFileSync(join(appDir, "AppDelegate.swift"), "utf8");
if (appDelegate.includes("capacitorDidBecomeActive") || appDelegate.includes("capacitorWillResignActive")) {
  throw new Error("AppDelegate.swift still contains obsolete Capacitor notification names");
}

console.log("verified EpsonPrinter is compiled and Main.storyboard loads ViewController");