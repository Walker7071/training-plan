import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Wordmark } from '../components/Layout'
import { t } from '../i18n'
import LanguageSwitcher from '../i18n/LanguageSwitcher'
import { formatDate } from '../lib/format'

const OPERATOR = import.meta.env.VITE_OPERATOR_NAME || '[Operator name]'
const CONTACT = import.meta.env.VITE_CONTACT_EMAIL || 'contact@example.com'
const UPDATED = '2026-12-16'

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10 sm:py-16">
      <div className="mb-10 flex items-center justify-between">
        <Link to="/"><Wordmark /></Link>
        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <Link to="/login" className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-300">{t('Sign in')}</Link>
        </div>
      </div>
      <h1 className="font-display text-4xl font-medium tracking-tight">{title}</h1>
      <p className="mb-8 mt-2 text-sm text-slate-500">{t('Last updated:')} {formatDate(UPDATED)}</p>
      <div className="space-y-6 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-medium [&_h2]:text-slate-900 dark:[&_h2]:text-slate-100 [&_li]:ml-5 [&_li]:list-disc [&_li]:py-0.5">
        {children}
      </div>
      <p className="mt-12 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-white/10">
        {t('This document is a template prepared for the project. Before going to production, fill in the operator details (the variables')} <code>VITE_OPERATOR_NAME</code> {t('and')} <code>VITE_CONTACT_EMAIL</code>{t(') and have the text reviewed by a lawyer.')}
      </p>
    </div>
  )
}

export function Privacy() {
  return (
    <LegalShell title={t('Privacy policy')}>
      <section>
        <h2>{t('1. Data controller')}</h2>
        <p>{t('The controller of your personal data is')} {OPERATOR}{t('. Contact for data matters:')} <a className="text-blue-700 underline dark:text-blue-300" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      </section>
      <section>
        <h2>{t('2. What data we process')}</h2>
        <ul>
          <li>{t('account data: e-mail address, name or nickname, password (stored only as a bcrypt hash), role, creation date and the date the terms were accepted;')}</li>
          <li>{t('training data: plans, training logs (weights, repetitions, RPE), notes;')}</li>
          <li>{t('health and body data, if you enter them: body weight, body-fat percentage, body circumferences;')}</li>
          <li>{t('technical data: IP address, request ID and timestamps in server logs, session tokens (stored as hashes).')}</li>
        </ul>
      </section>
      <section>
        <h2>{t('3. Purposes and legal bases')}</h2>
        <ul>
          <li>{t('providing the planning and training-log service – Art. 6(1)(b) GDPR (contract);')}</li>
          <li>{t('health data (body measurements) – Art. 9(2)(a) GDPR (your consent; entering the data is voluntary and you can delete it at any time);')}</li>
          <li>{t('security and abuse prevention (rate limits, account lockout, access log) – Art. 6(1)(f) GDPR (legitimate interest);')}</li>
          <li>{t('account e-mails (address confirmation, password reset, invitations) – Art. 6(1)(b) GDPR.')}</li>
        </ul>
      </section>
      <section>
        <h2>{t('4. Sharing data with a trainer')}</h2>
        <p>
          {t('A trainer gets access to your plans, workouts, statistics and measurements')} <strong>{t('only after you accept their invitation')}</strong>{t('. Every such access is recorded in the access log you can see in your account settings. You can end the relationship at any time – access ends immediately.')}
        </p>
      </section>
      <section>
        <h2>{t('5. Data recipients')}</h2>
        <p>
          {t('Data may be entrusted to infrastructure providers (hosting, database, e-mail delivery, optionally a payment provider for trainers and an error-monitoring service) under data processing agreements. We do not sell data or use it for advertising.')}
        </p>
      </section>
      <section>
        <h2>{t('6. Retention period')}</h2>
        <p>{t('We keep your data until you delete your account. After deletion, plans, workouts, measurements and trainer relationships are permanently erased; backups expire within 35 days. Server logs are kept for up to 30 days.')}</p>
      </section>
      <section>
        <h2>{t('7. Your rights')}</h2>
        <ul>
          <li>{t('access and portability – the “Download my data” button in account settings (JSON file);')}</li>
          <li>{t('erasure – “Delete account” in account settings;')}</li>
          <li>{t('rectification – edit in the app or contact the controller;')}</li>
          <li>{t('restriction of processing, objection and withdrawal of consent – contact the controller;')}</li>
          <li>{t('a complaint to the supervisory authority (in Poland: the President of the Personal Data Protection Office, uodo.gov.pl).')}</li>
        </ul>
      </section>
      <section>
        <h2>{t('8. Cookies and local storage')}</h2>
        <p>
          {t('The app does not use tracking or advertising cookies. In the browser’s local storage we keep only what is needed to run the app: session tokens, the selected theme and language and – for offline mode – the queue of unsent workout sets and a cache of API responses (cleared on sign-out).')}
        </p>
      </section>
    </LegalShell>
  )
}

export function Terms() {
  return (
    <LegalShell title={t('Terms of service')}>
      <section>
        <h2>{t('1. The service')}</h2>
        <p>{t('Training Plan is an application for building training plans, keeping a training log and working with a trainer. The service provider is')} {OPERATOR}.</p>
      </section>
      <section>
        <h2>{t('2. Account')}</h2>
        <p>{t('By signing up you provide a real e-mail address and keep your password confidential. The account is personal. We may block an account that violates the terms or the security of the service.')}</p>
      </section>
      <section>
        <h2>{t('3. User content')}</h2>
        <p>{t('Exercises suggested for the library are moderated. Posting unlawful or misleading content or links to harmful sites is prohibited. Links to instructional videos lead to external services we are not responsible for.')}</p>
      </section>
      <section>
        <h2>{t('4. Health responsibility')}</h2>
        <p><strong>{t('The app is not medical or dietary advice.')}</strong> {t('Consult a doctor before training if you have any contraindications. You exercise at your own risk.')}</p>
      </section>
      <section>
        <h2>{t('5. Trainer plan')}</h2>
        <p>{t('A trainer account can be free with limits (client cap) or paid under the PRO plan. Payments are handled by an external provider; the subscription can be cancelled at any time in the billing portal and access lasts until the end of the paid period.')}</p>
      </section>
      <section>
        <h2>{t('6. Account deletion')}</h2>
        <p>{t('You can delete your account yourself in the settings. This cannot be undone.')}</p>
      </section>
      <section>
        <h2>{t('7. Changes to the terms')}</h2>
        <p>{t('We will announce material changes in advance. Continuing to use the service after the changes take effect means you accept them.')}</p>
      </section>
    </LegalShell>
  )
}
