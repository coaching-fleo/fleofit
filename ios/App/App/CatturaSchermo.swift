import Foundation
import UIKit
import Capacitor

// Lo screenshot che apre la storia (05/12/2026), come su Strava. iOS avvisa
// l'app con `userDidTakeScreenshotNotification` DOPO aver salvato lo
// screenshot (non si può né impedirlo né leggerlo, e non serve): qui lo si
// gira alla pagina come evento `screenshot`. Gemello di
// CatturaSchermoPlugin.java (Android 14+); il JS sta in src/lib/catturaSchermo.js.
//
// Nessun permesso, nessun metodo: solo l'evento. Lo ascolta chi monta il
// listener (oggi WorkoutDetail). Registrato da FleoBridgeViewController
// (in LettoreTesto.swift).

@objc(CatturaSchermoPlugin)
public class CatturaSchermoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CatturaSchermoPlugin"
    public let jsName = "CatturaSchermo"
    public let pluginMethods: [CAPPluginMethod] = []

    private var osservatore: NSObjectProtocol?

    override public func load() {
        osservatore = NotificationCenter.default.addObserver(
            forName: UIApplication.userDidTakeScreenshotNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.notifyListeners("screenshot", data: [:])
        }
    }

    deinit {
        if let osservatore { NotificationCenter.default.removeObserver(osservatore) }
    }
}
