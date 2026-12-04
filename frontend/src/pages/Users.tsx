import { count, t } from '../i18n'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { adminApi, errorMessage } from '../api'
import type { AdminUser } from '../api'
import { useAuth } from '../auth'
import ViewToggle from '../common/ViewToggle'
import { formatBytes, formatDate } from '../common/format'
import { useViewMode } from '../common/useViewMode'

function Status({ user }: { user: AdminUser }) {
  return user.is_confirmed ? (
    <span className="badge">{t('Confirmed')}</span>
  ) : (
    <span className="badge badge-danger">{t('Not confirmed')}</span>
  )
}

const stored = (user: AdminUser) =>
  `${count(user.file_count, 'file')} · ${formatBytes(user.storage_used)}`

/** Administrators only: everyone who registered. The server refuses anyone else. */
export default function Users() {
  const { user: me, loading } = useAuth()
  const isAdmin = Boolean(me?.is_admin)
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useViewMode('users', 'list')

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    adminApi
      .users()
      .then((items) => {
        if (!cancelled) setUsers(items)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  if (loading) return <p>{t('Loading…')}</p> // not known yet who is signed in
  if (!isAdmin) return <Navigate to="/" replace />

  const confirmed = users?.filter((user) => user.is_confirmed).length ?? 0

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>{t('Users')}</h2>
          <p className="hint">
            {users
              ? t('{total} registered, {confirmed} confirmed. Newest first.', { total: users.length, confirmed })
              : t('Everyone who registered.')}
          </p>
        </div>
        <ViewToggle mode={mode} onChange={setMode} />
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!users && !error && <p>{t('Loading…')}</p>}

      {users && mode === 'list' && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('Email')}</th>
                <th>{t('Status')}</th>
                <th>{t('Registered')}</th>
                <th>{t('Confirmed')}</th>
                <th>{t('Files')}</th>
                <th>{t('Storage')}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <a href={`mailto:${user.email}`}>{user.email}</a>
                    {user.is_admin && <span className="badge">{t('Admin')}</span>}
                    {user.id === me?.id && <span className="badge">{t('You')}</span>}
                  </td>
                  <td>
                    <Status user={user} />
                  </td>
                  <td>{formatDate(user.created_at)}</td>
                  <td>{user.confirmed_at ? formatDate(user.confirmed_at) : '—'}</td>
                  <td>{user.file_count}</td>
                  <td>{formatBytes(user.storage_used)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {users && mode === 'grid' && (
        <ul className="card-grid" aria-label={t('Users')}>
          {users.map((user) => (
            <li key={user.id} aria-label={user.email}>
              <a href={`mailto:${user.email}`}>{user.email}</a>
              <span className="card-badges">
                <Status user={user} />
                {user.is_admin && <span className="badge">{t('Admin')}</span>}
                {user.id === me?.id && <span className="badge">{t('You')}</span>}
              </span>
              <span className="hint">{t('Registered {date}', { date: formatDate(user.created_at) })}</span>
              <span className="hint">{stored(user)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
