//
//  EpsonPrinterPlugin.swift
//  T.C Services — native Epson printing bridge
//
//  Copy this file into ios/App/App/ after running `npx cap add ios`, and add
//  Epson's ePOS2 SDK framework to the target.
//  See NATIVE_APP.md for the full build walkthrough.
//
//  Exposes to the web app (src/lib/native-printer.ts):
//    discover({ timeoutMs, iface })  -> { devices: [{ target, name, ip, mac, iface }] }
//    print({ target, dataBase64, copies, timeoutMs }) -> { ok }
//    status({ target }) -> { online, coverOpen, paperEmpty, paperNearEnd, raw }
//
import Foundation
import Capacitor

@objc(EpsonPrinterPlugin)
public class EpsonPrinterPlugin: CAPPlugin, CAPBridgedPlugin, Epos2DiscoveryDelegate, Epos2PtrReceiveDelegate {

    // Capacitor 6+ requires plugins to advertise their JS name and methods here,
    // otherwise every call fails with "plugin is not implemented on ios".
    public let identifier = "EpsonPrinterPlugin"
    public let jsName = "EpsonPrinter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "discover", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "print", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
    ]

    private var found: [[String: Any]] = []
    private var discoverCall: CAPPluginCall?
    private var printCall: CAPPluginCall?
    private var printer: Epos2Printer?

    // MARK: - Discovery

    @objc func discover(_ call: CAPPluginCall) {
        let timeoutMs = call.getInt("timeoutMs") ?? 8000
        let iface = call.getString("iface") ?? "all"

        found = []
        discoverCall = call

        let filter = Epos2FilterOption()
        filter.deviceType = EPOS2_TYPE_PRINTER.rawValue
        switch iface {
        case "bluetooth": filter.portType = EPOS2_PORTTYPE_BLUETOOTH.rawValue
        case "lan":       filter.portType = EPOS2_PORTTYPE_TCP.rawValue
        case "usb":       filter.portType = EPOS2_PORTTYPE_USB.rawValue
        default:          filter.portType = EPOS2_PORTTYPE_ALL.rawValue
        }

        Epos2Discovery.stop()
        let result = Epos2Discovery.start(filter, delegate: self)
        if result != EPOS2_SUCCESS.rawValue {
            discoverCall = nil
            call.reject("DISCOVERY_FAILED", "Epos2Discovery.start = \(result)")
            return
        }

        // Discovery is push-based; return whatever answered within the timeout.
        DispatchQueue.main.asyncAfter(deadline: .now() + Double(timeoutMs) / 1000.0) { [weak self] in
            guard let self = self else { return }
            Epos2Discovery.stop()
            self.discoverCall?.resolve(["devices": self.found])
            self.discoverCall = nil
        }
    }

    public func onDiscovery(_ deviceInfo: Epos2DeviceInfo!) {
        guard let info = deviceInfo else { return }
        let target = info.target ?? ""
        let iface: String
        if target.hasPrefix("BT:") { iface = "bluetooth" }
        else if target.hasPrefix("USB:") { iface = "usb" }
        else { iface = "lan" }

        let displayName = info.deviceName?.isEmpty == false
            ? (info.deviceName ?? "Epson printer")
            : (info.target ?? "Epson printer")
        found.append([
            "target": target,
            "name": displayName,
            "ip": info.ipAddress ?? "",
            "mac": info.macAddress ?? "",
            "iface": iface,
        ])
    }

    // MARK: - Printing

    @objc func print(_ call: CAPPluginCall) {
        guard let target = call.getString("target"), !target.isEmpty else {
            call.reject("NATIVE_NO_TARGET"); return
        }
        guard let b64 = call.getString("dataBase64"), let data = Data(base64Encoded: b64) else {
            call.reject("BAD_PAYLOAD"); return
        }
        let copies = max(1, min(3, call.getInt("copies") ?? 1))
        let timeoutMs = call.getInt("timeoutMs") ?? 10000

        // TM-m30III / TM-m30II / TM-T88 all accept the ANK m30 series profile.
        let p = Epos2Printer(printerSeries: EPOS2_TM_M30.rawValue, lang: EPOS2_MODEL_ANK.rawValue)
        guard let prn = p else { call.reject("PRINTER_INIT_FAILED"); return }
        prn.setReceiveEventDelegate(self)
        printer = prn
        printCall = call

        var rc = prn.connect(target, timeout: Int(timeoutMs))
        if rc != EPOS2_SUCCESS.rawValue {
            cleanup()
            call.reject("CONNECT_FAILED", "connect = \(rc)")
            return
        }

        prn.clearCommandBuffer()
        for _ in 0..<copies {
            // Raw ESC/POS built by the web app is passed straight through.
            rc = prn.addCommand(data)
            if rc != EPOS2_SUCCESS.rawValue { break }
        }
        if rc != EPOS2_SUCCESS.rawValue {
            prn.disconnect(); cleanup()
            call.reject("BUILD_FAILED", "addCommand = \(rc)")
            return
        }

        rc = prn.sendData(Int(EPOS2_PARAM_DEFAULT))
        if rc != EPOS2_SUCCESS.rawValue {
            prn.disconnect(); cleanup()
            call.reject("NATIVE_PRINT_FAILED", "sendData = \(rc)")
            return
        }
        // Resolution happens in onPtrReceive once the printer confirms.
    }

    public func onPtrReceive(_ printerObj: Epos2Printer!, code: Int32, status: Epos2PrinterStatusInfo!, printJobId: String!) {
        let call = printCall
        DispatchQueue.main.async { [weak self] in
            printerObj?.disconnect()
            self?.cleanup()
            if code == EPOS2_CODE_SUCCESS.rawValue {
                call?.resolve(["ok": true])
            } else {
                call?.reject("NATIVE_PRINT_FAILED", "code = \(code) / \(Self.describe(status))")
            }
        }
    }

    // MARK: - Status

    @objc func status(_ call: CAPPluginCall) {
        guard let target = call.getString("target"), !target.isEmpty else {
            call.reject("NATIVE_NO_TARGET"); return
        }
        guard let prn = Epos2Printer(printerSeries: EPOS2_TM_M30.rawValue, lang: EPOS2_MODEL_ANK.rawValue) else {
            call.reject("PRINTER_INIT_FAILED"); return
        }
        let rc = prn.connect(target, timeout: 5000)
        if rc != EPOS2_SUCCESS.rawValue { call.reject("CONNECT_FAILED", "connect = \(rc)"); return }
        let st = prn.getStatus()
        prn.disconnect()
        call.resolve([
            "online": st?.online == EPOS2_TRUE,
            "coverOpen": st?.coverOpen == EPOS2_TRUE,
            "paperEmpty": st?.paper == EPOS2_PAPER_EMPTY.rawValue,
            "paperNearEnd": st?.paper == EPOS2_PAPER_NEAR_END.rawValue,
            "raw": Self.describe(st),
        ])
    }

    // MARK: - Helpers

    private func cleanup() {
        printer?.clearCommandBuffer()
        printer?.setReceiveEventDelegate(nil)
        printer = nil
        printCall = nil
    }

    private static func describe(_ st: Epos2PrinterStatusInfo?) -> String {
        guard let st = st else { return "no status" }
        var parts: [String] = []
        if st.online != EPOS2_TRUE { parts.append("offline") }
        if st.coverOpen == EPOS2_TRUE { parts.append("cover open") }
        if st.paper == EPOS2_PAPER_EMPTY.rawValue { parts.append("paper empty") }
        if st.paper == EPOS2_PAPER_NEAR_END.rawValue { parts.append("paper near end") }
        if st.autoRecoverError != EPOS2_NO_ERR.rawValue { parts.append("auto-recover error \(st.autoRecoverError)") }
        if st.errorStatus != EPOS2_NO_ERR.rawValue { parts.append("error \(st.errorStatus)") }
        return parts.isEmpty ? "ready" : parts.joined(separator: ", ")
    }
}
