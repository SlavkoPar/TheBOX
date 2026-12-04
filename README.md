# TheBOX
Clone of Google apps: Drive, Photos, Calendar, Notes

## Languages

The site has a language selector with English, Arabic, Serbian (Latin script) and Spanish. Choosing Arabic redraws every page in Arabic letters and flips the layout right-to-left.

### What you get
- **Selector:** a globe dropdown in the header, on the sign-in pages, and on the public shared-link page. The choice is remembered in that browser; the default is English.
- **Translated:** all interface text in every app, plus the common server messages (wrong password, expired link and similar).
- **Right-to-left:** side bar, menus, tables, dialogs and the Messenger panel mirror for Arabic, and arrows flip. Email addresses, links, file sizes and names people typed keep their own reading direction.
- **Dates and plurals:** dates use the chosen language, and counts use its plural forms.

### What is not translated
- **Emails** the server sends (confirmation, reminders, share links) are in English.
- **Less common server errors**, mainly field validation messages, show in English.

### Things to know
- **The Arabic and Spanish wording needs a native reader.** The translations were not written by a native speaker; treat them as a first draft.
- **Adding a language** means one new dictionary file next to [ar.ts](frontend/src/i18n/ar.ts) and one line in `LANGUAGES` in [index.ts](frontend/src/i18n/index.ts). The English text is the key, so `t('Sign out')` returns the text in the chosen language. A test fails if any text is missing from a dictionary.
- **Run the frontend tests from PowerShell or VS Code's terminal** (`npm test` in `frontend`). From Git Bash with a `/c/...` path every suite fails with "failed to find the current suite", before any test runs.
