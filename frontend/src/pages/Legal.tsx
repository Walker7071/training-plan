import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Wordmark } from '../components/Layout'

const OPERATOR = import.meta.env.VITE_OPERATOR_NAME || '[Nazwa administratora serwisu]'
const CONTACT = import.meta.env.VITE_CONTACT_EMAIL || 'kontakt@example.com'
const UPDATED = '16 grudnia 2026'

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10 sm:py-16">
      <div className="mb-10 flex items-center justify-between">
        <Link to="/"><Wordmark /></Link>
        <Link to="/login" className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-300">Zaloguj się</Link>
      </div>
      <h1 className="font-display text-4xl font-medium tracking-tight">{title}</h1>
      <p className="mb-8 mt-2 text-sm text-slate-500">Ostatnia aktualizacja: {UPDATED}</p>
      <div className="space-y-6 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-medium [&_h2]:text-slate-900 dark:[&_h2]:text-slate-100 [&_li]:ml-5 [&_li]:list-disc [&_li]:py-0.5">
        {children}
      </div>
      <p className="mt-12 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-white/10">
        Dokument jest szablonem opracowanym na potrzeby projektu. Przed uruchomieniem produkcyjnym uzupełnij dane administratora
        (zmienne <code>VITE_OPERATOR_NAME</code> i <code>VITE_CONTACT_EMAIL</code>) i zweryfikuj treść z prawnikiem.
      </p>
    </div>
  )
}

export function Privacy() {
  return (
    <LegalShell title="Polityka prywatności">
      <section>
        <h2>1. Administrator danych</h2>
        <p>Administratorem Twoich danych osobowych jest {OPERATOR}. Kontakt w sprawach danych: <a className="text-blue-700 underline dark:text-blue-300" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      </section>
      <section>
        <h2>2. Jakie dane przetwarzamy</h2>
        <ul>
          <li>dane konta: adres e-mail, imię lub pseudonim, hasło (przechowywane wyłącznie jako skrót bcrypt), rola, daty utworzenia i akceptacji regulaminu;</li>
          <li>dane treningowe: plany, dzienniki treningowe (ciężary, powtórzenia, RPE), notatki;</li>
          <li>dane dotyczące zdrowia i sylwetki, jeśli je wprowadzisz: masa ciała, procent tkanki tłuszczowej, obwody ciała;</li>
          <li>dane techniczne: adres IP, identyfikator żądania i znaczniki czasu w logach serwera, tokeny sesji (przechowywane jako skróty).</li>
        </ul>
      </section>
      <section>
        <h2>3. Cele i podstawy prawne</h2>
        <ul>
          <li>świadczenie usługi planowania i prowadzenia dziennika treningowego – art. 6 ust. 1 lit. b RODO (umowa);</li>
          <li>dane o zdrowiu (pomiary ciała) – art. 9 ust. 2 lit. a RODO (Twoja zgoda; wprowadzenie danych jest dobrowolne i możesz je w każdej chwili usunąć);</li>
          <li>bezpieczeństwo, zapobieganie nadużyciom (limity żądań, blokada konta, dziennik dostępu) – art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes);</li>
          <li>wiadomości e-mail dotyczące konta (potwierdzenie adresu, reset hasła, zaproszenia) – art. 6 ust. 1 lit. b RODO.</li>
        </ul>
      </section>
      <section>
        <h2>4. Udostępnianie danych trenerowi</h2>
        <p>
          Trener zyskuje wgląd w Twoje plany, treningi, statystyki i pomiary <strong>wyłącznie po zaakceptowaniu przez Ciebie jego zaproszenia</strong>.
          Każdy taki dostęp jest zapisywany w dzienniku dostępu, który widzisz w ustawieniach konta. Relację możesz zakończyć w dowolnej chwili –
          dostęp wygasa natychmiast.
        </p>
      </section>
      <section>
        <h2>5. Odbiorcy danych</h2>
        <p>
          Dane mogą być powierzane dostawcom infrastruktury (hosting, baza danych, wysyłka e-mail, ewentualnie operator płatności dla trenerów
          oraz usługa monitoringu błędów) na podstawie umów powierzenia. Nie sprzedajemy danych i nie wykorzystujemy ich do reklamy.
        </p>
      </section>
      <section>
        <h2>6. Okres przechowywania</h2>
        <p>Dane przechowujemy do czasu usunięcia konta. Po usunięciu konta plany, treningi, pomiary i relacje z trenerami są trwale kasowane; kopie zapasowe wygasają w ciągu 35 dni. Logi serwera są przechowywane do 30 dni.</p>
      </section>
      <section>
        <h2>7. Twoje prawa</h2>
        <ul>
          <li>dostęp do danych i ich przenoszenie – przycisk „Pobierz moje dane” w ustawieniach konta (plik JSON);</li>
          <li>usunięcie danych – „Usuń konto” w ustawieniach konta;</li>
          <li>sprostowanie danych – edycja w aplikacji lub kontakt z administratorem;</li>
          <li>ograniczenie przetwarzania, sprzeciw oraz cofnięcie zgody – kontakt z administratorem;</li>
          <li>skarga do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl).</li>
        </ul>
      </section>
      <section>
        <h2>8. Pliki cookies i pamięć lokalna</h2>
        <p>
          Aplikacja nie używa cookies śledzących ani reklamowych. W pamięci lokalnej przeglądarki przechowujemy wyłącznie dane niezbędne do działania:
          tokeny sesji, wybrany motyw oraz – dla trybu offline – kolejkę niewysłanych serii treningowych i pamięć podręczną odpowiedzi API
          (czyszczone przy wylogowaniu).
        </p>
      </section>
    </LegalShell>
  )
}

export function Terms() {
  return (
    <LegalShell title="Regulamin">
      <section>
        <h2>1. Usługa</h2>
        <p>Training Plan to aplikacja do układania planów treningowych, prowadzenia dziennika treningowego i współpracy z trenerem. Usługodawcą jest {OPERATOR}.</p>
      </section>
      <section>
        <h2>2. Konto</h2>
        <p>Rejestrując się, podajesz prawdziwy adres e-mail i dbasz o poufność hasła. Konto jest osobiste. Możemy zablokować konto naruszające regulamin lub bezpieczeństwo serwisu.</p>
      </section>
      <section>
        <h2>3. Treści użytkowników</h2>
        <p>Ćwiczenia proponowane do katalogu podlegają moderacji. Zabronione jest zamieszczanie treści bezprawnych, wprowadzających w błąd oraz linków do szkodliwych stron. Linki do filmów instruktażowych prowadzą do serwisów zewnętrznych, za które nie odpowiadamy.</p>
      </section>
      <section>
        <h2>4. Odpowiedzialność za zdrowie</h2>
        <p><strong>Aplikacja nie jest poradą medyczną ani dietetyczną.</strong> Przed rozpoczęciem treningu skonsultuj się z lekarzem, jeśli masz przeciwwskazania. Ćwiczysz na własną odpowiedzialność.</p>
      </section>
      <section>
        <h2>5. Plan trenera</h2>
        <p>Konto trenera może być bezpłatne w ograniczonym zakresie (limit podopiecznych) lub płatne w ramach planu PRO. Płatności obsługuje zewnętrzny operator; subskrypcję można anulować w każdej chwili w portalu rozliczeń, a dostęp trwa do końca opłaconego okresu.</p>
      </section>
      <section>
        <h2>6. Usunięcie konta</h2>
        <p>Konto możesz usunąć samodzielnie w ustawieniach. Operacja jest nieodwracalna.</p>
      </section>
      <section>
        <h2>7. Zmiany regulaminu</h2>
        <p>O istotnych zmianach powiadomimy z wyprzedzeniem. Dalsze korzystanie z serwisu po wejściu zmian w życie oznacza ich akceptację.</p>
      </section>
    </LegalShell>
  )
}
