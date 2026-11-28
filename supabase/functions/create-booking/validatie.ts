// Pure hulpfuncties voor create-booking — bewust zonder Deno-API's of classes,
// zodat dezelfde code ook in de Node-tests (tests/create-booking-validatie.test.mjs)
// draait. Achtergrond: 28/11/2026 kon een gast drie keer geen boeking versturen
// omdat de server zijn kentekenveld afkeurde ("1-ABC-123 en 2-DEF-456" of een
// vrije tekst), en het formulier hem enkel "er ging iets mis" toonde. Voor
// optionele velden geldt daarom: afkappen of in de notitie bewaren i.p.v. de
// hele aanvraag te weigeren. Enkel wat echt nodig is (naam, e-mail, data,
// aantallen) blijft verplicht en strikt.

export const MAX_PLAAT_LENGTE = 15
export const MAX_PLATEN = 20

/** Optionele vrije tekst: leeg → null, te lang → afgekapt (nooit weigeren). */
export function zacht(v: unknown, max: number): string | null {
  const s = v == null ? '' : String(v).trim()
  return s ? s.slice(0, max) : null
}

/** Strenger dan "bevat een @": er moet een punt na de @ staan, en geen komma/puntkomma/spatie. */
export function emailGeldig(s: string): boolean {
  return s.length <= 160 && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(s)
}

// Een kenteken bevat altijd minstens één cijfer én één letter, en is kort.
const lijktOpPlaat = (t: string): boolean =>
  t.length >= 3 && t.length <= MAX_PLAAT_LENGTE && /\d/.test(t) && /[a-z]/i.test(t) && (t.match(/\s/g) ?? []).length <= 2

/**
 * Haalt echte kentekens uit vrije tekst.
 *  - scheiding op komma, puntkomma, nieuwe regel, slash, plus, & en de losse woorden en/et/und/and
 *  - een stuk dat te lang is (bv. "1-ABC-123 2-DEF-456") wordt nog op spaties gesplitst
 *  - alles wat niet op een kenteken lijkt (bv. "weet ik nog niet") of boven het maximum valt,
 *    gaat NIET verloren: `rest` bevat dan de oorspronkelijke tekst voor de notitie.
 */
export function kentekensUit(vrij: unknown): { platen: string[]; rest: string | null } {
  const tekst = String(vrij ?? '').trim()
  if (!tekst) return { platen: [], rest: null }

  const stukken = tekst.split(/[,;\n\r\/+&]+|\s+(?:en|et|und|and)\s+/i).map(s => s.trim()).filter(Boolean)
  const platen: string[] = []
  let onopgelost = false
  const probeer = (t: string): boolean => {
    if (!lijktOpPlaat(t)) return false
    const p = t.toUpperCase()
    if (!platen.includes(p)) platen.push(p)
    return true
  }
  for (const stuk of stukken) {
    if (probeer(stuk)) continue
    if (stuk.length > MAX_PLAAT_LENGTE) {
      const delen = stuk.split(/\s+/).filter(Boolean)
      const gelukt = delen.filter(probeer).length
      if (gelukt === 0 || gelukt < delen.filter(d => /\d/.test(d)).length) onopgelost = true
      continue
    }
    onopgelost = true
  }
  const teVeel = platen.length > MAX_PLATEN
  return {
    platen: platen.slice(0, MAX_PLATEN),
    rest: onopgelost || teVeel ? tekst.slice(0, 500) : null,
  }
}

/** Notitie + (indien nodig) het kentekenrestant, samen maximaal `max` tekens. */
export function notaMetRest(nota: unknown, rest: string | null, max = 2000): string | null {
  const basis = zacht(nota, max)
  const extra = rest ? 'Kenteken(s) zoals ingevuld: ' + rest : null
  const samen = [basis, extra].filter(Boolean).join('\n\n')
  return samen ? samen.slice(0, max) : null
}
