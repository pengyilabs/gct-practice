import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useVocab, wordKey } from '../lib/vocab.js'
import { usePractice } from './WordLookup.jsx'
import VocabList from './VocabList.jsx'
import VocabDetail from './VocabDetail.jsx'
import { cloudConfigured } from '../lib/supabase.js'

function exportAll(list) {
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '生词本.json'
  a.click()
  URL.revokeObjectURL(url)
}

// The shelf names itself inside its own column. The page used to carry a bar
// across the top with the title, a count and a close button, which cost height
// on every visit to say something the list already said.
function ShelfHead({ onHome }) {
  return (
    <header className="vocab-shelf-head">
      <h1 className="vocab-title">生词本</h1>
      <button type="button" className="vocab-home" onClick={onHome}>
        <span aria-hidden="true">‹</span> 返回
      </button>
    </header>
  )
}

export default function VocabScreen() {
  const list = useVocab()
  const navigate = useNavigate()
  const openPractice = usePractice()
  const [params, setParams] = useSearchParams()
  // the pad opens first: a word you saved is a word you want to write
  const [tab, setTab] = useState('practice')

  const key = params.get('w') || ''
  const selected = list.find((v) => wordKey(v) === key) || null
  const active = selected || (list.length ? list[0] : null)

  // this page has its own detail column, so a click selects there and nothing
  // covers the list. The sheet belongs to a passage, where there is no column.
  const select = (item) => setParams({ w: wordKey(item) }, { replace: true })
  const clear = () => setParams({}, { replace: true })
  const home = () => navigate('/')

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  // the panel owns the screen, so the page behind it must not also scroll: a
  // drag that lands between the two columns would otherwise move the app shell
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return (
    <div className="screen vocab-screen">
      <div className="sheet-handle" aria-hidden="true" />

      {list.length === 0 ? (
        <div className="vocab-empty-wrap">
          <ShelfHead onHome={home} />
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
        </div>
      ) : (
        <div className={`vocab-panes ${key ? 'has-selection' : ''}`}>
          <div className="vocab-list-pane">
            <ShelfHead onHome={home} />
            <VocabList
              items={list}
              activeKey={active ? wordKey(active) : ''}
              onSelect={select}
            />
            <button
              type="button"
              className="vocab-export"
              onClick={() => exportAll(list)}
            >
              导出为 JSON
            </button>
            <p className="vocab-note">
              {cloudConfigured()
                ? '生词同步到你的账号，换设备也能看到。'
                : '生词保存在本机浏览器，换设备不会同步。'}
            </p>
          </div>

          <div className="vocab-detail-pane">
            {active && (
              <VocabDetail
                key={wordKey(active)}
                item={active}
                onPractice={openPractice}
                onBack={clear}
                tabs
                tab={tab}
                onTab={setTab}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
