# Test packs

A paper is a folder under `public/tests/<id>/` containing `pack.json`, its audio
and an `img/` folder. `public/tests/index.json` is the manifest the home screen
reads; a paper that is not listed there never appears.

## Language rule

A paper is written in the language of its own level, the way the exam is:

| level       | instructions              | explanations                       | question text                        |
| ----------- | ------------------------- | ---------------------------------- | ------------------------------------ |
| HSK 1–2     | English                   | English, quoting the Chinese       | Chinese, with pinyin as the paper has it |
| HSK 3 and up| Chinese                   | Chinese                            | Chinese                              |
| GCT         | Chinese                   | Chinese                            | Chinese                              |

HSK 1 and 2 are the levels whose papers print pinyin, so the reader is not yet
expected to read Chinese. Anything they must read *in order to answer* — the
section instruction, the briefing on the intro sheet, the explanation on the
review — is therefore written in their language, with the Chinese word or
sentence kept inline:

> The recording says 打电话 (to make a phone call), and the man is on the phone, so √.

The exam content itself — questions, options, listening scripts — always stays
in Chinese. App chrome (导航, 交卷, 设置) is Chinese for every paper and is never
translated.

When a new paper is added, check its `level` against this table before writing
the instructions.
