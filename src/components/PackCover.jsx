const COVERS = {
  GCT: { a: '#17403a', c: '#0e2b27', b: '#0a1512', ink: '#8fd6c0', glyph: '听' },
  HSK5: { a: '#1d4a36', c: '#123024', b: '#08120d', ink: '#74c39a', glyph: '读' },
  HSKK5: { a: '#4b3620', c: '#2f2112', b: '#120c06', ink: '#e0b07d', glyph: '说' },
}

// artwork is a generated duotone panel: it carries the only colour on the page
export default function PackCover({ level, className = '', glyph }) {
  const cover = COVERS[level] || COVERS.HSK5
  return (
    <span
      className={`cover ${className}`}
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
