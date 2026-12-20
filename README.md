# Wishlist

You choose. They buy.

Wunschlisten-App: Links aus Shops oder Instagram speichern, Listen teilen und Gekauftes verschwinden lassen.
Sprachen: Deutsch, Englisch, Türkisch.

## Firebase einrichten (einmalig, ca. 10 Minuten)

1. Auf https://console.firebase.google.com auf **Projekt hinzufügen** gehen, einen Namen eingeben, z. B. `wishlist`. Google Analytics kann aus bleiben.
2. **Anmeldung einschalten:** Unter *Build → Authentication → Jetzt starten → Anmeldemethode* diese drei Methoden aktivieren:
   - **E-Mail/Passwort**
   - **Google**
   - **Anonym**: Das brauchen Gäste, damit sie ohne Konto eine geteilte Liste ansehen und „gekauft“ drücken können.
3. **Datenbank anlegen:** *Build → Firestore Database → Datenbank erstellen*, Standort `eur3 (Europe)`, **Produktionsmodus**.
4. **Web-App registrieren:** *Projekteinstellungen (Zahnrad) → Deine Apps → Web (`</>`)*, einen Namen eingeben, Hosting kann aus bleiben.
   Danach siehst du einen `firebaseConfig`-Block.
5. Im Projektordner die Datei `.env.example` kopieren und `.env` nennen. Dort die Werte aus dem `firebaseConfig`-Block eintragen:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

## Starten und online stellen

```bash
npm install
npm run dev                # lokal testen: http://localhost:5173

npm install -g firebase-tools
firebase login
firebase use --add         # dein Projekt auswählen
npm run build
firebase deploy            # lädt App + Datenbank-Regeln hoch
```

Danach läuft die App unter `https://<projekt-id>.web.app`. Diese Adresse musst du in Firebase unter
*Authentication → Einstellungen → Autorisierte Domains* eintragen, falls sie dort noch nicht steht.

Auf dem Handy die Seite öffnen und über **Zum Home-Bildschirm** hinzufügen, dann sieht sie wie eine App aus.
Auf Android taucht die App danach auch beim **Teilen** in Instagram oder in Shops auf.

## Gut zu wissen

- **Link-Vorschau:** Bild, Titel und Preis kommen vom kostenlosen Dienst microlink.io (ca. 50 Abrufe pro Tag).
  Instagram blockiert solche Abrufe manchmal. Dann trägt man Titel und Foto selbst ein.
- **Bilder** werden verkleinert in der Datenbank gespeichert (über images.weserv.nl). So bleiben auch
  Instagram-Bilder sichtbar, deren Links nach ein paar Tagen ablaufen.
- **Gekauft:** Wer eine geteilte Liste öffnet und „Ich hab’s gekauft“ tippt, nimmt den Wunsch für alle aus der Liste.
  Die Datenbank-Regeln (`firestore.rules`) lassen Gäste nur genau das machen, sonst nichts.
