#!/usr/bin/env python3
# Erzeugt die TypeScript-Module mit Notizstil und Seitenleisten-Grafiken aus den Dateien in diesem Ordner.
# Aufruf aus dem Repository-Wurzelverzeichnis:  python3 oaklin/build-assets.py
# Die Schrift Tinos wird aus oaklin/fonts/*.woff2 eingebettet.
import base64
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def read(name):
    with open(os.path.join(HERE, name), encoding='utf-8') as f:
        return f.read().strip()


def font_face(weight, file_name):
    with open(os.path.join(HERE, 'fonts', file_name), 'rb') as f:
        data = base64.b64encode(f.read()).decode()
    return ("@font-face { font-family: 'Tinos'; font-style: normal; font-weight: %d; font-display: swap;"
            " src: url(data:font/woff2;base64,%s) format('woff2'); }\n" % (weight, data))


def svg_uri(svg):
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode()


fonts = font_face(400, 'tinos-latin-400-normal.woff2') + font_face(700, 'tinos-latin-700-normal.woff2')
day_css = read('note-style.css')

# Nacht: die auskommentierte Palette "OAKTRAILS DARK" aktivieren und das Wasserzeichen hell machen
dark_block = re.search(r'/\* -+ Palette: OAKTRAILS DARK[^\n]*\n(:root \{.*?\n\})', day_css, re.S).group(1)
night_css = (day_css + '\n\n/* Oaklin Nacht */\n' + dark_block + '\n'
             'body { background-image: url("' + svg_uri(read('watermark-night.svg')) + '") !important;'
             ' background-size: 120px auto !important; background-position: right 18px bottom 18px !important; }\n'
             ':root { --mint-gradient: linear-gradient(135deg, #6fa27f 0%, #8dae8f 55%, #cfe3d3 100%); --mint-hr: #c45a6c; }\n'
             'h1::after { background: linear-gradient(90deg, #8dae8f, #cfe3d3 60%, transparent) !important; }\n'
             'hr { border-bottom-color: #c45a6c !important; }\n')


def write_ts(path, header, exports):
    lines = ['// ' + header + ' Do not edit by hand, see oaklin/README.md.']
    for name, value, is_default in exports:
        if is_default:
            lines.append('const %s = %s;' % (name, json.dumps(value, ensure_ascii=False)))
        else:
            lines.append('export const %s = %s;' % (name, json.dumps(value, ensure_ascii=False)))
        lines.append('')
    default_name = [n for n, _, d in exports if d][0]
    lines.append('export default %s;' % default_name)
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')


write_ts('packages/lib/themes/oakTrailsNoteCss.ts', 'Generated from oaklin/note-style.css plus the Tinos font.', [
    ('oakTrailsNoteCss', fonts + '\n' + day_css, True),
    ('oakTrailsNightNoteCss', fonts + '\n' + night_css, False),
    ('oakTrailsFontFaceCss', fonts, False),
])
write_ts('packages/app-mobile/components/SideMenuContent/oaklinLogoSvg.ts', 'Generated from the SVG files in oaklin/.', [
    ('oaklinLogoSvg', read('sidebar-logo.svg'), True),
    ('oaklinLogoNightSvg', read('sidebar-logo-night.svg'), False),
    ('oaklinHillsSvg', read('sidebar-hills.svg'), False),
    ('oaklinHillsNightSvg', read('sidebar-hills-night.svg'), False),
])
print('ok')
