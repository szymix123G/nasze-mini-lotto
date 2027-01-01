# Nasze Mini Lotto — wersja na GitHub Pages

Wspólna aplikacja do gry w Mini Lotto we dwoje: budżet, kupony, trafienia, wygrane i historia lat 2020–2027.

- **Wspólne dane** (ustawienia, wpłaty, kupony, ręcznie wpisane wyniki) są w **Firebase Firestore** na darmowym planie Spark. Logowanie odbywa się nazwą użytkownika i hasłem. Hasła trzyma Firebase Authentication w postaci zaszyfrowanej (hash), nie w zwykłej tabeli.
- **Wyniki losowań** co wieczór dopisuje automat **GitHub Actions** do pliku `wyniki-biezace.json`. Działa to nawet wtedy, gdy nikt nie otworzy strony.

## Co jest w paczce

| Plik | Do czego |
|---|---|
| `index.html` | cała aplikacja |
| `config.js` | konfiguracja Firebase i nazwy użytkowników, które **uzupełniasz** |
| `firestore.rules` | reguły dostępu: tylko Wasze dwa konta |
| `wyniki-2020.json` … `wyniki-2026.json` | baza losowań do historii lat 2020–2026 |
| `wyniki-biezace.json` | wyniki od 31.12.2026, dopisywane przez automat (na start pusty) |
| `scripts/pobierz-wyniki.mjs` | skrypt automatu, który pobiera liczby i kwoty wygranych |
| `.github/workflows/wyniki.yml` | harmonogram automatu: co wieczór po losowaniu i raz rano |

## 1. Firebase (ok. 10 minut)

1. Wejdź na https://console.firebase.google.com i kliknij **Dodaj projekt**. Wystarczy plan Spark, bez karty i bez Blaze.
2. **Ustawienia projektu → Twoje aplikacje → ikona `</>` (Web)**. Nadaj nazwę i skopiuj obiekt `firebaseConfig` do pliku **`config.js`** w miejsce przykładowych wartości.
3. **Authentication → Sign-in method → E-mail/hasło → Włącz.** To ta sama metoda, co przy logowaniu nazwą użytkownika: aplikacja zamienia nazwę na techniczny adres w stylu `damian@nasze-mini-lotto.local`, którego nikt nie wpisuje i na który nic nie przychodzi.
4. **Firestore Database → Utwórz bazę**: tryb produkcyjny, region np. `europe-central2` (Warszawa).
5. **Firestore Database → Reguły**: wklej zawartość `firestore.rules` i kliknij **Opublikuj**.
6. Konta to **`admin`** (zarządza kontami) oraz gracze **`damian`** i **`czak`**. Jeśli chcesz inne nazwy, zmień je w `config.js` (`admin`, `uzytkownicy`) i w `firestore.rules`, w obu miejscach tak samo.

## 2. GitHub

1. Utwórz nowe repozytorium, np. `nasze-mini-lotto`. Darmowe GitHub Pages wymaga repozytorium **publicznego**. W repozytorium nie ma żadnych Waszych danych, tylko kod i publiczne wyniki losowań.
2. Wgraj **wszystkie pliki z paczki, razem z folderem `.github`**. Przez stronę: **Add file → Upload files** i przeciągnij całą zawartość folderu. Jeśli folder `.github` się nie wgra, utwórz plik ręcznie przez **Add file → Create new file**, wpisz nazwę `.github/workflows/wyniki.yml` i wklej jego treść.
3. **Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save.**
4. **Settings → Actions → General → Workflow permissions → Read and write permissions → Save.** Bez tego automat nie zapisze wyników.
5. **Actions → „Wyniki Mini Lotto” → Run workflow**, żeby sprawdzić automat od razu. W logu powinny być linie z ✓ i liczbami.

Po minucie lub dwóch strona będzie pod adresem `https://TWOJA-NAZWA.github.io/nasze-mini-lotto/`.

## 3. Pierwsze uruchomienie

- **Od razu po włączeniu strony** admin wchodzi pod adres strony z dopiskiem **`#admin-start`** (np. `https://szymix123g.github.io/nasze-mini-lotto/#admin-start`), klika **„Pierwsze uruchomienie (admin): ustaw hasło”** i wymyśla hasło. Robi się to tylko raz. Pod zwykłym adresem ten przycisk jest ukryty.
- Admin wchodzi w **Ustawienia → Konta graczy** i nadaje pierwsze hasła kontom `damian` i `czak`. Przekazuje je osobiście, nie przez czat.
- Każdy po zalogowaniu może zmienić swoje hasło w **Ustawienia → Moje hasło**.
- Zapomniane hasło gracza: **Firebase → Authentication → Users**, usuń to konto, a admin utworzy je ponownie w aplikacji. Wspólne dane zostają nietknięte.
- Dane z wersji w Claude **nie przenoszą się same**. W **Ustawieniach** wpisz imiona i Wasze 2 zakłady, a w **Budżecie** dotychczasowe wpłaty. Kupon na kolejne 10 losowań doda się sam, bo opcja „Gramy codziennie” jest włączona.

## Jak działa automat z wynikami

- Uruchamia się codziennie po losowaniu (ok. 22:40 i 23:40, latem godzinę później) i jeszcze raz rano jako poprawka. GitHub potrafi uruchomić harmonogram z opóźnieniem nawet kilkudziesięciu minut.
- Pobiera liczby i kwoty wygranych za 3, 4 i 5 trafień ze strony pewniaki.pl. Jeśli przez kilka dni nic nie zapisał, przy następnym uruchomieniu nadrobi zaległości.
- Aplikacja wczytuje plik przy otwarciu i co 10 minut. Przycisk **„Odśwież wyniki”** wczytuje go od razu.
- Ręcznie wpisany wynik (przycisk **Wpisz/Popraw**) ma pierwszeństwo przed automatem.
- Jeśli w logu Actions pojawi się ✗ (np. strona z wynikami zmieni wygląd), wpisujcie wyniki ręcznie i dajcie znać, żeby poprawić skrypt.
- GitHub wstrzymuje harmonogram w repozytorium, w którym przez 60 dni nie było aktywności. Wtedy w zakładce **Actions** wystarczy kliknąć **Enable workflow**.

## Ważne

- Plik `config.js` z danymi Firebase może być publiczny, bo dostęp chronią reguły z `firestore.rules`. Tylko Wasze dwa konta mogą odczytywać i zapisywać dane. Nazwę konta zajmuje na stałe pierwsze ustawienie hasła, dlatego admin powinien od razu ustawić swoje hasło i utworzyć konta graczy.
- Historia lat 2020–2026 to symulacja Waszych obecnych liczb. Rok 2027 jest liczony z prawdziwych losowań.

## Powiadomienia push

Po każdym losowaniu automat na GitHubie wysyła na telefony:
- **wynik:** „Wygrana w Mini Lotto!” z kwotą albo „bez wygranej” z liczbą trafień każdego zakładu,
- **kwotę wygranej**, jeśli przy pierwszym powiadomieniu nie była jeszcze znana,
- **„Kończą się środki”**, gdy na kolejny kupon brakuje pieniędzy, a na obecnym zostało 3 losowania lub mniej (albo budżet jest na minusie). Przychodzi najwyżej raz dziennie.

Automat sam dopisuje też kolejny kupon, gdy włączone jest „Gramy codziennie”, nawet jeśli nikt nie otworzy aplikacji.

**Jednorazowa konfiguracja:**
1. **Klucz publiczny:** Firebase → ⚙️ **Project settings → Cloud Messaging → Web Push certificates → Generate key pair**. Skopiuj klucz (długi ciąg znaków) do `config.js` w pole `vapidKey`. Nie jest tajny.
2. **Klucz serwisowy (tajny):** Firebase → ⚙️ **Project settings → Service accounts → Generate new private key**. Pobierze się plik `.json`. Na GitHubie: **Settings → Secrets and variables → Actions → New repository secret**, nazwa **`FIREBASE_SERVICE_ACCOUNT`**, a jako wartość wklej **całą zawartość** pliku. Nie wysyłaj tego pliku nikomu ani nie wgrywaj go do repozytorium. Po dodaniu sekretu usuń plik z komputera.
3. **Na każdym telefonie:** zaloguj się w aplikacji → **Ustawienia → Powiadomienia na telefon → Włącz na tym urządzeniu** i zgódź się na powiadomienia. Na iPhonie działa to tylko w aplikacji dodanej do ekranu początkowego (iOS 16.4+).
