import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { addWord, useVocab, wordKey } from '../lib/vocab.js'
import { getDict, levelEntries, levelShort, loadDict } from '../lib/dict.js'
import { usePractice } from './WordLookup.jsx'
import VocabList from './VocabList.jsx'
import SetList from './SetList.jsx'
import VocabDetail from './VocabDetail.jsx'
import { cloudConfigured } from '../lib/supabase.js'

const LEVELS = [1, 2, 3, 4, 5, 6, 7]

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
  const [dict, setDict] = useState(getDict)

  // the ladder is one file, so it is fetched once for the page rather than when
  // a level is first picked: picking one should not wait for a download
  useEffect(() => {
    if (dict) return
    loadDict().then(setDict)
  }, [dict])

  const setOf = params.get('set') || ''
  const lvl = setOf ? Number(setOf) : 0
  const key = params.get('w') || ''

  const rows = useMemo(
    () => (lvl ? levelEntries(dict, lvl) : list),
    [lvl, dict, list]
  )
  const savedKeys = useMemo(() => new Set(list.map(wordKey)), [list])

  // a word from a set that was never saved is still a word you can read and
  // write: the column serves both lists, only the action at its foot differs
  const selected = rows.find((v) => wordKey(v) === key) || null
  const active = selected || (rows.length ? rows[0] : null)
  const joined = useMemo(
    () => (lvl ? rows.filter((v) => savedKeys.has(wordKey(v))).length : 0),
    [lvl, rows, savedKeys]
  )

  const openSet = (next) =>
    setParams(next ? { set: String(next) } : {}, { replace: true })

  // this page has its own detail column, so a click selects there and nothing
  // covers the list. The sheet belongs to a passage, where there is no column.
  const select = (item) => {
    const w = wordKey(item)
    setParams(lvl ? { set: String(lvl), w } : { w }, { replace: true })
  }
  const clear = () => setParams(lvl ? { set: String(lvl) } : {}, { replace: true })
  const home = () => navigate('/')

  const take = (entry) =>
    addWord({
      w: entry.w,
      py: entry.py,
      pos: entry.pos,
      gloss: entry.gloss,
      lvl: entry.lvl,
    })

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

      <div className={`vocab-panes ${selected ? 'has-selection' : ''}`}>
        <div className="vocab-list-pane">
          <div className="vocab-list-head">
            <ShelfHead onHome={home} />

            {/* 我的 and the levels share one row: the ladder is a filter on the
                same shelf, not a second page */}
            <div className="vocab-sets" role="tablist" aria-label="词汇范围">
              <button
                type="button"
                role="tab"
                aria-selected={!lvl}
                className={`vocab-set ${!lvl ? 'is-active' : ''}`}
                onClick={() => openSet(0)}
              >
                我的
                <span className="vocab-set-n">{list.length}</span>
              </button>
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={lvl === l}
                  className={`vocab-set ${lvl === l ? 'is-active' : ''}`}
                  onClick={() => openSet(l)}
                >
                  {levelShort(l)}
                </button>
              ))}
            </div>

            {lvl > 0 && (
              <p className="vocab-set-note">
                {levelShort(lvl)} · {rows.length} 个词 · 已加入 {joined}
              </p>
            )}
          </div>

          {lvl ? (
            <SetList
              items={rows}
              savedKeys={savedKeys}
              activeKey={key}
              onSelect={select}
              onAdd={take}
            />
          ) : list.length ? (
            <VocabList
              items={list}
              activeKey={active ? wordKey(active) : ''}
              onSelect={select}
            />
          ) : (
            <div className="vocab-empty is-pane">
              <p className="vocab-empty-title">还没有生词</p>
              <p className="vocab-empty-note">
                做听力题时，答完后会显示原文。轻点不认识的词，就能查看释义和笔顺，
                一键收进来。也可以从上面的 HSK 词表里挑。
              </p>
              <Link className="btn-primary" to="/">
                去练习
              </Link>
            </div>
          )}

          {!lvl && list.length > 0 && (
            <>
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
            </>
          )}
        </div>

        <div className="vocab-detail-pane">
          {active && (
            <VocabDetail
              key={wordKey(active)}
              item={active}
              saved={savedKeys.has(wordKey(active))}
              onAdd={take}
              onPractice={openPractice}
              onBack={clear}
              onRemoved={lvl ? undefined : clear}
              backLabel={lvl ? levelShort(lvl) : '全部生词'}
              tabs
              tab={tab}
              onTab={setTab}
            />
          )}
        </div>
      </div>
    </div>
  )
}
