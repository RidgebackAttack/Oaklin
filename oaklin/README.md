# Oaklin

Oaklin ist die OakTrails-Version der Joplin-Android-App. Sie läuft neben der offiziellen Joplin-App (eigene Kennung `de.oaktrail.oaklin`) und synchronisiert ganz normal mit dem eigenen Joplin-Server.

## Was anders ist als bei Joplin

- Theme „OakTrails“ (hell, voreingestellt) und „OakTrails Nacht“ (dunkel, voreingestellt für den Dunkelmodus): Farben aus dem OakTrails-Banner, Seitenleiste mit Logo und Hügellandschaft, Markierung links als Balken und rechts rund, fette Notizbuch-Namen.
- Material-3-Design (nur in den OakTrails-Themes, Schalter `oaklinMaterial3`): Notizen als Karten mit Datum, Kopfzeile ohne Trennlinie mit größerem Titel, beschrifteter Knopf „Neu hinzufügen“, rundes Suchfeld, zum Inhalt hin abgerundete Seitenleiste.
- Notizkarten mit zwei Vorschauzeilen aus dem Notiztext (nicht bei verschlüsselten oder gesperrten Notizen). Vorschau, Datum, Anhang-Vorschau, Sync-Symbol und Winkel vor Unternotizbüchern gibt es in allen Designs, auch in den Standard-Designs von Joplin; nur Farben, Schrift, Logo und Kartenform gehören zu OakTrails.
- Angeheftete Notizen stehen oben in der Liste und tragen eine Eichel. Anheften über das Notizmenü („Anheften“); intern ist das der Schlagwort-Tag `angeheftet`, deshalb wird es mit dem Desktop synchronisiert.
- Drehendes Sync-Symbol in der Kopfzeile (Notizliste und Notiz), solange synchronisiert wird.
- Einstellungen → Darstellung → „Notizliste“: Liste oder quadratische Kacheln nebeneinander (Spaltenzahl richtet sich nach der Breite).
- In „Alle Notizen“ steht bei jeder Notiz das Notizbuch, in dem sie liegt.
- Notizen mit Anhängen zeigen eine Büroklammer (mit Anzahl ab zwei) und eine kleine Vorschau: das erste Bild, sonst die erste Seite eines PDFs (gerendert mit Androids PdfRenderer, `android/app/src/main/java/net/cozic/joplin/oaklin/PdfThumbnailPackage.java`, zwischengespeichert im Cache-Ordner), sonst ein Symbol mit Dateiendung. In der Kachelansicht steht das Bild oben auf der Kachel.
- Unternotizbücher haben in der Seitenleiste einen kleinen Winkel (└) vor dem Namen.
- Notizbuch gedrückt halten → „Info“: Erstellt, geändert, zuletzt synchronisiert (mit Hinweis, ob die letzte Änderung hochgeladen ist), Symbol, Anzahl Notizen und Unternotizbücher, geteilt, ID. Warnt bei Änderungszeiten in der Zukunft.
- Notizbuch gedrückt halten → „Anhänge“: pro Notizbuch und Gerät „Immer laden“, „Beim Öffnen laden“, „Nur auf Tipp laden“ oder Standard (Einstellung „Verhalten beim Herunterladen von Anhängen“). Unternotizbücher erben die Einstellung. Bei „Beim Öffnen“ und „Nur auf Tipp“ entfernt Oaklin einmal am Tag die lokalen Kopien von Anhängen, deren Notizen 7 Tage nicht geöffnet wurden; nur Anhänge, die vollständig hochgeladen sind und nicht auch in Notizen anderer Notizbücher stecken. „Jetzt vom Gerät entfernen“ räumt sofort auf. Technisch: `ResourceFetcher.customNeedToBeFetched`, `Resource.needToBeFetchedForFolders`, `Resource.evictableResourceNotes`, `Resource.evictLocalCopy`, `utils/oaklin/attachmentModes.ts`.
- Einstellungen → Darstellung → „Seitenleiste immer anzeigen“: die Seitenleiste bleibt in der Notizliste stehen, statt sich auszublenden.
- Editor im OakTrails-Stil: Tinos im Markdown- und im Rich-Text-Editor, größerer Titel ohne Trennlinie, abgerundete Werkzeugleiste in Waldgrün.
- Schrift Tinos (gleich breit wie Times New Roman) in der App und in der Notizansicht.
- Notizansicht mit dem OakTrails-Notizstil (`note-style.css`, entspricht der `userstyle.css` vom Desktop).
- Eigener Name, eigenes App-Symbol (Eiche aus dem Banner).
- Anhänge bis 250 MB werden aufs Handy geladen (Joplin: 100 MB). Das entspricht der festen Obergrenze von Joplin Server. Falls die App bei großen Anhängen abstürzt, diese Änderung in `packages/lib/Synchronizer.ts` (`maxResourceSize`) zurücknehmen.

Alle Änderungen sind bewusst klein gehalten, damit neue Joplin-Versionen sich ohne Konflikte übernehmen lassen.

## Dateien in diesem Ordner

- `note-style.css` – Notizstil (hell; die Nacht-Fassung entsteht aus dem Block „OAKTRAILS DARK“). Daraus wird `packages/lib/themes/oakTrailsNoteCss.ts` erzeugt (plus Schrift Tinos aus `fonts/`).
- `build-assets.py` – erzeugt die TypeScript-Module aus den Dateien in diesem Ordner: `python3 oaklin/build-assets.py`.
- `sidebar-logo.svg`, `sidebar-hills.svg` und die `-night`-Varianten – Logo oben und Hügellandschaft unten in der Seitenleiste; `watermark-night.svg` ist das Wasserzeichen der Nacht-Fassung. Daraus wird `packages/app-mobile/components/SideMenuContent/oaklinLogoSvg.ts` erzeugt.
- `oaklin-release.p12` – Signaturschlüssel, verschlüsselt. Das Passwort liegt nur als GitHub-Secret `OAKLIN_KEYSTORE_PASSWORD` vor. Ohne diesen Schlüssel lassen sich Updates nicht über eine installierte Oaklin-Version installieren.

## Bauen und aktualisieren

Der Ablauf `.github/workflows/oaklin-android.yml` baut die App auf GitHub:

1. Er nimmt den Branch `oaklin` und führt den neuesten Stand von Joplin (`laurent22/joplin`, Branch `dev`) hinein.
2. Er baut die App nur für 64-Bit-ARM-Handys (das hält die APK klein) und signiert sie.
3. Er veröffentlicht die APK als Release („Releases“ auf der Repository-Seite).

Der Ablauf startet bei jeder Änderung am Branch `oaklin`, von Hand unter „Actions → oaklin-android → Run workflow“ und automatisch jede Nacht von Samstag auf Sonntag (02:23 UTC). Der wöchentliche Lauf baut nur, wenn es seit der letzten Version neue Joplin-Änderungen gibt. Die Versionshinweise (in Obtainium sichtbar) listen die Oaklin-Änderungen und die Joplin-Änderungen fürs Handy (Commits mit „Mobile:“, „Android:“ oder „All:“) seit der vorigen Version. Ein neuer Lauf holt dabei automatisch die neueste Joplin-Version dazu.
