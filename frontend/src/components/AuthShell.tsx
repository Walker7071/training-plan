import { useEffect, useState, type ReactNode } from 'react'
import BodyMap from './body/BodyMap'
import { Wordmark } from './Layout'

const SHOWCASE: { name: string; hint: string; values: Record<string, number> }[] = [
  { name: 'Wyciskanie sztangi leżąc', hint: 'Klatka piersiowa · Barki · Triceps', values: { chest: 1, 'deltoid-anterior': 0.5, triceps: 0.5 } },
  { name: 'Martwy ciąg', hint: 'Prostowniki · Pośladki · Dwugłowe uda', values: { 'lower-back': 1, glutes: 1, hamstrings: 1, lats: 0.5, trapezius: 0.5, forearms: 0.5 } },
  { name: 'Przysiad ze sztangą', hint: 'Czworogłowe · Pośladki', values: { quadriceps: 1, glutes: 0.5, adductors: 0.5, 'lower-back': 0.5 } },
  { name: 'Podciąganie nachwytem', hint: 'Najszersze grzbietu · Biceps', values: { lats: 1, biceps: 0.5, rhomboids: 0.5, 'deltoid-posterior': 0.5 } },
]

function Showcase() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % SHOWCASE.length), 3200)
    return () => clearInterval(t)
  }, [])
  const s = SHOWCASE[i]!
  return (
    <div className="relative">
      <div className="absolute inset-0 -z-10 rounded-full bg-blue-400/10 blur-3xl" />
      <div className="mx-auto w-[22rem] max-w-full">
        <BodyMap values={s.values} view="both" />
      </div>
      <div key={i} className="mt-6 animate-rise text-center">
        <div className="font-display text-2xl font-medium tracking-tight">{s.name}</div>
        <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">{s.hint}</div>
      </div>
      <div className="mt-5 flex justify-center gap-1.5">
        {SHOWCASE.map((_, n) => (
          <span key={n} className={`h-1 rounded-full transition-all duration-500 ${n === i ? 'w-8 bg-blue-400' : 'w-2 bg-slate-300 dark:bg-white/15'}`} />
        ))}
      </div>
    </div>
  )
}

/** Dwupanelowy układ ekranów logowania i rejestracji: marka + żywy pokaz sylwetki / formularz. */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-200 p-12 dark:border-white/[0.06] lg:flex">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-blue-500/[0.07] via-transparent to-transparent" />
        <Wordmark />
        <Showcase />
        <p className="max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Układaj plany dzień po dniu, zobacz które mięśnie pracują, prowadź dziennik treningowy i dziel się wynikami z trenerem.
        </p>
      </section>
      <main className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[26rem] animate-rise">
          <div className="mb-10 lg:hidden"><Wordmark /></div>
          <h1 className="font-display text-4xl font-medium tracking-tight">{title}</h1>
          <p className="mb-8 mt-2 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          {children}
          {footer && <div className="mt-8 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
