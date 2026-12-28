// Local HSK dictionary: about 11k headwords, shipped as one static file so
// lookups never leave the device.

const HAN = /[\u4e00-\u9fff]/

let cache = null
let pending = null

export function getDict() {
  return cache
}

export function loadDict() {
  if (cache) return Promise.resolve(cache)
  if (pending) return pending
  pending = fetch('/dictionary/hsk.json')
    .then((r) => {
      if (!r.ok) throw new Error('dictionary fetch failed: ' + r.status)
      return r.json()
    })
    .then((data) => {
      const map = new Map()
      const all = []
      for (const [w, py, pos, gloss, lvl] of data.entries || []) {
        const entry = { w, py, pos, gloss, lvl }
        all.push(entry)
        const list = map.get(w)
        if (list) list.push(entry)
        else map.set(w, [entry])
      }
      cache = { map, all, byLevel: new Map(), maxLen: data.maxLen || 3, size: map.size }
      return cache
    })
    .catch(() => {
      // a missing dictionary must not break reading: text just stays plain
      cache = { map: new Map(), all: [], byLevel: new Map(), maxLen: 3, size: 0 }
      return cache
    })
  return pending
}

// forward maximum matching: the classic cheap way to cut Chinese text into
// words. Longest headword wins, unknown characters fall through one by one so
// single characters can still be looked up on their own.
export function segment(text, dict) {
  const { map, maxLen } = dict
  const out = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (!HAN.test(ch)) {
      let j = i
      while (j < text.length && !HAN.test(text[j])) j += 1
      out.push({ text: text.slice(i, j) })
      i = j
      continue
    }
    let take = 1
    const limit = Math.min(maxLen, text.length - i)
    for (let len = limit; len >= 2; len -= 1) {
      if (map.has(text.slice(i, i + len))) {
        take = len
        break
      }
    }
    const word = text.slice(i, i + take)
    const entries = map.get(word)
    out.push(entries ? { text: word, entries } : { text: word })
    i += take
  }
  return out
}

export function levelLabel(lvl) {
  if (!lvl) return ''
  return lvl >= 7 ? 'HSK 7–9' : `HSK ${lvl} 级`
}

// the same thing where there is no room for 级: a chip, a badge on a row
export function levelShort(lvl) {
  if (!lvl) return ''
  return lvl >= 7 ? 'HSK 7–9' : `HSK ${lvl}`
}

// Every word taught at one level, in the order the file already has, which is
// pinyin order: a set reads like a word list instead of a pile. One row per
// word — a headword with two readings belongs to one level, not two.
export function levelEntries(dict, lvl) {
  if (!dict || !dict.all || !lvl) return []
  const done = dict.byLevel.get(lvl)
  if (done) return done
  const seen = new Set()
  const out = []
  for (const e of dict.all) {
    if (e.lvl !== lvl || seen.has(e.w)) continue
    seen.add(e.w)
    out.push(e)
  }
  dict.byLevel.set(lvl, out)
  return out
}

// the source data uses terse part-of-speech tags; only the ones a learner would
// recognise are worth showing, the rest stay hidden rather than confusing
const POS = {
  n: '名词',
  v: '动词',
  a: '形容词',
  d: '副词',
  p: '介词',
  c: '连词',
  m: '数词',
  q: '量词',
  r: '代词',
  t: '时间词',
  f: '方位词',
  u: '助词',
  z: '状态词',
  i: '成语',
  vn: '动名词',
  nr: '人名',
  ns: '地名',
  nz: '专名',
}

export function posLabel(pos) {
  if (!pos) return ''
  return pos
    .split(',')
    .map((p) => POS[p.trim()])
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ')
}
