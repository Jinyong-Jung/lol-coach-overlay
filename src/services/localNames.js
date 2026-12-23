/**
 * Official champion and item names in each coach language, from Riot's Data Dragon.
 *
 * The app thinks in English names (match history, Live Client data, prompts). When the coach speaks
 * another language, these maps turn an English name into the name that language's League client
 * shows (Yasuo -> 야스오, Zhonya's Hourglass -> 존야의 모래시계), for the AI's glossary and for
 * spoken lines.
 *
 * Pure logic only: main.js fetches the JSON files and passes them in.
 * UMD like uiLang: main.js uses require(), the champ-select renderer uses window.LocalNames.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.LocalNames = factory()
})(typeof self !== 'undefined' ? self : this, function () {
const DDRAGON_LOCALE = {
  ko: 'ko_KR', ja: 'ja_JP', zh: 'zh_CN', es: 'es_ES', pt: 'pt_BR', fr: 'fr_FR', de: 'de_DE',
  it: 'it_IT', pl: 'pl_PL', tr: 'tr_TR', ru: 'ru_RU', vi: 'vi_VN', th: 'th_TH',
}

// Pair entries by Data Dragon key (champion id string, item id) -> { EnglishName: LocalName }
function pairByKey(enData = {}, locData = {}, keep = () => true) {
  const out = {}
  for (const [key, en] of Object.entries(enData)) {
    const loc = locData[key]
    if (!en?.name || !loc?.name || !keep(en)) continue
    if (!(en.name in out)) out[en.name] = loc.name
  }
  return out
}

// champJson / itemJson / summonerJson are parsed Data Dragon files ({ data: {...} }).
// Summoner spells pair by Data Dragon key (e.g. SummonerFlash); duplicate English
// names (Flash, Flash_Jade, ...) share the same local name, so the first wins.
function buildNameMaps(enChampJson, locChampJson, enItemJson, locItemJson, enSummonerJson, locSummonerJson) {
  const champs = pairByKey(enChampJson?.data, locChampJson?.data)
  // Summoner's Rift items you can buy; skips removed/internal entries that share names
  const items = pairByKey(enItemJson?.data, locItemJson?.data, (it) => it.gold?.purchasable && it.maps?.['11'])
  const spells = (enSummonerJson?.data && locSummonerJson?.data) ? pairByKey(enSummonerJson.data, locSummonerJson.data) : {}
  return { champs, items, spells }
}

// Official Korean summoner-spell names (Data Dragon ko_KR, e.g. Ghost -> 유체화,
// Smite -> 강타). Fallback only: a fetched ko_KR summoner.json map wins over this.
const SPELL_NAMES_KO = {
  Cleanse: '정화', Exhaust: '탈진', Flash: '점멸', Ghost: '유체화', Heal: '회복',
  Smite: '강타', Teleport: '순간이동', Clarity: '총명', Ignite: '점화',
  Barrier: '방어막', Mark: '표식',
}

// Display name for an English champion name in the coach language; falls back to
// the English name, and leaves unresolved `#<id>` placeholders untouched.
function localName(map, name) {
  if (!name || typeof name !== 'string' || name.startsWith('#')) return name
  return map?.[name] || name
}

// Display name for an English summoner-spell name: Data Dragon map first, then
// the official Korean table when ko, else the English name.
function summonerSpellName(enName, spells, lang) {
  if (!enName) return enName
  if (spells?.[enName]) return spells[enName]
  if (lang === 'ko') return SPELL_NAMES_KO[enName] || enName
  return enName
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// "English = Local" pairs for every champion and item named in `text`, longest names first so
// "Zhonya's Hourglass" is matched before a shorter name inside it. Capped to keep prompts small.
function glossaryFor(text = '', maps = {}, max = 40) {
  if (!text) return []
  const pairs = []
  const seen = new Set()
  const all = [...Object.entries(maps.champs || {}), ...Object.entries(maps.items || {})]
    .sort((a, b) => b[0].length - a[0].length)
  for (const [en, loc] of all) {
    if (pairs.length >= max) break
    if (en === loc || seen.has(en)) continue
    if (new RegExp(`(^|[^A-Za-z])${escapeRe(en)}($|[^A-Za-z])`).test(text)) {
      seen.add(en)
      pairs.push(`${en} = ${loc}`)
    }
  }
  return pairs
}

return { DDRAGON_LOCALE, buildNameMaps, glossaryFor, SPELL_NAMES_KO, localName, summonerSpellName }
})
