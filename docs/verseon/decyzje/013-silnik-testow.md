# ADR-013 · Silnik testów osobno od silnika wdrażania

Data 2026-12-17 · Status: **Przyjęta** (polecenie właściciela z 2026-12-17) · Decyduje: właściciel · VO-022 · powiązane: [ADR-003](003-srodowiska.md), [ADR-005](005-wydanie.md)

## Problem i ograniczenia
Wdrożenie aplikacji web i panelu admina robiło po drodze próby, a workflow „API stagingu” przy każdym przebiegu wgrywał panel z main i uruchamiał wszystkie testy. Testy i wdrożenia były splecione: każde wdrożenie testowało, a każdy test wdrażał. Publiczne CI uruchamiało cały zestaw, także dla samej dokumentacji, i powtarzało go po przewinięciu main na commit sprawdzony już na gałęzi.

## Opcje i podstawa wyboru
Wzorzec z poprzedniego projektu: osobny, ręcznie uruchamiany workflow testów z wyborem pojedynczych plików oraz osobny workflow wdrożenia, który tylko buduje, wdraża i sprawdza wersję. Zrzuty zmienionych scen wybierał graf zależności plików. Przyjmujemy tę zasadę bez rozbudowy: wybór zestawów według ścieżek zamiast grafu, a wynik testów zapisany przy commicie.

## Decyzja i skutki
- **Publiczne CI** zawsze sprawdza dokumentację. Zestawy `web`, `db` i `desktop` uruchamia tylko wtedy, gdy zmiana ich dotyczy (`tests/changes.mjs`). Commit z udanym CI na innej gałęzi nie jest testowany ponownie.
- **Testy stagingu** to osobny prywatny workflow „VerseOn · testy stagingu”. Zestawy `api`, `konta`, `panel` i `strona` wybiera automatycznie według zmian od ostatniego udanego przebiegu w obu repozytoriach albo ręcznie. Testy nie wdrażają. Panel i strona testują wersję, która działa na stagingu. Udany przebieg zostawia wynik `testy-<sha>` na 30 dni.
- **Wdrożenie** nie testuje. Staging wymaga zielonego CI commita. Produkcja wymaga też wyniku testów stagingu dla tego commita i nie powtarza tych testów. Po wdrożeniu sprawdzana jest tylko wersja.
- **Koszt:** produkcja wymaga przebiegu testów po wdrożeniu stagingu, także gdy nic istotnego się nie zmieniło. Taki przebieg trwa kilkadziesiąt sekund, bo nie startuje stosu.

## Weryfikacja i powrót do tematu
Test jednostkowy `tests/changes.test.mjs` sprawdza wybór zestawów. Przebieg testów stagingu z `auto` po zmianie samej dokumentacji nie uruchamia stosu. Produkcja bez wyniku testów odmawia. Do tematu wracamy, gdy wybór według ścieżek zacznie pomijać realne zależności.

## VO-022 · oddzielenie testów kont od logowania desktopu

Logowanie desktopu wymaga publicznego API stagingu. Testy funkcji korzystają z osobnej ścieżki za Access, aby publiczny klient nie mógł użyć testowego tokenu Turnstile. Poświadczenia przebiegu wysyłamy tylko do tras CI i skrzynki.

## 2026-12-19 · scenariusze użytkownika

Katalog (`tests/scenariusze.md`) wskazuje również brakujące próby. Kontrolę HTTP strony uzupełnia projekt Playwright „strona” z widocznymi krokami użytkownika. Próby wejścia nie wysyłają formularzy. Projekt „panel” zachowuje osobną konfigurację. Wynik emulacji nie zastępuje instalacji na urządzeniu.

## 2026-12-19 · próby poczty

Próba wymaga potwierdzenia nadania i odbioru tej samej wiadomości. Każdy aktywny dostawca jest sprawdzany oddzielnie. Przejście do zapasowego mogłoby zamaskować awarię. Próby podlegają zwykłym limitom i nie wywołują powiadomień panelu. Wiadomość o podobnym temacie bez pasującego identyfikatora pozostaje zwykłym mailem.

### Zależności prób strony

Próba strony „Podłącz” obejmuje funkcję rozstrzygającą kod, więc wybór samej strony wymaga uruchomienia stosu stagingu. W drugą stronę zmiana funkcji rozstrzygającej kod wymaga ponownego sprawdzenia strony. Potwierdzenie typu urządzenia nie jest dowodem działania transmisji obrazu ani sterowania. Przy przekierowaniach na chronionej stronie poświadczenia pozostają ograniczone do zweryfikowanego hosta.

### 2026-12-19 · Formularze konta

Test rejestracji i logowania korzysta z widocznych etykiet oraz z danych profilu po wejściu. Klucz testowy Turnstile jest ustawiany przez Playwright poza kodem aplikacji. Uprawnienie do każdej z trzech czynności zużywa proces testu. Access ogranicza dostęp do przebiegu, osobna jednorazowa autoryzacja po stronie serwera pozostaje do wykonania. Zrzuty, wideo i ślady dla tego scenariusza są wyłączone.

### Odzyskanie hasła

Między logowaniem nazwą i adresem test prosi o reset dla tego samego konta CI. Proces testu dopuszcza jedno takie żądanie z testowym tokenem. Czyta wiadomość ze skrzynki stagingu, sprawdza temat, treść, domenę, ścieżkę i typ linku. Weryfikację linku i zapis hasła wykonuje strona. Lokalnie jednorazowość i zmianę hasła symuluje atrapa.

Zmiana scenariusza formularzy konta lub wspólnej konfiguracji strony uruchamia zestaw `strona` w trybie `auto`. Sam artefakt bez wykonania scenariusza nie potwierdza działania formularzy.
