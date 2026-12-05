import Foundation
import HealthKit
import CoreLocation
import Capacitor

// Apple Watch, tappa 1 (03/12/2026): legge da Salute gli allenamenti
// registrati da un Apple Watch, per segnarli come fatti e mostrarli al coach.
// Il JS è src/lib/saluteAllenamenti.js; esiste solo su iPhone.
//
// 🔒 SOLO LETTURA: `toShare: nil` (NSHealthUpdateUsageDescription c'è solo perché Apple la pretende al caricamento, ITMS-90683), nessun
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
        CAPPluginMethod(name: "leggiGiornate", returnType: CAPPluginReturnPromise),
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
    // Tappa 2: percorso e passi (la velocità viene dal GPS o dalla distanza). Tappa 3: battito a riposo,
    // HRV, minuti di esercizio, sonno. Mai peso, composizione corporea o altro.
    private var tipiLettura: Set<HKObjectType> {
        var tipi: Set<HKObjectType> = [HKObjectType.workoutType(), HKSeriesType.workoutRoute()]
        if let sonno = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { tipi.insert(sonno) }
        let quantita: [HKQuantityTypeIdentifier] = [
            .heartRate, .activeEnergyBurned,
            .distanceWalkingRunning, .distanceCycling, .distanceSwimming,
            .stepCount,
            .restingHeartRate, .heartRateVariabilitySDNN, .appleExerciseTime,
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

    /// Un campione registrato da un Apple Watch (per il sonno).
    private static func daWatch(_ r: HKSourceRevision) -> Bool {
        r.productType?.hasPrefix("Watch") ?? false
    }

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
            let s = Self.sfoltisci
            fatto([
                "uuid": w.uuid.uuidString,
                "inizio": Self.formatoData.string(from: w.startDate),
                "percorso": s(percorso), "distanza": s(distanza), "fc": s(fc), "passi": s(passi),
                "pause": Self.pause(w, rel),
            ])
        }
    }

    /// Il server rifiuta una serie oltre 15000 punti (MASSIMO_PUNTI di corsaApple.ts), e una
    /// corsa rifiutata non avrebbe mai i suoi dettagli. Sopra i 7000 si tiene un punto ogni
    /// tanti, sempre il primo e l'ultimo: un ultramaratoneta perde risoluzione, non la corsa.
    static let PUNTI_MASSIMI = 7000
    private static func sfoltisci(_ a: [JSValue]) -> [JSValue] {
        guard a.count > PUNTI_MASSIMI else { return a }
        let passo = Int((Double(a.count) / Double(PUNTI_MASSIMI - 1)).rounded(.up))
        var fuori = stride(from: 0, to: a.count - 1, by: passo).map { a[$0] }
        fuori.append(a[a.count - 1])
        return fuori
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

    // MARK: - Tappa 3: le giornate (recupero)

    private static let formatoGiorno: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
    private static let giorniMassimi = 40

    /// Per ogni giorno da `da` a oggi (fuso del telefono): passi, calorie attive,
    /// minuti di esercizio, battito a riposo, le fasi del sonno della notte che
    /// FINISCE quel giorno (il giorno è quello del risveglio, come Garmin) e la
    /// media dell'HRV di quella notte. Il sonno conta solo se registrato da un
    /// Apple Watch. I nomi li legge `leggiGiornataApple` sul server.
    @objc func leggiGiornate(_ call: CAPPluginCall) {
        let cal = Calendar.current
        guard HKHealthStore.isHealthDataAvailable(),
              let testo = call.getString("da"), let inizio = Self.formatoGiorno.date(from: testo) else {
            call.resolve(["giornate": []])
            return
        }
        let oggi = cal.startOfDay(for: Date())
        var giorni: [Date] = []
        var g = cal.startOfDay(for: inizio)
        while g <= oggi && giorni.count < Self.giorniMassimi {
            giorni.append(g)
            guard let dopo = cal.date(byAdding: .day, value: 1, to: g) else { break }
            g = dopo
        }
        guard let primo = giorni.first, let fine = cal.date(byAdding: .day, value: 1, to: oggi) else {
            call.resolve(["giornate": []])
            return
        }

        let coda = DispatchQueue(label: "pushfit.salute.giornate")
        let gruppo = DispatchGroup()
        var passi: [Date: Double] = [:], calorie: [Date: Double] = [:], esercizio: [Date: Double] = [:], riposo: [Date: Double] = [:]
        var sonno: [HKCategorySample] = []
        var hrv: [HKQuantitySample] = []
        let bpm = HKUnit.count().unitDivided(by: .minute())

        let somme: [(HKQuantityTypeIdentifier, HKStatisticsOptions, HKUnit, (([Date: Double]) -> Void))] = [
            (.stepCount, .cumulativeSum, .count(), { v in passi = v }),
            (.activeEnergyBurned, .cumulativeSum, .kilocalorie(), { v in calorie = v }),
            (.appleExerciseTime, .cumulativeSum, .minute(), { v in esercizio = v }),
            (.restingHeartRate, .discreteAverage, bpm, { v in riposo = v }),
        ]
        for (id, opzioni, unita, salva) in somme {
            gruppo.enter()
            perGiorno(id, opzioni, unita, da: primo, a: fine) { v in coda.async { salva(v); gruppo.leave() } }
        }

        // Sonno e HRV: dalla sera prima del primo giorno.
        let daSera = cal.date(byAdding: .hour, value: -6, to: primo) ?? primo
        if let tipo = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
            gruppo.enter()
            campioni(tipo, da: daSera, a: fine) { r in coda.async { sonno = (r as? [HKCategorySample] ?? []).filter { Self.daWatch($0.sourceRevision) }; gruppo.leave() } }
        }
        if let tipo = HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN) {
            gruppo.enter()
            // Solo l'HRV misurata dal Watch: un'altra app in Salute ne scrive con un metodo diverso.
            campioni(tipo, da: daSera, a: fine) { r in coda.async { hrv = (r as? [HKQuantitySample] ?? []).filter { Self.daWatch($0.sourceRevision) }; gruppo.leave() } }
        }

        gruppo.notify(queue: coda) {
            let righe: [JSValue] = giorni.map { giorno in
                var riga: JSObject = ["giorno": Self.formatoGiorno.string(from: giorno)]
                if let v = passi[giorno] { riga["passi"] = v.rounded() }
                if let v = calorie[giorno] { riga["calorie"] = v.rounded() }
                if let v = esercizio[giorno] { riga["minuti_esercizio"] = v.rounded() }
                if let v = riposo[giorno] { riga["fc_riposo"] = v.rounded() }

                // La notte che finisce questo giorno: risvegli fra le 18 di ieri e le 18 di oggi.
                let apre = cal.date(byAdding: .hour, value: -6, to: giorno) ?? giorno
                let chiude = cal.date(byAdding: .hour, value: 18, to: giorno) ?? giorno
                let notte = sonno.filter { $0.endDate > apre && $0.endDate <= chiude }
                var minuti: [Int: Double] = [:]
                for c in notte { minuti[c.value, default: 0] += c.endDate.timeIntervalSince(c.startDate) / 60 }
                // Valori di HKCategoryValueSleepAnalysis: 0 a letto (ignorato), 1 dorme
                // senza fase, 2 sveglio, 3 core, 4 profondo, 5 REM (le fasi da iOS 16).
                if !notte.isEmpty {
                    riga["sonno"] = [
                        "nonspecificato_min": (minuti[1] ?? 0).rounded(),
                        "sveglio_min": (minuti[2] ?? 0).rounded(),
                        "core_min": (minuti[3] ?? 0).rounded(),
                        "profondo_min": (minuti[4] ?? 0).rounded(),
                        "rem_min": (minuti[5] ?? 0).rounded(),
                    ] as JSObject
                }

                // HRV: dentro la finestra del sonno di quella notte; senza sonno, 0–8 del giorno.
                let dormito = notte.filter { $0.value != 0 && $0.value != 2 }
                let finestraDa = dormito.map(\.startDate).min() ?? giorno
                let finestraA = dormito.map(\.endDate).max() ?? (cal.date(byAdding: .hour, value: 8, to: giorno) ?? giorno)
                let ms = HKUnit.secondUnit(with: .milli)
                let valori = hrv.filter { $0.startDate >= finestraDa && $0.startDate <= finestraA }
                    .map { $0.quantity.doubleValue(for: ms) }
                if !valori.isEmpty { riga["hrv_media"] = Self.arrotonda(valori.reduce(0, +) / Double(valori.count), 1) }
                return riga
            }
            call.resolve(["giornate": righe])
        }
    }

    /// Un valore per giorno (somma o media), con le statistiche di Salute che
    /// tolgono già i doppioni fra iPhone e Watch.
    private func perGiorno(_ id: HKQuantityTypeIdentifier, _ opzioni: HKStatisticsOptions, _ unita: HKUnit,
                           da: Date, a: Date, fatto: @escaping ([Date: Double]) -> Void) {
        guard let tipo = HKObjectType.quantityType(forIdentifier: id) else { fatto([:]); return }
        let query = HKStatisticsCollectionQuery(
            quantityType: tipo,
            quantitySamplePredicate: HKQuery.predicateForSamples(withStart: da, end: a, options: []),
            options: opzioni, anchorDate: da, intervalComponents: DateComponents(day: 1)
        )
        query.initialResultsHandler = { _, risultati, _ in
            var fuori: [Date: Double] = [:]
            risultati?.enumerateStatistics(from: da, to: a) { s, _ in
                let q = opzioni == .cumulativeSum ? s.sumQuantity() : s.averageQuantity()
                if let q = q { fuori[Calendar.current.startOfDay(for: s.startDate)] = q.doubleValue(for: unita) }
            }
            fatto(fuori)
        }
        negozio.execute(query)
    }

    private func campioni(_ tipo: HKSampleType, da: Date, a: Date, fatto: @escaping ([HKSample]) -> Void) {
        let query = HKSampleQuery(
            sampleType: tipo, predicate: HKQuery.predicateForSamples(withStart: da, end: a, options: []),
            limit: HKObjectQueryNoLimit, sortDescriptors: nil
        ) { _, r, _ in fatto(r ?? []) }
        negozio.execute(query)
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
