# Oaklin

Oaklin ist die OakTrails-Version der Joplin-Android-App. Sie läuft neben der offiziellen Joplin-App (eigene Kennung `de.oaktrail.oaklin`) und synchronisiert ganz normal mit dem eigenen Joplin-Server.

## Was anders ist als bei Joplin

- Theme „OakTrails“ (voreingestellt): Farben aus dem OakTrails-Banner, Seitenleiste in Salbei mit Logo, Markierung mit Balken und runden Ecken, fette Notizbuch-Namen.
- Schrift Tinos (gleich breit wie Times New Roman) in der App und in der Notizansicht.
- Notizansicht mit dem OakTrails-Notizstil (`note-style.css`, entspricht der `userstyle.css` vom Desktop).
- Eigener Name, eigenes App-Symbol (Eiche aus dem Banner).

Alle Änderungen sind bewusst klein gehalten, damit neue Joplin-Versionen sich ohne Konflikte übernehmen lassen.

## Dateien in diesem Ordner

- `note-style.css` – Notizstil. Daraus wird `packages/lib/themes/oakTrailsNoteCss.ts` erzeugt (plus Schrift Tinos).
- `sidebar-logo.svg` und `sidebar-hills.svg` – Logo oben und Hügellandschaft unten in der Seitenleiste. Daraus wird `packages/app-mobile/components/SideMenuContent/oaklinLogoSvg.ts` erzeugt.
- `oaklin-release.p12` – Signaturschlüssel, verschlüsselt. Das Passwort liegt nur als GitHub-Secret `OAKLIN_KEYSTORE_PASSWORD` vor. Ohne diesen Schlüssel lassen sich Updates nicht über eine installierte Oaklin-Version installieren.

## Bauen und aktualisieren

Der Ablauf `.github/workflows/oaklin-android.yml` baut die App auf GitHub:

1. Er nimmt den Branch `oaklin` und führt den neuesten Stand von Joplin (`laurent22/joplin`, Branch `dev`) hinein.
2. Er baut die App für 64-Bit-ARM-Handys und signiert sie.
3. Er veröffentlicht die APK als Release („Releases“ auf der Repository-Seite).

Der Ablauf startet bei jeder Änderung am Branch `oaklin` und von Hand unter „Actions → oaklin-android → Run workflow“. Ein neuer Lauf holt dabei automatisch die neueste Joplin-Version dazu.
