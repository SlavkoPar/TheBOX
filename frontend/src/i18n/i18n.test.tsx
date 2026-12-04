import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { SIGNED_OUT, mockApi, renderApp } from '../test/utils'
import { LANGUAGES, count, getLang, setLang, t } from './index'

afterEach(() => setLang('en'))

describe('t', () => {
  it('returns the English text while the language is English', () => {
    expect(t('Sign out')).toBe('Sign out')
    expect(t('Delete {name}', { name: 'a.txt' })).toBe('Delete a.txt')
  })

  it('translates and fills in the placeholders', () => {
    setLang('sr')
    expect(t('Sign out')).toBe('Odjavi se')
    expect(t('Rename folder {name}', { name: 'Work' })).toBe('Preimenuj fasciklu Work')
  })

  it('falls back to the English text when there is no translation', () => {
    setLang('ar')
    expect(t('A text nobody translated')).toBe('A text nobody translated')
  })
})

describe('count', () => {
  it('uses the plural forms of the language', () => {
    expect([1, 2].map((n) => count(n, 'folder'))).toEqual(['1 folder', '2 folders'])
    setLang('sr')
    expect([1, 3, 5, 21].map((n) => count(n, 'file'))).toEqual(['1 datoteka', '3 datoteke', '5 datoteka', '21 datoteka'])
    setLang('es')
    expect([1, 2, 1000000].map((n) => count(n, 'file'))).toEqual(['1 archivo', '2 archivos', '1000000 archivos'])
    setLang('ar')
    expect([1, 2, 5, 11].map((n) => count(n, 'file'))).toEqual(['ملف واحد', 'ملفان', '5 ملفات', '11 ملفًا'])
  })
})

describe('setLang', () => {
  it('sets the language and direction of the page and remembers the choice', () => {
    setLang('ar')
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect(localStorage.getItem('thebox.lang')).toBe('ar')

    setLang('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(getLang()).toBe('en')
  })
})

describe('language selector', () => {
  it('redraws the page in the chosen language', async () => {
    mockApi({ 'GET /api/auth/me': SIGNED_OUT })
    renderApp(<App />, '/login')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Language'), 'ar')

    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument()
    expect(screen.getByLabelText('كلمة المرور')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})

// --- Every text the source passes to t() has a translation -----------------------------

// The source of every file that is not a test or a dictionary, as text.
const SOURCES = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.*', '!../i18n/**', '!../test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const STRING = String.raw`'((?:[^'\\]|\\.)*)'`
// t('a')   t(condition ? 'a' : 'b')   tx('a', …)
const CALL = new RegExp(String.raw`(?<![.\w])tx?\(\s*(?:[^'\`()]*\? )?${STRING}(?:\s*: ${STRING})?`, 'g')

function usedKeys(): string[] {
  const keys = new Set<string>()
  for (const source of Object.values(SOURCES)) {
    for (const match of source.matchAll(CALL)) {
      for (const key of match.slice(1)) if (key !== undefined) keys.add(key.replaceAll(String.raw`\'`, "'"))
    }
  }
  return [...keys].sort()
}

/** Texts that reach t() through a variable, so the scan above cannot see them. */
const INDIRECT = [
  // apps.ts
  ...['Drive', 'Photos', 'Tasks', 'Calendar', 'Packages', 'Friends', 'Messenger', 'Users'],
  'Folders and documents',
  'Albums and pictures',
  'To-do list with due dates',
  'Events and email reminders',
  'Files sent to friends',
  'People you share with',
  'Chat with your friends',
  'Everyone who registered',
  // tables of labels
  ...['List view', 'Grid view', 'My tasks', 'Month', 'Week', 'Day'],
  ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  ...['Does not repeat', 'Every day', 'Every week', 'Every month', 'Every year'],
  ...['At the start', '5 minutes before', '30 minutes before', '1 hour before', '2 days before', '1 week before'],
  ...['Bold', 'Italic', 'Underline', 'Heading', 'Subheading', 'Normal text', 'Bulleted list', 'Numbered list'],
  ...['Text document', 'Formatted document', 'Spreadsheet'],
  // built from the nouns of Drive and Photos
  ...['folder', 'album'].flatMap((noun) => [
    `New ${noun}`,
    `Rename ${noun}`,
    `${noun}s`,
    `Select ${noun} {name}`,
    `Move ${noun} {name}`,
    `Rename ${noun} {name}`,
    `Delete ${noun} {name}`,
    `(everything in this ${noun})`,
    `A shared ${noun} shows what is in it when the link is opened, including what is added later.`,
  ]),
  ...['document', 'photo'].flatMap((noun) => [`Rename ${noun}`, `${noun}s`, `Upload ${noun}s`, `No ${noun}s left`]),
  ...['photo', 'file', 'document'].map((noun) => `The shared ${noun}s are no longer available.`),
  ...['month', 'week', 'day'].flatMap((period) => [`Previous ${period}`, `Next ${period}`]),
  // counted nouns
  ...['folder', 'album', 'document', 'photo', 'file', 'event', 'package', 'friend', 'user', 'time'].map(
    (noun) => `# ${noun}`,
  ),
  // the commonest messages of the server
  'Incorrect email or password.',
  'Authentication required.',
  'Something went wrong.',
]

describe('dictionaries', () => {
  const keys = [...usedKeys(), ...INDIRECT]

  it('finds the texts of the interface', () => {
    expect(keys.length).toBeGreaterThan(300)
    expect(keys).toContain('Sign out')
  })

  for (const language of LANGUAGES) {
    const { dictionary } = language
    if (!dictionary) continue

    it(`${language.name} has every text`, () => {
      expect(keys.filter((key) => !(key in dictionary))).toEqual([])
    })

    it(`${language.name} keeps the placeholders of every text`, () => {
      const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join()
      const broken = Object.entries(dictionary).filter(
        ([key, value]) => typeof value === 'string' && placeholders(value) !== placeholders(key),
      )
      expect(broken.map(([key]) => key)).toEqual([])
    })
  }
})
