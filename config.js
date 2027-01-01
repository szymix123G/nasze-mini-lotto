// 1) Wklej tu konfigurację swojego projektu Firebase
//    (Konsola Firebase → Ustawienia projektu → Twoje aplikacje → aplikacja Web → "Konfiguracja SDK").
//    Te dane nie są tajne — dostęp chronią reguły Firestore (plik firestore.rules).
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBw5oJetX9V2pkWV_DkT6CCtJvcs8q45mI",
  authDomain: "tata-3a8ca.firebaseapp.com",
  projectId: "tata-3a8ca",
  storageBucket: "tata-3a8ca.firebasestorage.app",
  messagingSenderId: "978441647095",
  appId: "1:978441647095:web:7ec59c105ac1af264e74f2",
  measurementId: "G-HD4ZEM324V"
};

window.APP_CONFIG = {
  // 2) Nazwy użytkowników Was obojga (małe litery, bez polskich znaków i spacji).
  //    Te same nazwy wpisz w firestore.rules.
  uzytkownicy: ["damian", "czak"],

  // Konto admina: ustawia sobie hasło przy pierwszym uruchomieniu i nadaje pierwsze hasła graczom.
  admin: "admin",

  // Po ilu minutach od zalogowania aplikacja sama wyloguje.
  sesjaMinuty: 30,

  // Klucz publiczny do powiadomień push (Firebase → Ustawienia projektu → Cloud Messaging →
  // Web Push certificates → Key pair). Nie jest tajny.
  vapidKey: "",

  // Techniczna końcówka kont w Firebase (nikt jej nie wpisuje). Zostaw bez zmian.
  domenaKont: "nasze-mini-lotto.local",

  // Opcjonalnie: skąd brać wyniki dopisywane przez automat. Puste = plik z tego repozytorium.
  wynikiUrl: ""
};
