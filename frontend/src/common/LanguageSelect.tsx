import { LANGUAGES, setLang, t, useLang } from '../i18n'
import type { Lang } from '../i18n'
import { Icon } from './icons'

/** Chooses the language of the interface. The choice is remembered in this browser. */
export default function LanguageSelect() {
  const lang = useLang()
  return (
    <label className="language-select">
      <Icon name="globe" size={18} />
      <span className="visually-hidden">{t('Language')}</span>
      <select value={lang} onChange={(event) => setLang(event.target.value as Lang)}>
        {LANGUAGES.map((language) => (
          <option key={language.code} value={language.code} lang={language.code}>
            {language.name}
          </option>
        ))}
      </select>
    </label>
  )
}
