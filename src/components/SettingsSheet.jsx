import { useState } from 'react'
import { loadSettings, saveSettings } from '../lib/settings.js'
import { cloudConfigured, getClient } from '../lib/supabase.js'

function Switch({ on, label, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`switch ${on ? 'is-on' : ''}`}
      onClick={onClick}
    >
      <i />
    </button>
  )
}

export default function SettingsSheet({ onClose }) {
  const [settings, setSettings] = useState(loadSettings)

  const toggle = (key) => setSettings(saveSettings({ [key]: !settings[key] }))
  const setFont = (fontSize) => setSettings(saveSettings({ fontSize }))

  return (
    <div className="sheet-overlay" role="dialog" aria-label="设置" onClick={onClose}>
      <div className="settings-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="settings-head">
          <h2 className="settings-title">设置</h2>
          <button className="settings-close" onClick={onClose} aria-label="关闭设置">
            ×
          </button>
        </div>

        <div className="settings-row">
          <div className="settings-copy">
            <p className="settings-name">字体大小</p>
            <p className="settings-desc">题目、选项和解析的字号</p>
          </div>
          <div className="seg" role="group" aria-label="字体大小">
            <button
              type="button"
              className={`seg-btn ${settings.fontSize === 'small' ? 'is-active' : ''}`}
              aria-pressed={settings.fontSize === 'small'}
              onClick={() => setFont('small')}
            >
              标准
            </button>
            <button
              type="button"
              className={`seg-btn ${settings.fontSize !== 'small' ? 'is-active' : ''}`}
              aria-pressed={settings.fontSize !== 'small'}
              onClick={() => setFont('large')}
            >
              大
            </button>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-copy">
            <p className="settings-name">答案显示拼音</p>
            <p className="settings-desc">听力原文和解析上方标注拼音</p>
          </div>
          <Switch
            on={settings.pinyin}
            label="答案显示拼音"
            onClick={() => toggle('pinyin')}
          />
        </div>

        <div className="settings-row">
          <div className="settings-copy">
            <p className="settings-name">答案显示英文</p>
            <p className="settings-desc">在中文下方给出英文意思</p>
          </div>
          <Switch
            on={settings.english}
            label="答案显示英文"
            onClick={() => toggle('english')}
          />
        </div>

        {cloudConfigured() && (
          <div className="settings-row">
            <div className="settings-copy">
              <p className="settings-name">账号</p>
              <p className="settings-desc">练习记录和生词本会同步到这个账号</p>
            </div>
            <button
              type="button"
              className="settings-signout"
              onClick={() => getClient()?.auth.signOut()}
            >
              退出登录
            </button>
          </div>
        )}

        <p className="settings-note">
          {cloudConfigured()
            ? '设置保存在本机，并同步到你的账号。'
            : '设置保存在本机，对所有练习卷生效。'}
        </p>
      </div>
    </div>
  )
}
