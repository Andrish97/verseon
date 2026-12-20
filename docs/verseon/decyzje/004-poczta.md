# ADR-004 · Poczta transakcyjna z limitami

**Decyzja właściciela z 19 grudnia, doprecyzowana 20 grudnia 2026.** VerseOn wysyła rzeczywistą pocztę transakcyjną z ograniczeniami. Zoho ZeptoMail jest głównym dostawcą. Brevo przejmuje wysyłkę po błędzie lub wyczerpaniu limitu. Zastępuje to wcześniejszą decyzję o jednym dostawcy.

**Limity.** Migracje 0002 i 0010 określają 1000 prób dziennie dla ZeptoMail i 300 dla Brevo. Każda próba zużywa limit, również po błędzie. Dla potwierdzenia rejestracji, resetu hasła i zmiany adresu domyślny odstęp wynosi godzinę osobno dla adresu i rodzaju wiadomości. Panel administratora pozwala zmieniać ustawienia.

**Kontrola.** Testy na stagingu korzystają z lokalnej skrzynki. Właściciel zezwala na ograniczone próby dostawców na skrzynkę VerseOn. Po jednej wiadomości na sprawdzanego dostawcę, kolejne tylko w razie potrzeby. Po potwierdzeniu działania obu dostawców wracamy do atrap. Bez cyklicznej wysyłki. Sprawdzenie konfiguracji nie potwierdza doręczenia.
