# Zasady UI · elementy uniwersalne

Jedno miejsce z zasadami wyglądu i zachowania. Kod: style w `packages/shared-styles` (README z zasadami warstw), komponenty w `packages/shared-ui`, podgląd w galerii `#/ui` aplikacji web. Decyzje: [ADR-009](decyzje/009-wyglad.md) (wygląd), [ADR-014](decyzje/014-strony-i-aplikacja-web.md) (strony i aplikacja).

## Zasady ogólne

- Wygląd tylko ze standardowych klas i komponentów. Bez własnych wariantów i bez stylów w treści HTML (CSP `style-src 'self'`): wartość z danych pokazuje element standardowy (np. `<progress>`). Wyjątek to położenie liczone na żywo (menu, podpowiedzi) ustawiane przez CSSOM, które polityka dopuszcza. Arkusz aplikacji w `@layer page` układa elementy, ale ich nie przerysowuje.
- **Nic nie jest schowane, ucięte ani przesunięte bez zamiaru** (zasada właściciela 2026-12-18). Element nie może wchodzić pod inny, wychodzić poza okno, być przycięty ani zmieniać miejsca przez brak miejsca. Gdy tak się dzieje, układ przebudowujemy. Gdy dzieje się to tylko przy zbyt małym oknie, blokujemy widok (`WindowGuard`). Zrzuty sprawdzamy także pod tym kątem.
- **Żaden ekran nie wygląda na pusty** (zasada właściciela 2026-12-21). Ekran z jednym polem albo krótką listą na dużej pustej powierzchni (np. dziś strona „Podłącz”) trzeba poprawić: wyśrodkowana karta o dopasowanej szerokości, nagłówek z ikoną i jednym zdaniem, co tu się robi, kroki albo podpowiedź, co dalej, a przy braku danych `EmptyState` z czynnością. Każdy nowy ekran sprawdzamy na zrzucie na komputerze i telefonie pod tym kątem; znalezione ubogie ekrany trafiają na listę poprawek.
- **Rozdzielniki od krawędzi do krawędzi** (zasada właściciela 2026-12-18). Każda linia rozdzielająca (pod paskiem, nad stopką, pod nagłówkiem okna, nad przyciskami okna, między kolumnami, pod przełącznikiem dokumentów) sięga krawędzi okna albo kolumny, bez marginesów; pionowa dochodzi do linii poziomej.
- **Okno w przeglądarce a okno systemowe.** Okno w przeglądarce (`Modal`) ma trzy pasy: nagłówek z tytułem i X, treść, przyciski; pasy rozdziela linia. Natywne okno desktopu nie ma naszego nagłówka (górą jest pasek okna z tytułem), przyciski stoją w stopce przyklejonej do dołu za linią. Arkusz na telefonie: tytuł i przyciski w górnym pasku, pod nim linia.
- **Pasek nad kolumnami: po lewej kolumna, po prawej reszta** (zasada właściciela 2026-12-18). W każdej części paska po lewej stoją kontrolki tego, co pokazuje kolumna pod nią (Plan i Historia, cztery tryby, Widoki), po prawej pozostałe (zwijanie kolumny, Biblioteka, „Pobierz”, potem kontakt, dokumenty i ustawienia w samym rogu). Grupy oddziela odstęp. Bez znaku VerseOn i bez znaczka „Przeglądarka” (nazwa jest w tytule okna i karty; w desktopie zostaje znaczek kanału).
- **Animacje.** Zmiana ikony przycisku (np. na X) z krótkim obrotem, treść po przełączeniu trybu albo Plan/Historia wchodzi łagodnie, przejście kolumna ↔ zasłonka przez View Transitions (kolumny i części paska razem). Przy ograniczeniu ruchu w systemie bez animacji.
- **Każdy przycisk ma jedno miejsce.** Ta sama czynność nie powtarza się na jednym ekranie (np. „Przejdź do aplikacji” tylko na pasku górnym komputera i tabletu).
- **Strefa bez logowania używa stron, aplikacja tylko okien.** Strona główna, instrukcja, polityka, regulamin i 404 to strony z adresem. W aplikacji wszystko poza przestrzenią roboczą otwiera się w oknie (w desktopie w natywnym oknie).
- Teksty tylko z `@verseon/i18n` w trzech językach. Marka zawsze „VerseOn” (komponent `Brand`).
- Każdą zmianę wyglądu sprawdzamy na zrzutach (`npm run screens -- --scenes=… --lang=all`, komputer i telefon) przed commitem. Nowy widok albo okno to nowa scena w `tests/screens/scenes.ts`.

## Paski

| Element | Kiedy | Jak |
|---|---|---|
| Pasek strony (`.topbar`) | Strony bez logowania | Znak (link do strony głównej), „Wstecz” obok znaku, gdy strona ma powrót (`?ret=`), po prawej „Podłącz” (ikona `qr-code`, poza samą stroną „Podłącz”), instrukcja, motyw i język jako ikony, a „Przejdź do aplikacji” najdalej po prawej tylko na komputerze i tablecie. Na telefonie napisy przycisków (`.btn-label`) chowają się do ikon, pasek ma jeden wiersz |
| Rogi stron kont (`.auth-corner`) | Logowanie, reset, potwierdzenie, konto | Lewy róg: „Strona główna” albo powrót do aplikacji. Prawy róg: „?”, motyw, język |
| Pasek aplikacji (`.app-topbar`, `.ws-bar`) | Przestrzeń robocza | Podzielony jak kolumny pod nim (uwaga właściciela 2026-12-18): części paska mają szerokości kolumn, rozdzielniki kolumn przechodzą przez pasek do górnej krawędzi i da się je chwycić także w pasku. Każda część osobno przechodzi na same ikony z podpowiedziami (`data-compact` na części), gdy pełne napisy się nie mieszczą; kolumna nie zwęzi się poniżej szerokości swojej części paska w wersji z ikonami. Każda kontrolka paska ma ikonę i `title`. Trzy części: Plan/Historia | zwijanie kolumny; cztery tryby | Biblioteka; Widoki | „Pobierz” (tylko web), „Kontakt” (koperta), „?” (dokumenty), ustawienia w rogu. W desktopie to pasek tytułu okna (miejsce na przyciski okna w części skrajnej) |
| Pasek panelu admina (`.admin-bar`) | Panel admina | Jak pasek aplikacji: znak, „Panel admina” i środowisko; zakładki jako przyciski (`ToggleGroup` z ikonami) na środku; motyw i „Wyloguj” po prawej. Treść na całą szerokość okna, bez karty |

## Przyciski i kontrolki

| Element | Kiedy | Jak |
|---|---|---|
| `Button` / `.btn` | Każda czynność | Ikona i napis: `<Icon/><span>napis</span>` (odstęp daje styl). Warianty: `gold` (główna czynność ekranu, jedna), `danger` (usuwanie), `plain` (w tekście). Rozmiary `sm`, `xs`. `busy` w trakcie zapisu |
| `.btn.icon` | Przycisk z samą ikoną | Zawsze `aria-label` i `title` |
| `Menu` | Kilka czynności pod jednym przyciskiem | Np. „Pobierz”: aplikacja web, wersja dla systemu, inne systemy. Ta sama lista (`MenuList`) co menu kontekstowe |
| `ActionButton` | Przycisk czynności z rejestru akcji | Ikona, podpowiedź z nazwą, skrótem i opisem albo powodem niedostępności; niedostępny ma `aria-disabled` |
| `Select` | Wybór jednej wartości z listy | `iconOnly` na pasku górnym (motyw, język) |
| `ToggleGroup` | 2–5 wzajemnie wykluczających się opcji widocznych naraz | Np. Plan/Historia, status zgłoszeń. Ta sama wysokość i czcionka co pojedynczy przycisk (`--ctl-h`) |
| `Tabs`, `TabsCard`, `tabFromUrl` | Przełączanie sekcji jednego ekranu | Zakładka w adresie (`param`), np. panel admina |
| `Field`, `.inp` | Pole formularza | Etykieta, podpowiedź i błąd powiązane przez `aria` |
| `.inp.code` | Krótki kod do wpisania (strona „Podłącz”) | Duże cyfry o stałej szerokości, wyśrodkowane; `inputMode="numeric"` |
| `SearchField` | Filtrowanie listy | X czyści, Escape czyści |
| `FileDrop` | Dodawanie plików (załączniki, później import pieśni, mediów, Biblii) | Okno wyboru plików otwiera system (jak przyciski okna: nie zastępujemy go), wokół wszystko nasze: przycisk „Dodaj plik”, pole do upuszczenia ze złotą ramką przy przeciąganiu (`data-drop`), lista z nazwą, rozmiarem i X, limit plików. Nigdy surowe `input type=file` |
| `NumberField` | Liczba w granicach (limity, minuty) | Przyciski − i + po bokach (przytrzymanie powtarza), strzałki o krok, PageUp/PageDown o 10 kroków, Home/End do granic. Wpisuje się same cyfry, wartość spoza granic wraca do najbliższej. Zamiast `input type=number`, którego natywne strzałki są ukryte |
| `Checkbox` | Włącz/wyłącz z opisem | |
| `EmptyState` | Pusta lista albo widok w przygotowaniu | |
| `OutputCard` (`.output-list`) | Karta wyjścia w kolumnie „Wyjścia” (ADR-016), web i desktop | Nazwa, transporty (ikony `cable`, `lan`, `globe`), stan jako `.tag` (sprzężone, zamrożone, niezależne, wyczernione, rozłączone), podglądy „Teraz” i „Następnie” 16:9. W kolumnie są tylko wyjścia przypięte (pinezka): cztery karty dzielą wysokość (`--output-card-h`) bez przewijania, dalsze przypięte przewijaniem listy; za niska karta pokazuje sam „Teraz”. Galeria: zakładka „Wyjścia” |
| Pinezka wyjścia | Przy każdym wyjściu w module Widoki i na każdej karcie w kolumnie „Wyjścia” (zasada właściciela 2026-12-21, ADR-016) | Przełącznik z ikoną pinezki (`aria-pressed`, podpowiedź „Przypnij do kolumny” / „Odepnij”) mówi, czy wyjście jest przypięte, czyli widoczne w kolumnie. Przypięcie decyduje tylko o miejscu w kolumnie: nie włącza, nie podłącza i nie wyłącza wyjścia. Wyświetlanie działa na wyjście tak samo, przypięte czy nie. Połączenie (odbiornik podłączony albo rozłączony, stan na karcie) to osobna rzecz i ma własne oznaczenie |

## Okna i warstwy

| Element | Kiedy | Jak |
|---|---|---|
| `Modal` | Każde okno w aplikacji i na stronie | X i Escape zamykają, fokus w oknie. Szerokości: domyślna, `.modal--medium`, `.modal--narrow`, `size="doc"` dla dokumentów. `sheet`: na telefonie arkusz od dołu z przyciskami u góry |
| `DialogProvider`, `useDialogs` | Potwierdzenie albo informacja wywołana z kodu | `await confirm({...})` |
| `ToastProvider`, `useToast` | Krótki wynik czynności, gdy efektu nie widać na ekranie | Karta z ikoną rodzaju: `ok` (domyślny, udało się), `info`, `error`. W prawym dolnym rogu (decyzja właściciela 2026-12-21), na wąskim ekranie na dole na całą szerokość. Zwykły znika po 3 s (najechanie wstrzymuje), błąd zostaje do zamknięcia X |
| `Drawer` | Panel z boku nad treścią | Kolumna planu w trybie zasłonki: wysuwa się z lewej pod paskiem (`side="left" below`), pasek zostaje klikalny, Plan/Historia są w środku zasłonki tylko w tym trybie. Pasek: na szerokim oknie jeden przycisk trybu w stałym miejscu (wciśnięty: kolumna przypięta; inaczej zasłonka); w trybie zasłonki dodatkowo przycisk wysuń/schowaj (X przy wysuniętej). Wąskie okno to zawsze zasłonka, bez przycisku trybu |
| `Splitter`, `useStoredWidth` | Rozdzielnik kolumn | Między kolumnami aplikacji i skrzynki panelu: linia 1 px od paska do dołu okna, chwyt szerszy od linii, przeciąganie i klawiatura (strzałki, Home, End) w granicach kolumny, dwuklik przywraca szerokość domyślną; szerokość zapamiętana w przeglądarce. Kolumny płaskie, bez ramek i odstępów między nimi |
| `useFitBar` | Pasek górny bez kolumn | Pasek w trzech częściach zawsze się mieści: gdy pełne napisy nie wchodzą, same ikony z podpowiedziami (`data-compact`). Panel admina; aplikacja mierzy każdą część osobno |
| `.drawer` (szuflada układu) | Spis lub panel, który na wąskim ekranie się chowa | Na komputerze stoi w układzie, ≤ 980 px wysuwa się z lewej |
| `TooltipLayer` | Każda podpowiedź (aplikacja, strony, panel admina) | Raz na aplikację, przejmuje `title`, więc dymków przeglądarki nie ma. Trzy odmiany niżej |
| `ContextMenuLayer` | Menu kontekstowe w całym systemie | Raz na aplikację, obok `TooltipLayer` w `ToastProvider`. Zasady niżej |
| `.qr-scan` | Skaner kodu QR na telefonie i tablecie (strona „Podłącz”) | Obraz z aparatu na całym ekranie, X w rogu (`.qr-scan-close`) w strefie bezpiecznej |
| Okna natywne (desktop) | Ustawienia, dokumenty (instrukcja, polityka, regulamin), kontakt, logowanie (małe okno z widokiem CAPTCHA pod formularzem, ADR-018) | `bridge.openWindow(rodzaj)`: osobne okno systemu z jego przyciskami i X, nasz tytuł na pasku; ta sama treść co `Modal` w web. Krótkie potwierdzenia (`useDialogs`) zostają oknami w oknie, jak systemowe arkusze potwierdzeń |

## Czynności, skróty, menu kontekstowe i podpowiedzi (wymóg)

Zasada właściciela 2026-12-21, wzorzec BaseExplorera Familijnej (`eeb2337f`, `web/bases/explorer/js`). Obowiązuje każdy nowy ekran: prawie wszystko da się zrobić z klawiatury, a każdej czynności klawiaturowej poza pisaniem odpowiada przycisk.

- **Rejestr akcji (`Action`, `@verseon/shared-ui`).** Każdą czynność ekranu zapisujemy raz: `id`, `label`, `icon`, `shortcut`, `menu` (cele menu kontekstowego), `group`, `visible`, `enabled` (true albo klucz powodu), `run`. Przycisk (`ActionButton`), pozycja menu (`actionMenuItems`), skrót (`useActionShortcuts`) i podpowiedź czytają z tego wpisu. Nie wolno dodać skrótu bez przycisku ani przycisku bez wpisu w rejestrze, gdy czynność ma skrót.
- **Skróty** po fizycznym klawiszu (`e.code`): ⌘ na Macu, Ctrl na Windows i Linuksie; zapis `formatShortcut` („Ctrl+Shift+N”, „⌘⇧N”). Milkną przy pisaniu w polu, w otwartym menu i przy otwartym oknie; przytrzymany klawisz nie powtarza czynności. Niedostępna czynność ze skrótu nic nie robi.
- **Menu kontekstowe** (`useContextMenu`, `ContextMenuLayer`). Natywnego menu przeglądarki i Electrona nie pokazujemy. Otwierają je: prawy przycisk (macOS: też Ctrl+klik), klawisz Menu i Shift+F10 (przy elemencie z fokusem, fokus od razu na pierwszej pozycji i wraca po Escape), przytrzymanie palcem 0,5 s (ruch ponad 10 px anuluje). Na komputerze menu stoi przy kursorze i zawsze mieści się w oknie; w układzie arkuszy (`data-sheet`: dotyk, wąskie okno) wysuwa się od dołu z uchwytem jak okna. Pozycje: grupy z linią między nimi, skrót z prawej (na dotyku ukryty), niedostępne szare z powodem w podpowiedzi, „danger” na czerwono na końcu. Prawy klik na niezaznaczonym wierszu najpierw go zaznacza. W miejscu bez pozycji menu nie ma. Pozycje domyślne: pole tekstowe (Wytnij, Kopiuj, Wklej, Zaznacz wszystko; na dotyku oraz w polach bez API zaznaczenia, czyli `email` i `number`, zostaje systemowe menu edycji), zaznaczony tekst (Kopiuj), link (Otwórz, Kopiuj link). Shift + prawy przycisk zostawia menu przeglądarki (tłumacz, narzędzia dewelopera). Każda pozycja menu musi mieć też przycisk albo skrót poza menu.
- **Podpowiedzi** w trzech spójnych odmianach z jednej warstwy: sama nazwa (`title` albo `data-tooltip`), nazwa ze skrótem (`data-tooltip-kbd`, klawisz z prawej), nazwa z opisem w drugiej linii (`data-tooltip-desc`, także powód niedostępności). Przycisk z samą ikoną zawsze ma podpowiedź; czynność ze skrótem zawsze go w niej pokazuje.

- **Menu aplikacji desktopu** ([ADR-009](decyzje/009-wyglad.md)) czyta z tego samego rejestru (`appMenu`). Uzupełniamy je na bieżąco: nowa czynność z modułu trafia do rejestru, paska i menu w jednej zmianie.
- **Natywne w desktopie są tylko przyciski okna** (zamknij, zwiń, powiększ). Wszystko inne rysujemy sami, tak samo w web i desktopie.
- **Pisownia tylko w długich tekstach.** `<html spellcheck="false">` wyłącza czerwone podkreślenia w krótkich polach (szukanie, nazwy, kody). Długie teksty (edytor pieśni, ogłoszenia, kontakt, wiadomości panelu) mają `spellCheck`. W web podpowiedzi poprawek daje tylko menu przeglądarki (Shift + prawy przycisk). W desktopie słowniki systemu (macOS, Windows: pl, en, uk; Linux bez pisowni, bo słowniki pobierałby z sieci), a podpowiedzi i „Dodaj do słownika” są na górze naszego menu kontekstowego (`ContextMenuLayer spell`).
- **Okno błędu startu** (desktop, `apps/desktop/src/startup-error.ts`): gdy aplikacja nie może otworzyć danych, pokazuje własne małe okno bez paczki interfejsu i bez skryptów: znak VerseOn, opis w języku systemu (pl, en, uk), szczegóły do rozwinięcia, „Pokaż folder danych”, „Zamknij”, „Spróbuj ponownie”. Barwy motywu według systemu. Systemowe okienko tylko wtedy, gdy nie da się otworzyć nawet tego okna.
- **Okno w motywie interfejsu.** Każde okno desktopu zgłasza swój motyw (`bridge.setTheme`): tło okna i nakładka przycisków okna w Windows i Linuksie mają barwy `--bg` i `--text` motywu, a wybór użytkownika (auto, ciemny, jasny) obowiązuje też elementy systemu. Nowe okna startują w ostatnim motywie.
- **Dotyk: napisy interfejsu bez zaznaczania, pola bez powiększania.** W aplikacji i panelu przytrzymanie palcem na nagłówku, etykiecie czy wierszu listy nie zaznacza tekstu z lupą i dymkiem systemu. Zaznaczać można treść: pola, `.doc-body` i `.selectable` (słowa pieśni, wersety). Na dotyku pola mają tekst co najmniej 16 px, bo iPhone powiększa stronę przy dotknięciu mniejszego.
- **Powiadomienia systemu tylko w desktopie i tylko przy schowanym oknie** (`notifyOperator` w `apps/web/src/notify.ts`, `bridge.notify`). Ważne dla prowadzącego zdarzenie (odłączony ekran, pilot) idzie jako powiadomienie systemu, gdy okno jest schowane, zwinięte albo w tle; kliknięcie przywraca okno. Gdy okno jest na wierzchu i w web zawsze nasz dymek. W web bez powiadomień przeglądarki (wymagają zgody).
- **Bez gumowego przewijania.** Aplikacja, panel admina i desktop nie odbijają całej strony (Mac, iPhone) i nie odświeżają się pociągnięciem w dół (Android): `overscroll-behavior: none` na korzeniu. Przewijane listy, panele i okna mają `overscroll-behavior: contain`: własne odbicie bez przewijania tego, co pod nimi. Strony z dokumentami zostają przy zachowaniu przeglądarki.
- **Paski przewijania** w barwach motywu: w Chrome, Safari i Electronie przez `::-webkit-scrollbar` (zaokrąglony suwak), w Firefoksie przez `scrollbar-color` i `scrollbar-width: thin` (tylko tam, bo w Chrome wyłączyłoby to zaokrąglenie).
- **Bez natywnego przeciągania.** Linków i obrazków nie da się przeciągnąć (brak półprzezroczystej kopii, nic nie wychodzi z aplikacji), a plik lub link upuszczony na okno nie zmienia strony. Pilnuje tego `ContextMenuLayer` (`useNoNativeDrag`). Własne przeciąganie oznacza element `draggable="true"`, a miejsce upuszczania `data-drop`, i rysuje własny podgląd. W polach tekstowych przeciąganie zaznaczonego tekstu działa.

Pokaz i testy: zakładka „Menu i skróty” w galerii `#/ui`, `tests/e2e/ui.spec.ts`, menu aplikacji w `tests/desktop/app.spec.ts`.

## Dokumenty

`DocLayout` (style `.doc-*`) dla instrukcji, polityki i regulaminu, na stronie i w oknie (`Modal size="doc"`, w desktopie natywne okno). Nad spisem przełącznik „Instrukcja · Prywatność · Regulamin” (`ToggleGroup` z ikonami): jedyne miejsce polityki i regulaminu. Spis rozdziałów z boku z linią do końca strony, jeden rozdział naraz, karty „Poprzedni / Następny”. Na wąskim ekranie spis jest szufladą z paskiem „Spis treści”, a przełącznik zostaje widoczny nad nim. Na stronie rozdział jest w adresie (`?ch=`). „?” otwiera rozdział dla bieżącego miejsca (pole `manual` w mapie stron `packages/core/src/nav.ts`). Miejsca: „Instrukcja” na pasku strony, „?” na pasku aplikacji i w rogu stron kont.

## Stopka

`SiteFooter` (`.footer`) na stronach bez logowania i na stronach kont przed zalogowaniem: tekst i tylko „Kontakt”. Stoi na dole każdej krótkiej strony (korzeń `#root` przedłuża kolumnę `body`). Aplikacja nie ma stopki.

## Urządzenia

- **Blokady (`WindowGuard`, `BlockingScreen`).** Logowanie, konto, aplikacja i panel admina działają tylko na komputerze albo dużym tablecie. Na telefonie, przy za małym oknie albo po obrocie pojawia się pełnoekranowa blokada z „Wróć”. Blokada może mieć dodatkowe przyciski (`WindowGuard actions`) tylko dla czynności przydatnych na telefonie: panel admina ma tam „Powiadomienia”, które zastępują blokadę oknem od dołu do zamknięcia. Na telefonie działają strona główna, 404, instrukcja, polityka, regulamin i strona „Podłącz urządzenie” (`/xx/connect/`, ADR-017: ekrany i piloty kodem, linkiem albo QR).
- **Strefy bezpieczne.** Strony mają `viewport-fit=cover`. Pasek, stopka, okna i szuflady biorą odstępy z `env(safe-area-inset-*)` przez `--page-pad-left`, `--page-pad-right` i `--safe-bottom`. Nowy element przy krawędzi ekranu używa tych zmiennych.
- **Klawiatura ekranowa.** Zasłania stronę, nie zmienia układu (`interactive-widget=resizes-visual`). Aktywne pole przesuwa się 12 px nad klawiaturę tylko wtedy, gdy byłoby zasłonięte (`installKeyboard`, `--keyboard-h`, `data-keyboard`).
- Atrybuty `<html>` dla stylów: `data-device`, `data-input`, `data-compact`, `data-sheet`, `data-keyboard` (`useDeviceAttributes`).

## Wsparcie

`SupportButton` („Postaw kawę”, ikona `coffee`): karta „Wesprzyj VerseOn” na końcu strony głównej i sekcja „Wesprzyj” w Ustawieniach aplikacji. Nieaktywny do czasu profilu wsparcia.

## Motyw, język, znak

- `ThemeSwitcher`, `LangSwitcher`: dla niezalogowanych same ikony na pasku, po zalogowaniu w ustawieniach.
- `Brand`: znak słowny „VerseOn”. `Icon`: ikony z `packages/shared-styles/icons` (spis w `icons.json`), `animated` dla ikon z ruchomymi częściami.
