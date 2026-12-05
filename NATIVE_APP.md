# T.C Services — native iPad app (Epson Bluetooth / Ethernet printing)

This turns T.C Services into a real iPad app that talks to the **Epson TM-m30III-SL**
through Epson's official **ePOS2 iOS SDK** — the same SDK the Epson TM Utility
app uses. Bluetooth, Ethernet/Wi-Fi and USB all work, because native apps are
allowed to use them (iPad browsers are not).

The app shell loads the live published website, so **normal T.C Services updates need
no rebuild**. You only rebuild in Xcode when the native printing code changes.

## What is already in this repo

| File | Purpose |
| --- | --- |
| `capacitor.config.ts` | App id (`be.tcservices.portal`), name, and the live URL the app loads |
| `src/lib/native-printer.ts` | Web-side bridge (`discover` / `print` / `status`), no-op on the plain website |
| `src/lib/printer.ts` | New printer mode `native`, routed to the plugin |
| `src/components/printer-settings-dialog.tsx` | "Native app (Epson SDK)" mode with printer scan + selection |
| `native/ios/EpsonPrinterPlugin.swift` | Native plugin using the ePOS2 SDK |
| `native/ios/ViewController.swift` | Registers the local plugin in Capacitor's existing controller |

## What you need (one-time)

- A **Mac** with **Xcode 15+** and CocoaPods (`sudo gem install cocoapods`)
- An **Apple Developer account** (€99/year) to install on your own iPads
- Epson's **ePOS2 SDK for iOS**, free from Epson's developer download page
  (search "ePOS SDK for iOS" — you get `ePOS2.framework` / `ePOS2.xcframework`)

## Build steps

```bash
git clone <this repo>
cd <repo>
npm install
npm run ios:add          # build + create ios/ + copy the Epson plugin + sync
npm run ios:open         # opens ios/App/App.xcworkspace in Xcode
```

Later, after any website or plugin change: `npm run ios:sync`.

Then:

1. In Xcode, make sure `EpsonPrinterPlugin.swift` (already copied into
   `ios/App/App/`) is a member of the **App** target. `ViewController.swift`
   replaces Capacitor's generated file and is already part of that target.
   Remove `AdsProBridgeViewController.swift` and all old duplicates such as
   files ending in ` 2.swift` or ` 2.m` from the target.
2. Open `Main.storyboard`, select the initial **Bridge View Controller**, then
   confirm **Identity Inspector → Custom Class** is `ViewController` and
   **Module** is the App target. Do not use `AdsProBridgeViewController`.
3. Create `App-Bridging-Header.h` if it does not already exist.

4. Drag `ePOS2.xcframework` into the **App** target → *Frameworks, Libraries &
   Embedded Content* → set to **Embed & Sign**.
5. In the bridging header (`App-Bridging-Header.h`) add:
   ```objc
   #import <ePOS2/ePOS2.h>
   ```
6. In **Signing & Capabilities**, pick your Apple Developer team.
7. In `Info.plist` add the permission strings iOS requires:
   - `NSBluetoothAlwaysUsageDescription` — "Used to print tickets on the receipt printer."
   - `NSLocalNetworkUsageDescription` — "Used to reach the receipt printer on the shop network."
   - `NSCameraUsageDescription` — "Used to scan the QR code on a ticket." (needed for the
     "Scan ticket" button; without it the camera stays black in the app)
   - `NSBonjourServices` — array with `_printer._tcp` and `_pdl-datastream._tcp`
   - For Bluetooth accessories: `UISupportedExternalAccessoryProtocols` with
     `com.epson.escpos` (required by Epson's SDK for MFi Bluetooth printers)
8. Select your iPad, press **Run**. Trust the developer profile on the iPad the
   first time (Settings → General → VPN & Device Management).

## Using it in the shop

1. Pair the printer once in **iOS Settings → Bluetooth** (Bluetooth path), or
   plug it into the router (Ethernet path).
2. In T.C Services open **Printer settings** → choose **Native app (Epson SDK)**.
3. Tap **Search for printers** — the printer appears with its interface
   (Bluetooth / Ethernet / USB). Tap it to select it.
4. Tap **Print a test ticket**.

If the printer rejects a ticket, the exact SDK reason (offline, cover open,
paper empty, connect failed …) is shown in the diagnostics panel.

## Notes

- Web/Safari behaviour is unchanged: the native mode is hidden unless the app
  is running inside the native shell.
- `server.url` in `capacitor.config.ts` is the published address of the portal.
  If that address changes, update it and re-run `npm run ios:sync`.
- Distributing to more iPads without cables: use **Apple Business Manager /
  Ad Hoc / TestFlight** — TestFlight is the simplest for a handful of devices.
