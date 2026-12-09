import { Link } from 'react-router-dom'
import { useVocab, removeWord } from '../lib/vocab.js'
import { useWordLookup } from './WordLookup.jsx'

function exportAll(list) {
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '生词本.json'
  a.click()
  URL.revokeObjectURL(url)
}

export default function VocabScreen() {
  const list = useVocab()
  const open = useWordLookup()

  return (
    <div className="screen vocab-screen">
      <header className="vocab-head">
        <Link className="vocab-back" to="/">
          ‹ 返回
        </Link>
        <h1 className="vocab-title">生词本</h1>
        <span className="vocab-count">{list.length}</span>
      </header>

      {list.length === 0 ? (
        <div className="vocab-empty">
          <p className="vocab-empty-title">还没有生词</p>
          <p className="vocab-empty-note">
            做听力题时，答完后会显示原文。轻点不认识的词，就能查看释义和笔顺，
            一键收进来。
          </p>
          <Link className="btn-primary" to="/">
            去练习
          </Link>
        </div>
      ) : (
        <>
          <div className="vocab-list">
            {list.map((v) => (
              <div className="vocab-row" key={v.w}>
                <button
                  type="button"
                  className="vocab-main"
                  onClick={() =>
                    open(
                      v.w,
                      [{ w: v.w, py: v.py, pos: v.pos, gloss: v.gloss, lvl: v.lvl }],
                      v.ctx,
                      v.source
                    )
                  }
                >
                  <span className="vocab-word">{v.w}</span>
                  <span className="vocab-py">{v.py}</span>
                  <span className="vocab-gloss">{v.gloss}</span>
                  {v.source && <span className="vocab-source">{v.source}</span>}
                </button>
                <button
                  type="button"
                  className="vocab-del"
                  onClick={() => removeWord(v.w)}
                  aria-label={`从生词本移除 ${v.w}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="vocab-export" onClick={() => exportAll(list)}>
            导出为 JSON
          </button>
          <p className="vocab-note">生词保存在本机浏览器，换设备不会同步。</p>
        </>
      )}
    </div>
  )
}
