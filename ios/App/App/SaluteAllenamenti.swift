import Foundation
import HealthKit
import CoreLocation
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
        CAPPluginMethod(name: "leggiCorsa", returnType: CAPPluginReturnPromise),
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

    // I tipi letti. iOS ripropone la schermata solo per i tipi nuovi: chi ha
    // collegato con la tappa 1 li vede al ricollegamento (consenso versione 2).
    // Tappa 2: percorso, passi, velocità di corsa.
    private var tipiLettura: Set<HKObjectType> {
        var tipi: Set<HKObjectType> = [HKObjectType.workoutType(), HKSeriesType.workoutRoute()]
        let quantita: [HKQuantityTypeIdentifier] = [
            .heartRate, .activeEnergyBurned,
            .distanceWalkingRunning, .distanceCycling, .distanceSwimming,
            .stepCount, .runningSpeed,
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
            "dislivello_m": valore((w.metadata?[HKMetadataKeyElevationAscended] as? HKQuantity)?.doubleValue(for: .meter())),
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

    // MARK: - Tappa 2: una corsa nel dettaglio

    /// Le serie grezze di UNA corsa registrata dal Watch, separate come Salute le
    /// tiene. L'unione in campioni la fa il server (`_shared/corsaApple.ts`), che
    /// NON salva coordinate: tiene solo la forma, senza i primi e gli ultimi 200 m.
    /// Ogni `t` è in secondi dall'inizio dell'allenamento.
    @objc func leggiCorsa(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable(),
              let testo = call.getString("uuid"), let id = UUID(uuidString: testo) else {
            call.resolve(["corsa": NSNull()])
            return
        }
        let query = HKSampleQuery(
            sampleType: HKObjectType.workoutType(), predicate: HKQuery.predicateForObject(with: id),
            limit: 1, sortDescriptors: nil
        ) { [weak self] _, campioni, _ in
            guard let self = self, let w = campioni?.first as? HKWorkout,
                  w.workoutActivityType == .running, Self.daWatch(w) else {
                call.resolve(["corsa": NSNull()])
                return
            }
            self.serieCorsa(w) { corsa in call.resolve(["corsa": corsa]) }
        }
        negozio.execute(query)
    }

    private static func arrotonda(_ x: Double, _ decimali: Double) -> Double {
        let f = pow(10, decimali)
        return (x * f).rounded() / f
    }

    private func serieCorsa(_ w: HKWorkout, fatto: @escaping (JSObject) -> Void) {
        let coda = DispatchQueue(label: "pushfit.salute.corsa")
        let gruppo = DispatchGroup()
        var percorso: [JSValue] = [], distanza: [JSValue] = [], fc: [JSValue] = [], passi: [JSValue] = []
        let rel = { (d: Date) -> Double in Self.arrotonda(d.timeIntervalSince(w.startDate), 1) }

        gruppo.enter()
        campioniQuantita(w, .distanceWalkingRunning) { righe in
            var somma = 0.0
            let fuori: [JSValue] = righe.sorted { $0.endDate < $1.endDate }.map { c in
                somma += c.quantity.doubleValue(for: .meter())
                return [rel(c.endDate), Self.arrotonda(somma, 1)] as [JSValue]
            }
            coda.async { distanza = fuori; gruppo.leave() }
        }
        gruppo.enter()
        campioniQuantita(w, .heartRate) { righe in
            let bpm = HKUnit.count().unitDivided(by: .minute())
            let fuori: [JSValue] = righe.map { [rel($0.startDate), $0.quantity.doubleValue(for: bpm).rounded()] as [JSValue] }
            coda.async { fc = fuori; gruppo.leave() }
        }
        gruppo.enter()
        campioniQuantita(w, .stepCount) { righe in
            let fuori: [JSValue] = righe.compactMap { c in
                let secondi = c.endDate.timeIntervalSince(c.startDate)
                guard secondi >= 1 else { return nil }
                let spm = c.quantity.doubleValue(for: .count()) / secondi * 60
                return [rel(c.endDate), spm.rounded()] as [JSValue]
            }
            coda.async { passi = fuori; gruppo.leave() }
        }
        gruppo.enter()
        puntiPercorso(w) { punti in
            var ultimo = -Double.infinity
            var fuori: [JSValue] = []
            for p in punti.sorted(by: { $0.timestamp < $1.timestamp }) {
                let t = rel(p.timestamp)
                guard t >= 0, t - ultimo >= 2 else { continue } // un punto ogni 2 s basta
                ultimo = t
                let alt: JSValue = p.verticalAccuracy >= 0 ? Self.arrotonda(p.altitude, 1) : NSNull()
                let v: JSValue = p.speed >= 0 ? Self.arrotonda(p.speed, 2) : NSNull()
                fuori.append([t, Self.arrotonda(p.coordinate.latitude, 6), Self.arrotonda(p.coordinate.longitude, 6), alt, v] as [JSValue])
            }
            coda.async { percorso = fuori; gruppo.leave() }
        }

        gruppo.notify(queue: coda) {
            fatto([
                "uuid": w.uuid.uuidString,
                "inizio": Self.formatoData.string(from: w.startDate),
                "percorso": percorso, "distanza": distanza, "fc": fc, "passi": passi,
                "pause": Self.pause(w, rel),
            ])
        }
    }

    /// I campioni di un tipo durante l'allenamento, dello stesso orologio che l'ha registrato.
    private func campioniQuantita(_ w: HKWorkout, _ id: HKQuantityTypeIdentifier,
                                  fatto: @escaping ([HKQuantitySample]) -> Void) {
        guard let tipo = HKObjectType.quantityType(forIdentifier: id) else { fatto([]); return }
        var parti = [HKQuery.predicateForSamples(withStart: w.startDate, end: w.endDate, options: [])]
        if let d = w.device {
            parti.append(HKQuery.predicateForObjects(from: [d]))
        } else {
            parti.append(HKQuery.predicateForObjects(from: w.sourceRevision.source))
        }
        let query = HKSampleQuery(
            sampleType: tipo, predicate: NSCompoundPredicate(andPredicateWithSubpredicates: parti),
            limit: HKObjectQueryNoLimit,
            sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
        ) { _, campioni, _ in
            fatto(campioni as? [HKQuantitySample] ?? [])
        }
        negozio.execute(query)
    }

    /// Tutti i punti GPS dell'allenamento (vuoto sul tapis roulant).
    private func puntiPercorso(_ w: HKWorkout, fatto: @escaping ([CLLocation]) -> Void) {
        let query = HKSampleQuery(
            sampleType: HKSeriesType.workoutRoute(), predicate: HKQuery.predicateForObjects(from: w),
            limit: HKObjectQueryNoLimit, sortDescriptors: nil
        ) { [weak self] _, campioni, _ in
            guard let self = self else { fatto([]); return }
            let percorsi = campioni as? [HKWorkoutRoute] ?? []
            if percorsi.isEmpty { fatto([]); return }
            let coda = DispatchQueue(label: "pushfit.salute.percorso")
            let gruppo = DispatchGroup()
            var punti: [CLLocation] = []
            for percorso in percorsi {
                gruppo.enter()
                var chiuso = false
                let q = HKWorkoutRouteQuery(route: percorso) { _, posizioni, finito, errore in
                    coda.async {
                        if chiuso { return }
                        punti.append(contentsOf: posizioni ?? [])
                        if finito || errore != nil { chiuso = true; gruppo.leave() }
                    }
                }
                self.negozio.execute(q)
            }
            gruppo.notify(queue: coda) { fatto(punti) }
        }
        negozio.execute(query)
    }

    /// Le pause dell'allenamento come coppie [da, a], in secondi dall'inizio.
    private static func pause(_ w: HKWorkout, _ rel: (Date) -> Double) -> [JSValue] {
        var fuori: [JSValue] = []
        var aperta: Date?
        let eventi = (w.workoutEvents ?? []).sorted { $0.dateInterval.start < $1.dateInterval.start }
        for e in eventi {
            switch e.type {
            case .pause, .motionPaused:
                if aperta == nil { aperta = e.dateInterval.start }
            case .resume, .motionResumed:
                if let da = aperta {
                    fuori.append([rel(da), rel(e.dateInterval.start)] as [JSValue])
                    aperta = nil
                }
            default: break
            }
        }
        if let da = aperta { fuori.append([rel(da), rel(w.endDate)] as [JSValue]) }
        return fuori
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
