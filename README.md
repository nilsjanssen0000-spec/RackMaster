# RackMASTER

Serverschrank-Konfigurator als Web- und Desktop-App. **Build. Configure. Visualize. Manage.**

Version 1.0.0. Alle Daten werden lokal gespeichert (Browser bzw. Desktop-App). Es gibt keinen Server, kein Konto und kein Tracking.

## Schnellstart

Voraussetzung: Node.js 20.19+ oder 22.12+.

```bash
npm ci             # Abhängigkeiten exakt nach package-lock.json
npm run dev        # Entwicklungsserver, http://localhost:5173
npm run check      # Typprüfung, Lint, Unit-Tests und Produktionsbuild in einem Schritt
```

Einzelne Schritte:

| Befehl | Zweck |
| --- | --- |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run lint` | oxlint |
| `npm test` | Unit-Tests (Vitest) |
| `npm run build` | Typprüfung + Produktionsbuild nach `dist/` |
| `npm run preview` | gebauten Stand lokal ansehen (http://localhost:4173) |
| `npm run app:start` | als Desktop-App (Electron) starten |
| `npm run app:dmg` | macOS-Installer (.dmg) nach `release/` bauen (nur auf macOS) |

Umgebungsvariablen braucht der normale Betrieb nicht, siehe `.env.example`.

## Veröffentlichen (Web)

`npm run build` erzeugt in `dist/` eine rein statische Seite mit relativen Pfaden. Sie läuft auf jedem Webserver oder Static Hosting (z. B. nginx, Netlify, Cloudflare Pages, GitHub Pages), auch in einem Unterordner. Die Navigation nutzt Hash-Adressen (`#/power`), daher sind keine Rewrite-Regeln nötig.

Empfohlene Server-Einstellungen:

- `index.html` ohne Cache ausliefern (`Cache-Control: no-cache`), `assets/*` lange cachen (Dateinamen enthalten einen Hash).
- HTTPS erzwingen. Zusätzlich als HTTP-Header: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `frame-ancestors 'none'` (lässt sich nicht per Meta-Tag setzen).
- Die Content-Security-Policy steht bereits als Meta-Tag im gebauten `index.html` (`vite.config.ts`).

Wird die Web-Version öffentlich in Deutschland angeboten, braucht die Seite ein Impressum und eine Datenschutzerklärung des Betreibers. Die App selbst verarbeitet keine Daten auf Servern; die Hinweise unter Settings → Über RackMASTER beschreiben das. Die Angaben zum Betreiber muss der Betreiber selbst ergänzen.

## Desktop-App

```bash
npm run app:start   # App in einem Electron-Fenster starten
npm run app:dmg     # .dmg nach release/ bauen (nur auf macOS)
```

Die App ist nicht signiert und nicht notarisiert. Auf einem fremden Mac beim ersten Start: Rechtsklick auf die App → Öffnen. Die Daten liegen im Ordner `RackMaster` unter den Programmdaten des Benutzers.

## Daten, Sicherung und Datenschutz

- Gespeichert wird im `localStorage` unter dem Schlüssel `rackmaster-v1` (versioniert). Ist der Speicher voll, zeigt die App eine Warnung, statt Änderungen still zu verlieren.
- Settings → Sicherung exportiert alles als JSON-Datei. Beim Einspielen wird die Datei vollständig geprüft und erst nach Bestätigung übernommen.
- Benutzer und Rollen (Administrator, Planer, Betrachter) sind lokale Profile ohne Passwort. Die Rolle Betrachter sperrt Änderungen in der Oberfläche, ist aber **kein Zugriffsschutz**. Echte Anmeldung und getrennte Kundenbereiche brauchen ein Backend (siehe unten).

## Umfang dieser Version

| Bereich | Stand |
| --- | --- |
| Dashboard | Übersicht aller Schränke mit Belegung, Leistung, Reserve, Gewicht, Wert, Hinweisen; anlegen, duplizieren, löschen |
| Studio (früher Rack Designer) | 3D-Ansicht (drehen/zoomen), 19"- und 10"-Schränke (Mini-Racks), Höhen 4U–47U, Breite 280–800 mm, Tiefe 200–1.200 mm, Wand/freistehend, Glas-/perforierte/offene Türen vorn und hinten (öffnen animiert), Seitenwände einzeln, Montageschienen verstellbar, Füße/Rollen/Sockel mit Höhe, Traglast. Geräte per Drag & Drop oder „+“ platzieren, verschieben, benennen, entfernen. Ausziehbare Fachböden und Schubladen lassen sich per Doppelklick oder Knopf animiert herausziehen. Prüfung auf Überschneidung, Überstand, Gerätetiefe, Traglast, Strom. Ansicht „Im Raum“: modelliertes Studio als Halle mit 6,4 m Deckenhöhe, Eichendielen und begehbarem Laufmodus (WASD, Kollision mit Wänden und Möbeln) (dunkle Holzlamellen, rote LED-Deckenkante, Traversen mit Moving Heads, plastische Pflanzenwand aus Moos, Farnen und Anthurien, Arbeitsplätze mit Monitoren, Lounge, matter Boden, Glasfront zum Garten mit Pool). Alle Schränke stehen gemeinsam im Raum: links und rechts der Pflanzenwand je eine Wandnische mit fünf Stellplätzen (10 Plätze), weitere Schränke frei im Raum. Mit „Schränke verschieben“ lassen sich Schränke per Maus ziehen (rasten in freie Nischen ein, sonst frei aufstellbar ohne Überschneidung, um 90° drehbar, „Automatisch platzieren“ setzt zurück); Klick auf einen anderen Schrank macht ihn aktiv. Galerie auf 3,8 m über dem vorderen Raumteil (5,5 m tief) mit Fischgrät-Parkett aus Nussbaum, Glasbrüstung, Stahlstützen und steiler, frei auskragender Eichentreppe (über 40°). Server-Werkstatt auf der Galerie: Werkbank-Insel mit Buchenplatte, Lochwand mit Werkzeug und Monitor, Labornetzteil, Stereomikroskop, Lötstation, Multimeter, Schneidematte, Hockern, abgehängter Ablage mit Hängepflanzen und roten LED-Kanten; Regalwand mit Lagerboxen und 3D-Drucker; die Werkstatt steht oben auf der Galerie, im Laufmodus begehbar. Fensterblick: Himmel mit Wolken, Bäume, Zypressen, Hecken, Rasen mit Grashalmen, Travertin-Terrasse und eingelassener Pool mit bewegtem Wasser. Kamera im Raum: linke Maustaste drehen, rechte Maustaste oder Shift verschieben, Mausrad oder Trackpad-Pinch zoomen; die Bewegung ist geglättet und rückt an Wänden näher heran, statt abzudriften. Unter der Pflanzenwand ein Sideboard im USM-Haller-Stil: anklicken öffnet das Lager-Inventar |
| Rack Library | 5 Vorlagen (Wandverteiler 12U bis Serverschrank 47U XL) |
| Hardware Library | 653 Einträge (Dell, HPE, Lenovo, Fujitsu, Supermicro, Cisco, Ubiquiti, MikroTik, TP-Link, Netgear, Fortinet, APC, Eaton, Synology, QNAP, GeeekPi/DeskPi, Tecmojo, INFITRONIC, rackmount.it, nVent Schroff, the t.amp, Fun Generation, the t.racks, Raspberry Pi, UCTRONICS, 52Pi, KKSB, Waveshare, Racknex, MyElectronics) in 9 Geräteklassen inkl. Audio & Medientechnik; geschätzte Werte sind gekennzeichnet; Filter nach Kategorie/Hersteller/Suche; eigene Komponenten mit allen Datenfeldern der Spezifikation anlegen, bearbeiten, löschen, inkl. 3D-Modell-Import (GLB); detaillierte Frontblenden je Gerätetyp (Laufwerksschächte, RJ45/SFP, Konsolenport, LEDs, Displays, Steckdosen, Lüfter) im 3D-Schrank und als Vorschau. Raspberry Pi 3 B/3 B+/4 B/5 (alle RAM-Varianten) und Zero W/WH/Zero 2 W/WH mit Zubehör (Netzteile, PoE-HATs, Active Cooler, M.2 HAT+, SSDs, AI HAT+, Gehäuse …) sowie Pi-Rackmounts für 10" und 19" mit 2 bis 16 Steckplätzen: Pis werden im Studio in die Steckplätze gesteckt, Leistung, Gewicht, Wärme und Preis zählen zum Schrank |
| Power Manager | PDU-/USV-Verteilung aus den Stromkabeln mit Steckdosenbelegung, automatische A/B-Verteilung, Stromkreise dokumentieren (Unterverteilung, Sicherung, Stecker), Last je Einspeisung und bei Ausfall der anderen Seite; Summe Watt, Planungskapazität aus Spannung × Absicherung × Einspeisungen, A/B-Redundanz, Reserve, Last je Einspeisung, USV-Auslastung, Warnschwelle, Aufteilung nach Kategorie und Verbraucher |
| Network Planner | Ports je Gerät, mit dem 3D-Rack verbunden (Auswahl in beide Richtungen); Topologie automatisch aus den Datenkabeln (Gateway → Switches → Patchfelder → Endgeräte), IP/MAC/VLAN je Gerät bearbeiten, VLAN- und Subnetz-Übersicht, doppelte IP/MAC über alle Schränke, IP-Liste als CSV |
| Cooling Manager | Lüfterpositionen (Dach, Türen, Boden), Temperaturverlauf bei Ausfall der Klimatisierung; Wärmelast, Luftbedarf, Kühlleistung, Einhausung, geschätzte Ansaugtemperatur je HE nach ASHRAE A1, gemessene Werte, 3D-Heatmap, Hinweise |
| Cable Manager | Kabel mit Nummer, Typ, Farbe, Länge, Start/Ende (Gerät + Port), VLAN, Kabelweg; Portbelegung, Prüfung auf doppelt belegte Ports, 3D-Verkabelung, Kabelliste als CSV |
| Inventory | Seriennummer, Inventarnummer, Kauf, Garantie mit Ablaufwarnung, Lieferant, Status; CSV |
| Monitoring | Messwerte (Zuluft, Abluft, Feuchte, Leistung) manuell oder per CSV-Import, Grenzwerte und Alarme, Verlaufsdiagramme, Status je Schrank. Live-Anbindung an Sensoren/PDUs folgt mit einem Backend |
| Documentation | Schrankdokumentation aus allen Modulen mit Belegungsplan, Hinweisen und Änderungsprotokoll; drucken oder als PDF speichern |
| Reports | Stückliste, Belegungsplan, Stromübersicht, Inventarliste; CSV (Excel, deutsches Format) und Druck |
| Lager-Inventar | Sideboard im Studio und Karte „Möbel & Lager“ in der Rack Library: Geräte und Zubehör, die man besitzt, aber nicht verbaut hat (Kategorie, Hersteller/Modell, Anzahl, Fach, Zustand, Seriennummer, Notiz), mit Suche und Fachfilter; Teil der Sicherung |
| Settings | Benutzer und Rollen auf diesem Gerät (Administrator, Planer, Betrachter mit Ansichtsmodus), Firma/Kunde; Sicherung als Datei exportieren/einspielen (mit Prüfung), auf Demo zurücksetzen |

Die technischen Werte der Beispielgeräte sind gerundete Planungs-Richtwerte, keine verbindlichen Herstellerangaben.

## Architektur

- **React 19 + TypeScript + Vite**, 3D mit **three.js** über `@react-three/fiber` und `@react-three/drei`
- **Zustand** als Store mit `persist` (localStorage, Schlüssel `rackmaster-v1`, versioniert für spätere Migrationen)
- Die fachliche Logik ist UI-unabhängig und getestet:
  - `src/domain/types.ts` – Datenmodell (Maße in mm, Leistung in W, Gewicht in kg)
  - `src/domain/rackLogic.ts` – Belegung, Platzierungsprüfung, Strom, Kennzahlen, Validierung
  - `src/domain/rackLogic.test.ts` – Unit-Tests
- `src/data/` – Gerätekatalog und Schrankvorlagen
- `src/store/useRackStore.ts` – Zustand und Aktionen (alle Änderungen laufen hier durch und werden validiert)
- `src/components/rack3d/` – 3D-Modell; Gerätefronten werden prozedural per Canvas gezeichnet (keine externen Assets)
- `src/views/` – eine Datei je Menüpunkt, per `lazy()` nachgeladen; Navigation über Hash-Routen (`#/designer`, `#/power`, …), unbekannte Adressen zeigen eine 404-Seite
- `src/lib/` – Router, Formatierung, Downloads, Farbhelfer, Fehlererkennung

### Weg zu einer Kundenversion

Der Konfigurator soll später auch für Kunden nutzbar sein. Dafür ist vorbereitet, dass alle Datenänderungen zentral im Store passieren. Nächste Schritte wären ein Backend (z. B. Postgres) mit Benutzern, Rollen und Mandanten, das den localStorage-`persist` ersetzt, sowie eine Trennung von globalem Herstellerkatalog und mandanteneigenen Komponenten.

## Qualität und Sicherheit

- Fehler in einem Modul werden abgefangen (ErrorBoundary); ohne WebGL bleibt das Studio ohne 3D-Fläche bedienbar.
- Module werden beim Öffnen nachgeladen; three.js liegt nicht im Startpaket.
- CSV-Exporte neutralisieren Formeln (Schutz vor CSV-Injection), Importe werden validiert, Produktbilder/3D-Modelle nur als Datei oder https-Adresse.
- Electron: `contextIsolation`, `sandbox`, kein Node im Renderer, externe Links nur http(s)/mailto im Standardbrowser, keine Navigation weg von der App, Geräteberechtigungen abgelehnt.
- `npm audit --omit=dev`: keine bekannten Schwachstellen in den ausgelieferten Paketen. Die gemeldeten Funde betreffen nur das Build-Werkzeug electron-builder.

## Bekannte Einschränkungen

- Daten nur lokal, keine echte Anmeldung, keine Mehrbenutzerfähigkeit oder Synchronisation zwischen Geräten
- Monitoring ohne Live-Anbindung an Sensoren/PDUs (Messwerte manuell oder per CSV)
- Platzierung per Drag & Drop in der 2D-Belegung, nicht direkt in der 3D-Ansicht
- Die 3D-Ansichten brauchen WebGL; auf sehr alten Geräten sind sie entsprechend langsam
