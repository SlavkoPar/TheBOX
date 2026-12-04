// Languages of the interface.
//
// The English text is the key: t('Sign out') returns the text in the chosen
// language, or the English itself when there is no translation. To add a
// language, add a dictionary file next to this one and list it below.

import { Fragment, createElement, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import ar from './ar'
import es from './es'
import sr from './sr'

export type Lang = 'en' | 'ar' | 'sr' | 'es'

/** Forms of "3 folders" by plural category; `#` stands for the number. */
export type Plural = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string }
export type Dictionary = Record<string, string | Plural>

type Language = {
  code: Lang
  /** in the language itself, for the selector */
  name: string
  dir: 'ltr' | 'rtl'
  /** for dates and plural rules */
  locale: string
  dictionary: Dictionary | null
}

export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English', dir: 'ltr', locale: 'en', dictionary: null },
  // Arabic letters, with the digits 0-9 the rest of the app uses
  { code: 'ar', name: 'العربية', dir: 'rtl', locale: 'ar-u-nu-latn', dictionary: ar },
  { code: 'sr', name: 'Srpski', dir: 'ltr', locale: 'sr-Latn', dictionary: sr },
  { code: 'es', name: 'Español', dir: 'ltr', locale: 'es', dictionary: es },
]

const STORAGE_KEY = 'thebox.lang'
const find = (code: string | null) => LANGUAGES.find((language) => language.code === code)

function remembered(): Language {
  try {
    return find(localStorage.getItem(STORAGE_KEY)) ?? LANGUAGES[0]
  } catch {
    return LANGUAGES[0] // storage is blocked
  }
}

let current = remembered()
const listeners = new Set<() => void>()

/** The page itself: the browser lays text out right-to-left from `dir`. */
function apply() {
  document.documentElement.lang = current.code
  document.documentElement.dir = current.dir
}
apply()

export function getLang(): Lang {
  return current.code
}

export function setLang(code: Lang) {
  current = find(code) ?? LANGUAGES[0]
  try {
    localStorage.setItem(STORAGE_KEY, current.code)
  } catch {
    // not remembered, but it still applies to this visit
  }
  apply()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The chosen language; the component re-renders when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang)
}

/** Locale for dates and times: the browser's own while the interface is English. */
export function locale(): string | undefined {
  return current.code === 'en' ? undefined : current.locale
}

/**
 * Text that reads left to right in every language ("47 KB", "3 × 4"): in a
 * right-to-left sentence it is kept together, in its own order.
 */
export function ltr(text: string): string {
  return current.dir === 'rtl' ? `\u2066${text}\u2069` : text
}

type Params = Record<string, string | number>

const fill = (text: string, params?: Params) =>
  params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole)) : text

/** `text` in the chosen language; `{name}` is replaced by `params.name`. */
export function t(text: string, params?: Params): string {
  const entry = current.dictionary?.[text]
  return fill(typeof entry === 'string' ? entry : text, params)
}

/** Like `t`, for a sentence with a link or other element inside it: `{name}` becomes `parts.name`. */
export function tx(text: string, parts: Record<string, ReactNode>): ReactNode[] {
  return t(text)
    .split(/\{(\w+)\}/)
    .map((piece, index) => createElement(Fragment, { key: index }, index % 2 ? parts[piece] : piece))
}

/** A number with its noun: "1 folder", "3 folders", in the chosen language's plural form. */
export function count(n: number, noun: string): string {
  const entry = current.dictionary?.[`# ${noun}`]
  if (entry && typeof entry !== 'string') {
    const form = entry[new Intl.PluralRules(current.locale).select(n)] ?? entry.other
    return form.replace('#', String(n))
  }
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}
