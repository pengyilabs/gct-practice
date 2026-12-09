import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  const navigate = useNavigate()

  // removing a word asks first: the list is the only copy of it
  const [pending, setPending] = useState(null)

  const confirmRemove = (word) => {
    removeWord(word)
    setPending(null)
  }

  return (
    <div className="screen vocab-screen">
      <header className="vocab-head">
        <div className="vocab-head-copy">
          <h1 className="vocab-title">生词本</h1>
          <p className="vocab-count">{list.length} 个词</p>
        </div>
        <button
          type="button"
          className="vocab-close"
          onClick={() => navigate('/')}
          aria-label="关闭生词本，返回首页"
        >
          ×
        </button>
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
            {list.map((v) => {
              const asking = pending === v.w
              return (
                <div className={`vocab-row ${asking ? 'is-confirming' : ''}`} key={v.w}>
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

                  {asking ? (
                    <span className="vocab-confirm" role="group" aria-label={`删除 ${v.w}`}>
                      <button
                        type="button"
                        className="vocab-keep"
                        onClick={() => setPending(null)}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        className="vocab-drop"
                        onClick={() => confirmRemove(v.w)}
                      >
                        删除
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="vocab-del"
                      onClick={() => setPending(v.w)}
                      aria-label={`删除 ${v.w}`}
                    >
                      删除
                    </button>
                  )}
                </div>
              )
            })}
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
