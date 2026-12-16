import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useVocab, wordKey } from '../lib/vocab.js'
import { usePractice, useWordLookup } from './WordLookup.jsx'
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

export default function VocabScreen() {
  const list = useVocab()
  const navigate = useNavigate()
  const openWord = useWordLookup()
  const openPractice = usePractice()
  const [params, setParams] = useSearchParams()

  const key = params.get('w') || ''
  const selected = list.find((v) => wordKey(v) === key) || null
  const active = selected || (list.length ? list[0] : null)

  // the sheet still opens here: it is the only place that shows every reading
  // of the word. The pane behind it keeps the same word, so closing the sheet
  // lands on its detail rather than on a stale one.
  const select = (item) => {
    setParams({ w: wordKey(item) }, { replace: true })
    openWord(
      item.w,
      [{ w: item.w, py: item.py, pos: item.pos, gloss: item.gloss, lvl: item.lvl }],
      item.ctx,
      item.source
    )
  }
  const clear = () => setParams({}, { replace: true })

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
          <div className={`vocab-panes ${key ? 'has-selection' : ''}`}>
            <div className="vocab-list-pane">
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
            </div>

            <div className="vocab-detail-pane">
              {active && (
                <VocabDetail
                  key={wordKey(active)}
                  item={active}
                  onPractice={openPractice}
                  onBack={clear}
                />
              )}
            </div>
          </div>

          <p className="vocab-note">
            {cloudConfigured()
              ? '生词同步到你的账号，换设备也能看到。'
              : '生词保存在本机浏览器，换设备不会同步。'}
          </p>
        </>
      )}
    </div>
  )
}
