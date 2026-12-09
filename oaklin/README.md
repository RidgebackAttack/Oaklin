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
- Notizbuch gedrückt halten → „Karte“: alle Notizen mit Standort (Eigenschaften: Breiten-/Längengrad) des Notizbuchs und seiner Unternotizbücher auf einer OpenStreetMap-Karte. Beginnen alle Titel mit einer Nummer („Station 3 – …“), werden die Punkte nummeriert und in dieser Reihenfolge verbunden. Antippen → „Öffnen“ oder „Navigation“ (öffnet die Navigations-App über einen geo:-Link). ◎ zeigt den eigenen Standort. Karte und Kacheln brauchen Internet. In der Seitenleiste unter „Alle Notizen“ öffnet „Karte“ alle Notizen mit Standort; nahe beieinander liegende Punkte werden zu Gruppen zusammengefasst.
- Standort-Links in Notizen (geo:, OpenStreetMap, Google Maps, Apple Maps) öffnen keinen Browser mehr, sondern ein Fenster mit Kartenvorschau, Koordinaten und „In Karten-App öffnen“ (Android bietet die installierten Karten-Apps an) bzw. „Im Browser“. `utils/oaklin/locationLinks.ts`, `components/oaklin/LocationPopup.tsx`, Weiche in `commands/openItem.ts`.
- Profil wechseln in der Seitenleiste: Bei zwei Profilen heißt der Knopf „Zu „Name“ wechseln“ und wechselt direkt; bei mehr Profilen öffnet sich eine kurze Auswahl mit „Profile verwalten …“. Langes Drücken öffnet immer die Profilverwaltung. `components/SideMenuContent/BottomPanelActions.tsx`.
- Konfiguration → Werkzeuge → „Speicher“: Platzbedarf des aktuellen Profils (Datenbank, Anhänge, Cache, temporäre Dateien), Anzahl Notizen/Notizbücher/Anhänge auf dem Gerät, Knöpfe „Anhänge jetzt aufräumen“ und „Cache leeren“.
- Notizmenü → „Standort“: Standort einer Notiz auf der Karte setzen (tippen oder Markierung ziehen), per GPS („Mein Standort“), als Koordinaten eingeben oder entfernen. Haben weitere Notizen exakt denselben Standort (typisch: ungefährer Standort des Internetanbieters), lässt er sich bei allen auf einmal entfernen. Das angezeigte Änderungsdatum der Notizen bleibt dabei unverändert.
- Neue Notizen bekommen keinen Standort mehr, wenn er ungenauer als 1 km ist. Ist kein genauer Standort ermittelbar, fragt Oaklin, ob er auf der Karte festgelegt werden soll (abschaltbar: Einstellungen → Notiz → „Nach Standort fragen, wenn keiner ermittelbar ist“).
- Neu aus Vorlage: „+“ → „Aus Vorlage“. Vorlagen wie beim Desktop-Plugin „Templates“: Notizen mit Schlagwort „template“ (oder „vorlage“) bzw. in einem Notizbuch „Templates“/„Vorlagen“. Unterstützt Frontmatter-Variablen (text, number, boolean, date, time, dropdown(...), mit label/type), template_title, template_tags, template_notebook, template_todo_alarm sowie {{date}}, {{time}}, {{datetime}}, {{bowm}}, {{bows}}, {{note_id}}, {{#custom_datetime}}…{{/custom_datetime}}, {{datetime format=… set_date=… set_time=… delta_*=…}}, {{#if}}/{{else}}/{{#unless}}, compare, condition, math, case, {{#repeat n}} mit repeat_index. Eigener kleiner Renderer (`lib/services/oaklin/templateRenderer.ts`), kein vollständiges Handlebars.
- PDF-Betrachter in der Notiz: Unter jedem PDF-Anhang erscheint sofort die erste Seite (gerendert mit Androids PdfRenderer). Mit ‹ › oder Wischen wird geblättert, mit − + gezoomt (bis 3×), Text lässt sich markieren; „Öffnen“ zeigt das PDF im PDF-Programm. Der Knopf „Vorschau“ blendet den Betrachter ein oder aus; ob er standardmäßig aufgeklappt ist, steht unter Konfiguration → Notiz → „PDF-Vorschau in Notizen anzeigen“. Blättern und Zoomen nutzen pdf.js 2.16 (wie Joplin am Desktop) aus `android/app/src/main/assets/oaklin-pdfjs` (pdf.min.js, Worker, Standardschriften; ohne CMaps für ostasiatische Schriften, ca. +2 MB). `contentScript/utils/oaklinPdfViewer.ts`, `utils/oaklin/pdfPreview.ts`.
- Rundgang-Modus: Auf der Karte eines Notizbuchs „Rundgang starten“. Oaklin verfolgt den Standort, vibriert beim Erreichen einer Station (35 m), zeigt „Erreicht“ mit „Öffnen“/„Audio“ und die nächste Station mit Entfernung; besuchte Stationen werden grau. „Audio automatisch“ startet das Audio jeder erreichten Station. Der Bildschirm bleibt während des Rundgangs an (natives Modul `OaklinScreen`); bei ausgeschaltetem Bildschirm oder anderer App im Vordergrund gibt es keine Meldungen.
- Notizbuch gedrückt halten → „Offline verfügbar machen“: lädt sofort alle Anhänge des Notizbuchs und seiner Unternotizbücher; sie bleiben mindestens 7 Tage auf dem Gerät. Fortschritt unter „Info“ („Anhänge auf dem Gerät: x von y“).
- Sync-Wächter: Nach jeder Synchronisation prüft Oaklin, ob Einträge einen Änderungszeitpunkt in der Zukunft haben (mehr als 5 Minuten). Solche Einträge lassen Joplins Upload jedes Mal vorzeitig abbrechen. Oaklin zeigt dann einen Hinweis mit „Reparieren“, das diese Einträge als synchronisiert markiert (Inhalt bleibt unverändert). `BaseItem.oaklinFutureDatedCount`, `BaseItem.oaklinMarkFutureDatedSynced`, `utils/oaklin/syncWatcher.ts`.
- Audio-Player: Notizen mit Audio-Anhängen haben im Notizmenü „Audio abspielen“. Die Wiedergabe läuft im Hintergrund und bei gesperrtem Bildschirm weiter (Steuerung auf dem Sperrbildschirm), unten erscheint eine Leiste mit Pause, ±15 Sekunden, Geschwindigkeit (1×, 1,25×, 1,5×, 0,75×) und Schließen. expo-audio mit `AudioControlsService` im AndroidManifest.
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
