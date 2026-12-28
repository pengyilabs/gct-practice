const COVERS = {
  GCT: { a: '#1b2a3a', c: '#101a26', b: '#080c11', ink: '#9dc0e0', glyph: '听' },
  HSK1: { a: '#3a3016', c: '#241d0e', b: '#110e07', ink: '#d9c07a', glyph: '学' },
  HSK3: { a: '#22283a', c: '#151a26', b: '#0a0c11', ink: '#a8bce0', glyph: '练' },
  HSK5: { a: '#3a2118', c: '#26150f', b: '#140c08', ink: '#e0a07d', glyph: '读' },
  HSKK5: { a: '#2b2b30', c: '#1a1a1e', b: '#0b0b0d', ink: '#d8d8dc', glyph: '说' },
}

// artwork is a generated duotone panel: it carries the only colour on the page
export default function PackCover({ level, seed = '', className = '', glyph }) {
  const cover = COVERS[level] || COVERS.HSK5
  // same level, different composition, so a shelf of packs never looks cloned
  const variant =
    [...seed].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 3
  return (
    <span
      className={`cover ${className}`}
      data-var={variant}
      style={{
        '--cv-a': cover.a,
        '--cv-c': cover.c,
        '--cv-b': cover.b,
        '--cv-ink': cover.ink,
      }}
      aria-hidden="true"
    >
      <span className="cover-glyph">{glyph || cover.glyph}</span>
    </span>
  )
}
