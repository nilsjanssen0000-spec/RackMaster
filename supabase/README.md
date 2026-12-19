# RackMASTER Backend (Supabase)

Projekt „RackMASTER“, Region eu-central-1 (Frankfurt), Plan Free. Die Migrationen in `migrations/` sind die einzige Quelle für das Datenbankschema; sie werden der Reihe nach eingespielt.

- `20261217000000_grundlage.sql`: Firmen, Mitgliedschaften mit Rollen (admin, planer, viewer), Schränke/eigene Komponenten/Lager als JSON-Dokument mit Versionsnummer, Änderungsprotokoll, Row Level Security
- `20261217000100_haertung.sql`: Hilfsfunktionen der Zeilenrechte in das nicht veröffentlichte Schema `private`, eine Richtlinie je Aktion für Mitglieder, Indizes

Speichern mit Versionsprüfung: `update racks set data = … where id = … and version = <gelesene Version>`. Weicht die Version ab, meldet die Datenbank Fehler 40001 (Konflikt), die App lädt neu.

Im Frontend wird später nur die Projekt-URL und der öffentliche (publishable) Schlüssel stehen. Der Service-Schlüssel gehört nie in den Code.
