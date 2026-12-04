import { count, t } from '../i18n'
import LanguageSelect from '../common/LanguageSelect'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { errorMessage, sharedApi } from '../api'
import type { SharedFile, SharedListing } from '../api'
import { PromptDialog } from '../common/Modal'
import ViewToggle from '../common/ViewToggle'
import { formatBytes, formatDate, saveBlob } from '../common/format'
import { Icon } from '../common/icons'
import { VIEWABLE_TYPES as VIEWABLE } from '../common/items'
import { useViewMode } from '../common/useViewMode'

/** Public page behind an emailed link (a share or a package): view or download the files. No sign-in. */
export default function Shared() {
  const { token = '' } = useParams()
  const [listing, setListing] = useState<SharedListing | null>(null)
  const [error, setError] = useState('')
  const [unlocking, setUnlocking] = useState<SharedFile | null>(null)

  useEffect(() => {
    let cancelled = false
    sharedApi
      .get(token)
      .then((data) => {
        if (!cancelled) setListing(data)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const isPhotos = listing?.app === 'photos'
  // A package has a name and holds files of both apps, some of them in folders.
  const isPackage = listing?.app === 'package'
  const noun = isPhotos ? 'photo' : isPackage ? 'file' : 'document'
  // Photos open as a gallery, documents as a list; the visitor can switch either way.
  const [mode, setMode] = useViewMode(`shared.${listing?.app ?? 'drive'}`, isPhotos ? 'grid' : 'list')
  const listLabel = isPhotos ? t('Shared photos') : isPackage ? t('Shared files') : t('Shared documents')

  function actions(file: SharedFile) {
    if (file.is_encrypted) {
      return (
        <button type="button" className="secondary" onClick={() => setUnlocking(file)}>
          <Icon name="lock" size={18} /> {t('Unlock and download')}
        </button>
      )
    }
    return (
      <>
        {VIEWABLE.includes(file.mime_type) && (
          <a
            className="button secondary"
            href={sharedApi.contentUrl(token, file.id)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('View {name}', { name: file.name })}
          >
            {t('View')}
          </a>
        )}
        <a
          className="button"
          href={sharedApi.contentUrl(token, file.id, true)}
          aria-label={t('Download {name}', { name: file.name })}
        >
          <Icon name="download" size={18} /> {t('Download')}
        </a>
      </>
    )
  }

  return (
    <div className="shell">
      <header className="shell-header">
        <span className="brand">TheBOX</span>
        <span className="spacer" />
        <LanguageSelect />
      </header>
      <main className="shell-main">
        <div className="page page-narrow">
          {error && (
            <>
              <h2>{t('Link not available')}</h2>
              <p className="error" role="alert">
                {error}
              </p>
            </>
          )}

          {!error && !listing && <p>{t('Loading…')}</p>}

          {listing && (
            <>
              <div className="page-header">
                <div>
                  <h2>
                    {isPackage && listing.name
                      ? listing.name
                      : t('{items} shared with you', { items: count(listing.files.length, noun) })}
                  </h2>
                  <p className="hint">
                    {isPackage && `${count(listing.files.length, noun)} · `}
                    {t('From {name}', { name: listing.shared_by })}
                    {listing.expires_at && ` · ${t('link works until {date}', { date: formatDate(listing.expires_at) })}`}
                  </p>
                </div>
                {listing.files.length > 0 && <ViewToggle mode={mode} onChange={setMode} />}
              </div>

              {listing.message && <blockquote className="share-message">{listing.message}</blockquote>}

              {listing.files.length === 0 && (
                <p className="empty">{t(`The shared ${noun}s are no longer available.`)}</p>
              )}

              {listing.files.length > 0 && mode === 'grid' && (
                <ul className="photo-grid" aria-label={listLabel}>
                  {listing.files.map((file) => (
                    <li key={file.id} className="photo">
                      {file.is_encrypted ? (
                        <button
                          type="button"
                          className="photo-open file-tile"
                          aria-label={t('Unlock and download {name}', { name: file.name })}
                          onClick={() => setUnlocking(file)}
                        >
                          <Icon name="lock" size={48} />
                        </button>
                      ) : (
                        <a
                          className={file.mime_type.startsWith('image/') ? 'photo-open' : 'photo-open file-tile'}
                          href={sharedApi.contentUrl(token, file.id, !VIEWABLE.includes(file.mime_type))}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {file.mime_type.startsWith('image/') ? (
                            <img src={sharedApi.thumbUrl(token, file.id)} alt={file.name} loading="lazy" />
                          ) : (
                            <>
                              <Icon name="file" size={48} />
                              <span className="visually-hidden">{t('Open {name}', { name: file.name })}</span>
                            </>
                          )}
                        </a>
                      )}
                      <div className="photo-caption">
                        <span title={file.path ? `${file.path} / ${file.name}` : file.name}>{file.name}</span>
                        {!file.is_encrypted && (
                          <a
                            className="icon-button"
                            href={sharedApi.contentUrl(token, file.id, true)}
                            aria-label={t('Download {name}', { name: file.name })}
                            title={t('Download')}
                          >
                            <Icon name="download" />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {listing.files.length > 0 && mode === 'list' && (
                <ul className="shared-list" aria-label={listLabel}>
                  {listing.files.map((file) => (
                    <li key={file.id}>
                      <span className="item-name">
                        <Icon name={file.is_encrypted ? 'lock' : 'file'} /> {file.name}
                      </span>
                      <small>
                        {file.path && `${file.path} · `}
                        {formatBytes(file.size)}
                        {file.is_encrypted && ` · ${t('encrypted')}`}
                      </small>
                      <span className="spacer" />
                      <span className="row-actions">{actions(file)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </main>

      {unlocking && (
        <PromptDialog
          title={t('Unlock {name}', { name: unlocking.name })}
          label={t('Password')}
          type="password"
          submitLabel={t('Download')}
          hint={t('This document is encrypted. Ask {name} for the password.', { name: listing?.shared_by ?? t('the sender') })}
          onClose={() => setUnlocking(null)}
          onSubmit={async (password) => {
            saveBlob(await sharedApi.decrypted(token, unlocking.id, password), unlocking.name)
          }}
        />
      )}
    </div>
  )
}
