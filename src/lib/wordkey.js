// A word is identified by reading and meaning: 干 gān and 干 gàn are different
// words, and one reading can carry more than one sense. Shared by the store and
// by the cloud mirror so both sides agree on what "the same word" means.
export function wordKey(entry) {
  return `${entry.w}\u0001${entry.py || ''}\u0001${entry.gloss || ''}`
}
