import { Link, useNavigate } from 'react-router-dom'
import { useVocab } from '../lib/vocab.js'
import VocabList from './VocabList.jsx'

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
  const navigate = useNavigate()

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
          <VocabList items={list} />
          <button type="button" className="vocab-export" onClick={() => exportAll(list)}>
            导出为 JSON
          </button>
          <p className="vocab-note">生词保存在本机浏览器，换设备不会同步。</p>
        </>
      )}
    </div>
  )
}
