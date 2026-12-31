// 1) Wklej tu konfigurację swojego projektu Firebase
//    (Konsola Firebase → Ustawienia projektu → Twoje aplikacje → aplikacja Web → "Konfiguracja SDK").
//    Te dane nie są tajne — dostęp chronią reguły Firestore (plik firestore.rules).
window.FIREBASE_CONFIG = {
  apiKey: "WKLEJ_apiKey",
  authDomain: "TWOJ-PROJEKT.firebaseapp.com",
  projectId: "TWOJ-PROJEKT",
  storageBucket: "TWOJ-PROJEKT.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000"
};

window.APP_CONFIG = {
  // 2) Nazwy użytkowników Was obojga (małe litery, bez polskich znaków i spacji).
  //    Te same nazwy wpisz w firestore.rules.
  uzytkownicy: ["damian", "czak"],

  // Techniczna końcówka kont w Firebase (nikt jej nie wpisuje). Zostaw bez zmian.
  domenaKont: "nasze-mini-lotto.local",

  // Opcjonalnie: skąd brać wyniki dopisywane przez automat. Puste = plik z tego repozytorium.
  wynikiUrl: ""
};
