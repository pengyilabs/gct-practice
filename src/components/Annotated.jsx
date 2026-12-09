import { useEffect, useState } from 'react'
import TappableText from './TappableText.jsx'

const HAN = /[\u4e00-\u9fff]/

export default function Annotated({ text, showPinyin, en, source }) {
  const [py, setPy] = useState(null)

  // pinyin-pro carries a large dictionary, so it is only fetched once someone
  // turns pinyin on
  useEffect(() => {
    if (!showPinyin || !HAN.test(text)) {
      setPy(null)
      return undefined
    }
    let alive = true
    import('pinyin-pro').then(({ pinyin }) => {
      if (!alive) return
      setPy(pinyin(text, { toneType: 'symbol' }).replace(/\s+([，。：；！？、])/g, '$1'))
    })
    return () => {
      alive = false
    }
  }, [text, showPinyin])

  // dialogue lines start with a speaker label; those characters are not words
  // the reader would ever look up, so they stay outside the tappable body
  const turn = /^([男女问答])[：:]\s*/.exec(text)

  return (
    <>
      {py && <p className="review-pinyin">{py}</p>}
      <p className="review-line">
        {turn && <span className="review-turn">{turn[1]}：</span>}
        <TappableText
          text={turn ? text.slice(turn[0].length) : text}
          context={text}
          source={source}
        />
      </p>
      {en && <p className="review-en">{en}</p>}
    </>
  )
}
