# VerseOn · scenariusze użytkownika

Stan na 2026-12-19. „Brak” oznacza brak pełnej próby oczami użytkownika na wdrożonej wersji. Próba API, lokalny Electron i emulacja urządzenia mają węższy zakres. Testujemy w odizolowanych profilach. Przy utracie połączenia sprawdzamy też powrót. Produkcji i fizycznych urządzeń nie zaliczamy na podstawie stagingu.

| Scenariusz | Kroki i wynik widoczny dla użytkownika | Nietypowy przypadek | Pokrycie i plik |
|---|---|---|---|
| Telefon na stronie | Zmień motyw i język, odśwież, otwórz Podłącz | Bezpośredni adres logowania i aplikacji, wąski ekran | Emulacja na stagingu w [wejściu](staging/entry.spec.mjs), brak fizycznego telefonu |
| Tablet i komputer | Przejdź do aplikacji bez sesji, wpisz nazwę w logowaniu | Zwęż i poszerz okno, tablet w pionie, klawiatura | [Wejście](staging/entry.spec.mjs), klawiatura tylko [lokalnie](e2e/account.spec.ts) |
| Dokumentacja i nawigacja | Otwórz instrukcję, rozdział, regulamin, politykę, wróć | Dawny adres, nieznana strona, Wstecz | [Strona na stagingu](staging/entry.spec.mjs) i [lokalnie](e2e/routes.spec.ts) |
| Konto | Zarejestruj, odbierz mail, zaloguj nazwą i adresem, wyloguj | Zajęta nazwa, złe hasło, podwójne wysłanie, przerwany widżet | [Formularze](staging/account.spec.mjs) obejmują rejestrację z rozbieżnymi hasłami, profil, wylogowanie i oba loginy. Osobno [API i skrzynka](staging/accounts.test.mjs) |
| Odzyskanie i ustawienia konta | Zresetuj hasło, zmień e-mail, potwierdź i usuń konto | Powtórny link, wygaśnięcie, odświeżenie w połowie | [Formularze](staging/account.spec.mjs) sprawdzają mail resetu, rozbieżne hasła, ponowienie linku i profil po zmianie. Zmiana adresu i usunięcie tylko przez [API i skrzynkę](staging/accounts.test.mjs) |
| Jedna sesja | Otwórz drugą kartę, potem zaloguj drugi komputer i przejmij konto | Zamknięcie karty, offline, stara sesja na telefonie | Brak, [lokalnie](e2e/account.spec.ts) |
| Kontakt i wsparcie | Wyślij zgłoszenie, odbierz numer, sprawdź dostępność wsparcia | Długi temat i treść, wyłączony dostawca, anulowanie | Brak pełnego UI, zgłoszenie panelu tworzy API |
| Pobieranie i instalacja web | Wybierz system, pobierz i sprawdź plik, na tablecie dodaj do ekranu | Nieznana architektura, brak wydania, odmowa instalacji | Brak, do wykonania z kanałem pobierania |
| Praca w aplikacji | Przeciągnij podziały, otwórz plan i historię, przypnij, zmień ustawienia, otwórz dokumenty | Małe okno, Escape, utrata sieci, ukraiński | Brak, [lokalnie](e2e/routes.spec.ts) i [widoki](e2e/web.spec.ts) |
| Przygotowanie nabożeństwa | Dodaj pieśń, werset, ogłoszenie i multimedia do planu, wyemituj na wyjścia | Usunięty plik, przełączenie monitora, długa treść | Brak, docelowy przepływ etapu C i dalszych |
| Podłącz | Wpisz kod i zeskanuj QR, steruj pilotem, sprawdź ekran | Zły kod, limit, odmowa kamery, odwołanie pary | [Staging](staging/entry.spec.mjs) obejmuje zły format, kod pilota, anulowanie, ponowienie i link ekranu po odświeżeniu. [Lokalnie](e2e/connect.spec.ts) także limity. Brak próby fizycznego QR, odbiornika i sterowania |
| Instalator i aktualizacja | Zainstaluj NSIS, DMG, deb lub uruchom AppImage, otwórz, zaktualizuj i usuń | Przerwane pobranie, uszkodzony plik, brak sieci | Brak pełnego cyklu, sprawdzono okno logowania z deb |
| Desktop i dane | Zaloguj, sprawdź ustawienia, kontakt, dokumenty, przyciski systemowe, ekrany i plan po restarcie offline | Drugie otwarcie tego samego okna, zamknięcie podczas logowania | Brak pełnej próby instalacji, [Electron](desktop/app.spec.ts) |
| LAN | Włącz serwer, sparuj drugi proces, odwołaj dostęp i zatrzymaj | Wygasły kod, monitor bez LAN, ponowne połączenie | Brak pełnego UI, [most i sieć](desktop/app.spec.ts) |
| Panel i skrzynka | Wyszukaj zgłoszenie, przeczytaj, odpowiedz z plikiem, sprawdź mail i kosz | Wykluczony adres, anulowanie, zbyt duży plik | [Panel na stagingu](staging/admin.spec.mjs), brakuje nowej wiadomości i błędów pliku |
| Panel i ustawienia | Dodaj i usuń wykluczenie, zapisz dostawców, sprawdź licznik i filtr logów | Powtórzony wzorzec, limit i awaria dostawcy | [Panel na stagingu](staging/admin.spec.mjs), brak rzeczywistej awarii |
| Powiadomienia panelu | Otwórz ustawienia, włącz, odbierz powiadomienie i otwórz zgłoszenie | Odmowa i cofnięcie zgody | [Panel](staging/admin.spec.mjs) sprawdza okno i rejestrację usługi, brak odbioru na urządzeniu |
