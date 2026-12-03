import Foundation
import HealthKit
import Capacitor

// Apple Watch, tappa 1 (03/12/2026): legge da Salute gli allenamenti
// registrati da un Apple Watch, per segnarli come fatti e mostrarli al coach.
// Il JS è src/lib/saluteAllenamenti.js; esiste solo su iPhone.
//
// 🔒 SOLO LETTURA: `toShare: nil`, mai NSHealthUpdateUsageDescription, nessun
// pacchetto npm di Salute (il rifiuto del 20/09/2026, app-store.md
// §9-quatertricies). È un plugin DELL'APP, come LettoreQR: lo registra
// FleoBridgeViewController (in LettoreTesto.swift).
//
// L'ancora (HKQueryAnchor) dice a Salute da dove ripartire. `leggiNuovi` la
// restituisce in base64 SENZA salvarla: la salva `confermaAncora`, chiamata
// dal JS solo dopo che il server ha ricevuto gli allenamenti. Così un invio
// fallito li rilegge la volta dopo.

@objc(SaluteAllenamentiPlugin)
public class SaluteAllenamentiPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SaluteAllenamentiPlugin"
    public let jsName = "SaluteAllenamenti"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "disponibile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "richiediPermesso", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "leggiNuovi", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "confermaAncora", returnType: CAPPluginReturnPromise),
    ]

    private let negozio = HKHealthStore()
    private static let chiaveAncora = "pushfit_salute_ancora"
    /// L'ancora è PER UTENTE: due account sullo stesso iPhone non devono dividerla,
    /// o gli allenamenti del secondo non arriverebbero mai. Resta anche dopo «Scollega».
    private static func chiave(_ uid: String) -> String { "\(chiaveAncora)_\(uid)" }
    private static func utente(_ call: CAPPluginCall) -> String? {
        guard let uid = call.getString("uid")?.trimmingCharacters(in: .whitespaces), !uid.isEmpty else { return nil }
        return uid
    }
    private static let giorniSenzaAncora: Double = 7

    // I tipi letti nella tappa 1. Le tappe 2 e 3 aggiungeranno i loro:
    // iOS ripropone la schermata solo per i tipi nuovi.
    private var tipiLettura: Set<HKObjectType> {
        var tipi: Set<HKObjectType> = [HKObjectType.workoutType()]
        let quantita: [HKQuantityTypeIdentifier] = [
            .heartRate, .activeEnergyBurned,
            .distanceWalkingRunning, .distanceCycling, .distanceSwimming,
        ]
        for id in quantita {
            if let t = HKObjectType.quantityType(forIdentifier: id) { tipi.insert(t) }
        }
        return tipi
    }

    // MARK: - Metodi per il JS

    @objc func disponibile(_ call: CAPPluginCall) {
        call.resolve(["disponibile": HKHealthStore.isHealthDataAvailable()])
    }

    @objc func richiediPermesso(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["mostrato": false])
            return
        }
        // `success` dice che la richiesta è andata a buon fine, non che la
        // lettura è concessa: iOS non lo dice mai.
        negozio.requestAuthorization(toShare: nil, read: tipiLettura) { esito, _ in
            call.resolve(["mostrato": esito])
        }
    }

    @objc func confermaAncora(_ call: CAPPluginCall) {
        guard let uid = Self.utente(call) else {
            call.reject("utente_mancante")
            return
        }
        guard let ancora = call.getString("ancora"), !ancora.isEmpty,
              Data(base64Encoded: ancora) != nil else {
            call.reject("ancora_non_valida")
            return
        }
        UserDefaults.standard.set(ancora, forKey: Self.chiave(uid))
        call.resolve()
    }

    @objc func leggiNuovi(_ call: CAPPluginCall) {
        guard let uid = Self.utente(call) else {
            call.reject("utente_mancante")
            return
        }
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["allenamenti": [], "ancora": NSNull()])
            return
        }
        let ancora = Self.ancoraSalvata(uid)
        // Senza ancora (prima volta, o ancora illeggibile): solo l'ultima settimana.
        let predicato: NSPredicate? = ancora == nil
            ? HKQuery.predicateForSamples(
                withStart: Date().addingTimeInterval(-Self.giorniSenzaAncora * 86_400),
                end: nil, options: .strictStartDate)
            : nil

        let query = HKAnchoredObjectQuery(
            type: HKObjectType.workoutType(), predicate: predicato,
            anchor: ancora, limit: HKObjectQueryNoLimit
        ) { [weak self] _, campioni, _, nuovaAncora, errore in
            guard let self = self else { return }
            if errore != nil {
                call.reject("lettura_fallita")
                return
            }
            let allenamenti = (campioni as? [HKWorkout] ?? []).filter(Self.daWatch)
            let ancoraTesto: Any = Self.codifica(nuovaAncora) ?? NSNull()
            self.riepiloghi(allenamenti) { righe in
                call.resolve(["allenamenti": righe, "ancora": ancoraTesto])
            }
        }
        negozio.execute(query)
    }

    // MARK: - Riepilogo di un allenamento

    /// Solo gli allenamenti registrati da un Apple Watch.
    private static func daWatch(_ w: HKWorkout) -> Bool {
        if let prodotto = w.sourceRevision.productType, prodotto.hasPrefix("Watch") { return true }
        return w.device?.model == "Watch"
    }

    /// Costruisce i riepiloghi nell'ordine ricevuto; la frequenza cardiaca
    /// chiede una query per allenamento, tutte in parallelo.
    private func riepiloghi(_ allenamenti: [HKWorkout], fatto: @escaping ([JSObject]) -> Void) {
        var righe = [JSObject?](repeating: nil, count: allenamenti.count)
        let gruppo = DispatchGroup()
        let coda = DispatchQueue(label: "pushfit.salute.riepiloghi")
        for (i, w) in allenamenti.enumerated() {
            gruppo.enter()
            frequenza(w) { media, massima in
                let riga = Self.riepilogo(w, fcMedia: media, fcMax: massima)
                coda.async {
                    righe[i] = riga
                    gruppo.leave()
                }
            }
        }
        gruppo.notify(queue: coda) {
            fatto(righe.compactMap { $0 })
        }
    }

    /// Frequenza cardiaca media e massima fra inizio e fine, in bpm.
    private func frequenza(_ w: HKWorkout, fatto: @escaping (Double?, Double?) -> Void) {
        guard let tipo = HKObjectType.quantityType(forIdentifier: .heartRate) else {
            fatto(nil, nil)
            return
        }
        let predicato = HKQuery.predicateForSamples(withStart: w.startDate, end: w.endDate, options: [])
        let query = HKStatisticsQuery(
            quantityType: tipo, quantitySamplePredicate: predicato,
            options: [.discreteAverage, .discreteMax]
        ) { _, statistiche, _ in
            let bpm = HKUnit.count().unitDivided(by: .minute())
            fatto(statistiche?.averageQuantity()?.doubleValue(for: bpm),
                  statistiche?.maximumQuantity()?.doubleValue(for: bpm))
        }
        negozio.execute(query)
    }

    private static let formatoData: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime] // UTC con la Z
        f.timeZone = TimeZone(identifier: "UTC")
        return f
    }()

    private static func riepilogo(_ w: HKWorkout, fcMedia: Double?, fcMax: Double?) -> JSObject {
        // I campi li legge `leggiRiepilogoApple` sul server: nomi esatti.
        return [
            "uuid": w.uuid.uuidString,
            "inizio": formatoData.string(from: w.startDate),
            "fine": formatoData.string(from: w.endDate),
            "durata_s": w.duration,
            "tipoApple": tipoApple(w.workoutActivityType),
            "indoor": indoor(w),
            "distanza_m": valore(distanza(w)),
            "calorie": valore(calorie(w)),
            "fc_media": valore(fcMedia),
            "fc_max": valore(fcMax),
            "app": w.sourceRevision.source.name,
            "dispositivo": valore(w.device?.name),
            "daWatch": true,
        ]
    }

    /// `nil` diventa `null` per il JS.
    private static func valore(_ v: Double?) -> JSValue { v.map { $0 as JSValue } ?? NSNull() }
    private static func valore(_ v: String?) -> JSValue { v.map { $0 as JSValue } ?? NSNull() }

    private static func indoor(_ w: HKWorkout) -> Bool {
        if w.workoutActivityType == .swimming,
           let luogo = w.metadata?[HKMetadataKeySwimmingLocationType] as? NSNumber {
            return luogo.intValue == HKWorkoutSwimmingLocationType.pool.rawValue
        }
        return (w.metadata?[HKMetadataKeyIndoorWorkout] as? NSNumber)?.boolValue ?? false
    }

    private static func distanza(_ w: HKWorkout) -> Double? {
        if #available(iOS 16.0, *) {
            let tipi: [HKQuantityTypeIdentifier] = [.distanceWalkingRunning, .distanceCycling, .distanceSwimming]
            for id in tipi {
                if let t = HKQuantityType.quantityType(forIdentifier: id),
                   let somma = w.statistics(for: t)?.sumQuantity() {
                    return somma.doubleValue(for: .meter())
                }
            }
        }
        return w.totalDistance?.doubleValue(for: .meter())
    }

    private static func calorie(_ w: HKWorkout) -> Double? {
        if #available(iOS 16.0, *) {
            if let t = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned),
               let somma = w.statistics(for: t)?.sumQuantity() {
                return somma.doubleValue(for: .kilocalorie())
            }
        }
        return w.totalEnergyBurned?.doubleValue(for: .kilocalorie())
    }

    /// Il nome del caso di `HKWorkoutActivityType`; gli altri `altro_<rawValue>`.
    private static func tipoApple(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .running: return "running"
        case .walking: return "walking"
        case .hiking: return "hiking"
        case .cycling: return "cycling"
        case .swimming: return "swimming"
        case .rowing: return "rowing"
        case .elliptical: return "elliptical"
        case .stairClimbing: return "stairClimbing"
        case .yoga: return "yoga"
        case .traditionalStrengthTraining: return "traditionalStrengthTraining"
        case .functionalStrengthTraining: return "functionalStrengthTraining"
        case .coreTraining: return "coreTraining"
        case .highIntensityIntervalTraining: return "highIntensityIntervalTraining"
        case .crossTraining: return "crossTraining"
        case .mixedCardio: return "mixedCardio"
        case .other: return "other"
        default: return "altro_\(t.rawValue)"
        }
    }

    // MARK: - Ancora

    private static func ancoraSalvata(_ uid: String) -> HKQueryAnchor? {
        guard let testo = UserDefaults.standard.string(forKey: chiave(uid)),
              let dati = Data(base64Encoded: testo) else { return nil }
        return try? NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: dati)
    }

    private static func codifica(_ ancora: HKQueryAnchor?) -> String? {
        guard let ancora = ancora,
              let dati = try? NSKeyedArchiver.archivedData(withRootObject: ancora, requiringSecureCoding: true)
        else { return nil }
        return dati.base64EncodedString()
    }
}
