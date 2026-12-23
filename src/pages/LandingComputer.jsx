import logo from '../assets/marchio/pushfit-logo.webp'
import home from '../assets/landing/pc-home.webp'
import calendario from '../assets/landing/pc-calendario.webp'
import atleta from '../assets/landing/pc-atleta.webp'
import report from '../assets/landing/pc-report.webp'
import builder from '../assets/landing/pc-builder.webp'

/* Il portatile della landing: coperchio incernierato sulla base (--apri, gradi), in 3D come
   il telefono. Sullo schermo ci sono catture vere dell'app dal computer, dall'ambiente di prova. */
const SCHERMI = {
  home: [home, 'La Home da computer: chi si allena oggi e i prossimi quattordici giorni di ogni atleta'],
  calendario: [calendario, 'Il calendario da computer: una riga per atleta, un giorno per colonna, e la libreria di workout a destra'],
  atleta: [atleta, 'La scheda di un atleta da computer, con la sua settimana'],
  report: [report, 'Il report della settimana da computer: aderenza, carico, sforzo e commenti degli atleti'],
  builder: [builder, 'Il builder da computer: dati, durata e carico a sinistra, i blocchi della seduta a destra'],
}

// `pronti`: gli schermi da caricare (quello attivo e il prossimo), gli altri aspettano.
export default function Computer({ oggetto, schermo, pronti = [schermo] }) {
  return (
    <div className="lp-pc" ref={oggetto}>
      <div className="lp-pc-base" aria-hidden="true">
        <div className="lp-pc-piano"><i className="lp-pc-tasti" /><i className="lp-pc-pad" /></div>
        <i className="lp-pc-davanti" /><i className="lp-pc-lato sx" /><i className="lp-pc-lato dx" />
      </div>
      <div className="lp-pc-coperchio">
        <div className="lp-pc-dorso" aria-hidden="true"><img src={logo} alt="" /></div>
        <div className="lp-pc-vetro">
          <div className="lp-pc-schermo">
            {Object.entries(SCHERMI).filter(([k]) => k === schermo || pronti.includes(k)).map(([k, [src, alt]]) => (
              <img key={k} src={src} alt={k === schermo ? alt : ''} aria-hidden={k !== schermo} className={k === schermo ? 'ora' : ''} decoding="async" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
