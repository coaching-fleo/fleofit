// Il «motore» delle statistiche d'uso: le opzioni di PostHog e la preparazione
// degli eventi. Si carica PIGRO, insieme a posthog-js, da `avvioStatistiche.js`:
// così né le opzioni né l'elenco degli eventi (statisticheUso.js) pesano su
// `index`, che ha un limite di 620 KB (CLAUDE.md §2).
// Spec: docs/superpowers/specs/2026-12-09-posthog-design.md (§5, §6).

import { evento, filtraInvio, modelloRotta } from './statisticheUso'

// 🔒 Anonimo per costruzione (nomi verificati su posthog-js 1.458.0):
// `persistence: 'memory'` = niente cookie né localStorage, un id nuovo a ogni
// apertura; mai identify/alias/group; ogni evento passa da `filtraInvio`.
export const OPZIONI = {
  api_host: 'https://eu.i.posthog.com',
  persistence: 'memory',
  person_profiles: 'identified_only', // senza identify() = nessun profilo persona
  autocapture: false,
  rageclick: false,
  capture_pageview: false,
  capture_pageleave: false,
  capture_dead_clicks: false,
  capture_exceptions: false,
  capture_performance: false,
  capture_heatmaps: false,
  disable_session_recording: true,
  disable_surveys: true,
  disable_product_tours: true,
  disable_conversations: true,
  disable_web_experiments: true,
  advanced_disable_flags: true,
  advanced_disable_feature_flags: true,
  disable_external_dependency_loading: true,
  save_referrer: false,
  save_campaign_params: false,
  disableDeviceModel: true,
  mask_personal_data_properties: true,
  before_send: filtraInvio,
}

// Il filtro, riesposto per il modo «a secco» di avvioStatistiche.js.
export { filtraInvio }

/** Inizializza il PostHog del modulo caricato. */
export function accendi(modulo, chiave) {
  const ph = modulo?.default ?? modulo?.posthog
  ph.init(chiave, OPZIONI)
  return ph
}

/**
 * Da una voce della coda all'evento da mandare: nome e proprietà passano
 * dall'elenco chiuso (`evento`), l'indirizzo diventa il modello della rotta.
 * Null = fuori elenco, non parte.
 */
export function prepara({ nome, proprieta, comuni, pathname }) {
  const ev = evento(nome, proprieta)
  if (!ev) return null
  return { nome: ev.nome, proprieta: { ...ev.proprieta, ...comuni, schermata: modelloRotta(pathname) } }
}
