import { count, t } from '../i18n'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { packagesApi } from '../api'
import type { Package, PackageInput, PackageSend, ShareResult } from '../api'
import ItemPicker from '../common/ItemPicker'
import { ConfirmDialog, Modal } from '../common/Modal'
import ViewToggle from '../common/ViewToggle'
import FriendPicker, { useFriends } from '../common/FriendPicker'
import { formatDate, formatTime } from '../common/format'
import { Icon } from '../common/icons'
import { itemKey, locationOf } from '../common/items'
import type { PickedItem } from '../common/items'
import { useAction } from '../common/useAction'
import { useCollection } from '../common/useCollection'
import { useViewMode } from '../common/useViewMode'

function itemsOf(pkg: Package): PickedItem[] {
  return [
    ...pkg.folders.map((f) => ({ kind: 'folder' as const, id: f.id, app: f.app, name: f.name, path: f.path })),
    ...pkg.files.map((f) => ({ kind: 'file' as const, id: f.id, app: f.app, name: f.name, path: f.path })),
  ]
}

// --- Create / edit ----------------------------------------------------------------------

type FormProps = {
  pkg: Package | null
  onClose: () => void
  onSave: (data: PackageInput) => Promise<unknown>
}

function PackageForm({ pkg, onClose, onSave }: FormProps) {
  const [name, setName] = useState(pkg?.name ?? '')
  const [message, setMessage] = useState(pkg?.message ?? '')
  const [items, setItems] = useState<PickedItem[]>(() => (pkg ? itemsOf(pkg) : []))
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(pkg?.friends.map((r) => r.id)))
  const [picking, setPicking] = useState(false)
  const { friends, loadError } = useFriends()
  const { busy, error, setError, run } = useAction()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (items.length === 0) {
      setError(t('Add at least one file or folder.'))
      return
    }
    const ids = (kind: PickedItem['kind']) => items.filter((i) => i.kind === kind).map((i) => i.id)
    const saved = await run(() =>
      onSave({
        name,
        message,
        file_ids: ids('file'),
        folder_ids: ids('folder'),
        friend_ids: [...chosen],
      }),
    )
    if (saved) onClose()
  }

  if (picking) {
    // Escape and × go back to the form, so what was typed there is not lost.
    return (
      <Modal title={t('Add files and folders')} onClose={() => setPicking(false)} wide>
        <div className="form">
          <ItemPicker picked={items} onChange={setItems} />
          <div className="form-actions">
            <button type="button" onClick={() => setPicking(false)}>
              {t('Done')}
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={pkg ? t('Edit package') : t('New package')} onClose={onClose} wide>
      <form className="form" onSubmit={submit}>
        <label>
          {t('Name')}
          <input value={name} required autoFocus onChange={(event) => setName(event.target.value)} />
        </label>

        <fieldset className="package-items">
          <legend>{t('Contents')}</legend>
          {items.length === 0 && <p className="hint">{t('Nothing added yet.')}</p>}
          {items.length > 0 && (
            <ul aria-label={t('Package contents')}>
              {items.map((item) => (
                <li key={itemKey(item)}>
                  <span className="item-name">
                    <Icon name={item.kind === 'folder' ? 'folder' : 'file'} /> {item.name}
                  </span>
                  <small>
                    {item.kind === 'folder' && `${t('folder')} · `}
                    {t('in {place}', { place: locationOf(item) })}
                  </small>
                  <span className="spacer" />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t('Remove {name}', { name: item.name })}
                    title={t('Remove from the package')}
                    onClick={() => setItems(items.filter((other) => itemKey(other) !== itemKey(item)))}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="secondary" onClick={() => setPicking(true)}>
            <Icon name="plus" size={18} /> {t('Add files or folders')}
          </button>
        </fieldset>

        <FriendPicker friends={friends} loadError={loadError} chosen={chosen} onChange={setChosen} />

        <label>
          {t('Message (optional)')}
          <textarea rows={3} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>

        <p className="hint">
          {t('Saving does not email anyone: press Send on the package when it is ready. A folder in a package always shows what is in that folder now.')}
        </p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </button>
          <button type="submit" disabled={busy}>
            {pkg ? t('Save') : t('Create package')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// --- Send ---------------------------------------------------------------------------------

type SendProps = {
  pkg: Package
  onClose: () => void
  onSend: () => Promise<ShareResult>
}

function SendDialog({ pkg, onClose, onSend }: SendProps) {
  const [result, setResult] = useState<ShareResult | null>(null)
  const { busy, error, run } = useAction()
  const title = t('Send “{name}”', { name: pkg.name })
  const problem =
    pkg.friends.length === 0
      ? t('This package has no friends. Edit it to choose who gets it.')
      : pkg.file_count === 0
        ? t('This package has no files to send. Edit it to add some.')
        : ''

  if (result) {
    return (
      <Modal title={title} onClose={onClose}>
        <div className="form">
          {result.sent.length > 0 && (
            <p className="notice" role="status">
              {t('Link emailed to {emails}.', { emails: result.sent.join(', ') })}
            </p>
          )}
          {result.failed.length > 0 && (
            <p className="error" role="alert">
              {t('The email could not be sent to {emails}. You can send them the link yourself.', { emails: result.failed.join(', ') })}
            </p>
          )}
          <label>
            {t('Link')}
            <input readOnly value={result.link} onFocus={(event) => event.target.select()} />
          </label>
          <div className="form-actions">
            <button type="button" onClick={onClose}>
              {t('Done')}
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="form">
        {problem ? (
          <p className="error" role="alert">
            {problem}
          </p>
        ) : (
          <p>
            {t('Email the link to {files} to {emails}?', {
              files: count(pkg.file_count, 'file'),
              emails: pkg.friends.map((r) => r.email).join(', '),
            })}
          </p>
        )}
        {pkg.sends.length > 0 && !problem && (
          <p className="hint">{t('Already sent {times}. This sends it again.', { times: count(pkg.sends.length, 'time') })}</p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </button>
          <button
            type="button"
            disabled={busy || problem !== ''}
            onClick={() => run(async () => setResult(await onSend()))}
          >
            <Icon name="send" size={18} /> {t('Send')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

// --- One package in the list ------------------------------------------------------------

function SendRecord({ send }: { send: PackageSend }) {
  return (
    <li>
      <strong>
        {formatDate(send.sent_at)}, {formatTime(send.sent_at)}
      </strong>
      <span>
        {t('To')}{' '}
        {send.friends.map((r, index) => (
          <span key={r.email}>
            {index > 0 && ', '}
            {r.name ? `${r.name} (${r.email})` : r.email}
            {!r.sent && <span className="badge badge-danger">{t('not delivered')}</span>}
          </span>
        ))}
      </span>
      <span className="hint">
        {send.items
          .map((item) =>
            item.kind === 'folder' ? t('{name} (folder, {files})', { name: item.name, files: count(item.file_count ?? 0, 'file') }) : item.name,
          )
          .join(', ')}
      </span>
      {send.message && <span className="hint">“{send.message}”</span>}
    </li>
  )
}

type CardProps = {
  pkg: Package
  onEdit: () => void
  onSend: () => void
  onDelete: () => void
}

function PackageCard({ pkg, onEdit, onSend, onDelete }: CardProps) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const last = pkg.sends[0]

  async function copy() {
    try {
      await navigator.clipboard.writeText(pkg.link)
      setCopied(true)
    } catch {
      setCopyError(true)
    }
  }

  return (
    <li aria-label={pkg.name}>
      <div className="package-head">
        <h3>{pkg.name}</h3>
        {pkg.expired && <span className="badge badge-danger">{t('Link expired')}</span>}
        {!last && <span className="badge">{t('Not sent yet')}</span>}
        <span className="spacer" />
        <button type="button" onClick={onSend} aria-label={t('Send {name}', { name: pkg.name })}>
          <Icon name="send" size={18} /> {last ? t('Send again') : t('Send')}
        </button>
        <button type="button" className="icon-button" aria-label={t('Edit {name}', { name: pkg.name })} title={t('Edit')} onClick={onEdit}>
          <Icon name="edit" />
        </button>
        <button type="button" className="icon-button" aria-label={t('Delete {name}', { name: pkg.name })} title={t('Delete')} onClick={onDelete}>
          <Icon name="trash" />
        </button>
      </div>

      <p className="hint">
        {count(pkg.file_count, 'file')} ·{' '}
        {t('to {emails}', { emails: pkg.friends.map((r) => r.email).join(', ') || t('nobody yet') })}
        {last && ` · ${t('last sent {date}', { date: formatDate(last.sent_at) })}`}
        {pkg.expires_at && !pkg.expired && ` · ${t('link works until {date}', { date: formatDate(pkg.expires_at) })}`}
      </p>

      {pkg.folders.length + pkg.files.length === 0 ? (
        <p className="hint">{t('Its files and folders were deleted.')}</p>
      ) : (
        <ul className="package-contents" aria-label={t('Contents of {name}', { name: pkg.name })}>
          {pkg.folders.map((folder) => (
            <li key={`folder-${folder.id}`}>
              <span className="item-name">
                <Icon name="folder" size={18} /> {folder.name}
              </span>
              <small>
                {count(folder.file_count, 'file')} · {t('in {place}', { place: locationOf(folder) })}
              </small>
            </li>
          ))}
          {pkg.files.map((file) => (
            <li key={file.id}>
              <span className="item-name">
                <Icon name={file.is_encrypted ? 'lock' : 'file'} size={18} /> {file.name}
              </span>
              <small>{t('in {place}', { place: locationOf(file) })}</small>
            </li>
          ))}
        </ul>
      )}

      {pkg.message && <blockquote className="share-message">{pkg.message}</blockquote>}

      <div className="link-row">
        <input
          readOnly
          value={pkg.link}
          aria-label={t('Link of {name}', { name: pkg.name })}
          onFocus={(event) => event.target.select()}
        />
        <button type="button" className="secondary" onClick={copy}>
          {copied ? t('Copied') : t('Copy')}
        </button>
      </div>
      {copyError && <p className="hint">{t('Could not copy. Select the link and copy it yourself.')}</p>}

      {pkg.sends.length > 0 && (
        <details className="package-history">
          <summary>{t('History: sent {times}', { times: count(pkg.sends.length, 'time') })}</summary>
          <ul aria-label={t('History of {name}', { name: pkg.name })}>
            {pkg.sends.map((send) => (
              <SendRecord key={send.id} send={send} />
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}

// --- Page -----------------------------------------------------------------------------------

export default function Packages() {
  const { items, loading, error, reload, create, update, remove } = useCollection(packagesApi)
  const [editing, setEditing] = useState<Package | 'new' | null>(null)
  const [sending, setSending] = useState<Package | null>(null)
  const [deleting, setDeleting] = useState<Package | null>(null)
  const [mode, setMode] = useViewMode('packages', 'list')

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>{t('Packages')}</h2>
          <p className="hint">
            {t('Put files and folders from anywhere in Drive and Photos behind one link, send it to friends, and keep a record of what was sent.')}
          </p>
        </div>
        <div className="toolbar">
          <ViewToggle mode={mode} onChange={setMode} />
          <button type="button" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> {t('New package')}
          </button>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p>{t('Loading…')}</p>
      ) : items.length === 0 ? (
        <p className="empty">{t('No packages yet. Create one to send files to your friends.')}</p>
      ) : (
        <ul className={mode === 'grid' ? 'package-list grid' : 'package-list'} aria-label={t('Packages')}>
          {items.map((pkg) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              onEdit={() => setEditing(pkg)}
              onSend={() => setSending(pkg)}
              onDelete={() => setDeleting(pkg)}
            />
          ))}
        </ul>
      )}

      {editing && (
        <PackageForm
          pkg={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(data) => (editing === 'new' ? create(data) : update(editing.id, data))}
        />
      )}

      {sending && (
        <SendDialog
          pkg={sending}
          onClose={() => setSending(null)}
          onSend={async () => {
            const result = await packagesApi.send(sending.id)
            await reload()
            return result
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={t('Delete package')}
          message={t('Delete “{name}” and its history? Its link stops working. The files stay in Drive and Photos.', { name: deleting.name })}
          confirmLabel={t('Delete')}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove(deleting.id)}
        />
      )}
    </div>
  )
}
