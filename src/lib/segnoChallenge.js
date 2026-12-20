// Se un workout è quello della PUSHFIT CHALLENGE. In un file suo perché lo usa la
// Home, che sta nell'avvio: importarlo da challenge.js portava all'avvio tutta la
// challenge (20/12/2026). challenge.js lo riesporta.
export const eChallenge = (workout) => !!workout?.sections?.challenge
