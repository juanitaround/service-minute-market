//
//  ViewController.swift
//  T.C Services — Capacitor bridge with the local Epson plugin.
//
//  Main.storyboard is configured by scripts/configure-native-ios.mjs to create
//  this class, which guarantees the plugin is registered before web code runs.
//
import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(EpsonPrinterPlugin())
    }
}
