import { count, t } from './i18n'
import type { Summary, User } from './api'
import type { IconName } from './common/icons'

export type AppInfo = {
  id: string
  /** in English; shown through t() */
  name: string
  path: string
  icon: IconName
  description: string
  /** shown to administrators only */
  adminOnly?: boolean
}

/** The apps, in menu order. The apps menu, the home page and the header all read this list. */
export const APPS: AppInfo[] = [
  { id: 'drive', name: 'Drive', path: '/drive', icon: 'drive', description: 'Folders and documents' },
  { id: 'photos', name: 'Photos', path: '/photos', icon: 'photos', description: 'Albums and pictures' },
  { id: 'tasks', name: 'Tasks', path: '/tasks', icon: 'tasks', description: 'To-do list with due dates' },
  { id: 'calendar', name: 'Calendar', path: '/calendar', icon: 'calendar', description: 'Events and email reminders' },
  { id: 'packages', name: 'Packages', path: '/packages', icon: 'packages', description: 'Files sent to friends' },
  { id: 'friends', name: 'Friends', path: '/friends', icon: 'friends', description: 'People you share with' },
  { id: 'messenger', name: 'Messenger', path: '/messenger', icon: 'chat', description: 'Chat with your friends' },
  { id: 'users', name: 'Users', path: '/users', icon: 'user', description: 'Everyone who registered', adminOnly: true },
]

/** The apps this user gets in the menu and on the home page. */
export function appsFor(user: User | null): AppInfo[] {
  return APPS.filter((app) => !app.adminOnly || user?.is_admin)
}

export function appForPath(pathname: string): AppInfo | undefined {
  return APPS.find((app) => pathname === app.path || pathname.startsWith(`${app.path}/`))
}

/** What an app holds, in words ("3 folders · 12 documents"); '' while it is not known. */
export function countsFor(appId: string, summary: Summary | null): string {
  const counts = summary?.[appId]
  if (!counts) return ''
  const n = (key: string) => counts[key] ?? 0
  switch (appId) {
    case 'drive':
      return `${count(n('folders'), 'folder')} · ${count(n('files'), 'document')}`
    case 'photos':
      return `${count(n('folders'), 'album')} · ${count(n('files'), 'photo')}`
    case 'tasks':
      return t('{open} open · {done} done', { open: n('open'), done: n('done') })
    case 'calendar':
      return count(n('events'), 'event')
    case 'packages':
      return count(n('packages'), 'package')
    case 'friends':
      return count(n('friends'), 'friend')
    case 'messenger':
      return n('unread') ? t('{n} unread', { n: n('unread') }) : t('No new messages')
    case 'users':
      return count(n('users'), 'user')
    default:
      return ''
  }
}
