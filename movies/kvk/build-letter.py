#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Writes the confirmation letter for the KVK movie's document step:
# "Bevestiging inschrijving" for Bakkerij De Gouden Korst, as a .docx built
# from real paragraph and table styles (no text boxes), so Euro-Office and
# LibreOffice render and edit it cleanly. Colours and type come from
# thematiq's kvk token set (basis.color.accent-1 #00526e, action-1 #aa418c,
# highlight #ff9300, default border #d9d9d9, Open Sans). KVK's logo is not
# used: its licence keeps it to KVK, so the letter carries a text mark.
#
#   python3 movies/kvk/build-letter.py            # writes the .docx next to this file
#
# Needs python-docx (pip install python-docx).
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

PETROL = RGBColor(0x00, 0x52, 0x6E)
PETROL_DARK = RGBColor(0x00, 0x3F, 0x54)
MAGENTA = RGBColor(0xAA, 0x41, 0x8C)
INK = RGBColor(0x34, 0x34, 0x34)
MUTED = RGBColor(0x6B, 0x6B, 0x6B)
HAIRLINE = 'D9D9D9'
WASH = 'E6F2F5'
FONT = 'Open Sans'

OUT = Path(__file__).parent / 'Bevestiging inschrijving Bakkerij De Gouden Korst.docx'

LETTER = {
    'date': '3 december 2026',
    'kenmerk': 'HR-2026-0412',
    'subject': 'Bevestiging inschrijving Bakkerij De Gouden Korst',
    'recipient': ['Bakkerij De Gouden Korst', 't.a.v. mevrouw F. Roelofs', 'Broodmarkt 12', '3811 KX Amersfoort'],
    'details': [
        ('KVK-nummer', '90412736'),
        ('Rechtsvorm', 'Eenmanszaak'),
        ('Handelsnamen', 'Bakkerij De Gouden Korst\nDe Gouden Korst Banket'),
        ('Eigenaar', 'F. (Fenna) Roelofs'),
        ('Vestigingsadres', 'Broodmarkt 12, 3811 KX Amersfoort'),
        ('Activiteiten (SBI)', '10.71 Vervaardiging van brood en vers banketbakkerswerk\n47.24 Winkels in brood en banket\n47.81 Markthandel in voedings- en genotmiddelen'),
        ('Datum inschrijving', '3 december 2026'),
    ],
}


def shade(cell, hex_fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hex_fill)
    tc_pr.append(shd)


def borders(cell, **sides):
    """sides: top/bottom/left/right -> (size in eighths of a point, hex colour) or None."""
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_borders = OxmlElement('w:tcBorders')
    for side in ('top', 'left', 'bottom', 'right'):
        el = OxmlElement(f'w:{side}')
        spec = sides.get(side)
        if spec:
            el.set(qn('w:val'), 'single')
            el.set(qn('w:sz'), str(spec[0]))
            el.set(qn('w:color'), spec[1])
        else:
            el.set(qn('w:val'), 'nil')
        tc_borders.append(el)
    tc_pr.append(tc_borders)


def cell_margins(table, top=80, bottom=80, left=120, right=120):
    tbl_pr = table._tbl.tblPr
    mar = OxmlElement('w:tblCellMar')
    for side, val in (('top', top), ('left', left), ('bottom', bottom), ('right', right)):
        el = OxmlElement(f'w:{side}')
        el.set(qn('w:w'), str(val))
        el.set(qn('w:type'), 'dxa')
        mar.append(el)
    tbl_pr.append(mar)


def paragraph_border_bottom(paragraph, size=6, colour=HAIRLINE, space=6):
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), str(size))
    bottom.set(qn('w:space'), str(space))
    bottom.set(qn('w:color'), colour)
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


def style(doc, name, base, size, bold=False, colour=INK, before=0, after=0, line=1.3, keep_next=False):
    st = doc.styles[name] if name in [s.name for s in doc.styles] else doc.styles.add_style(name, 1)
    if base:
        st.base_style = doc.styles[base]
    st.font.name = FONT
    st.element.rPr.rFonts.set(qn('w:eastAsia'), FONT)
    st.font.size = Pt(size)
    st.font.bold = bold
    st.font.color.rgb = colour
    pf = st.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line
    pf.keep_with_next = keep_next
    return st


def build():
    doc = Document()
    section = doc.sections[0]
    section.page_width, section.page_height = Cm(21), Cm(29.7)
    section.left_margin = section.right_margin = Cm(2.5)
    section.top_margin, section.bottom_margin = Cm(2.0), Cm(2.4)
    section.header_distance, section.footer_distance = Cm(1.0), Cm(1.0)

    style(doc, 'Normal', None, 10, colour=INK, after=0, line=1.3)
    style(doc, 'Letter Heading', 'Normal', 16, bold=True, colour=PETROL, after=10, line=1.2, keep_next=True)
    style(doc, 'Letter Meta', 'Normal', 9, colour=MUTED, line=1.3)
    style(doc, 'Letter Body', 'Normal', 10, after=7)
    style(doc, 'Letter Small', 'Normal', 8, colour=MUTED, line=1.3)
    style(doc, 'Letter Label', 'Normal', 9, bold=True, colour=PETROL_DARK)
    style(doc, 'Letter Value', 'Normal', 10)

    # Letterhead: the text mark on the left, the sender block on the right, a hairline under both.
    head = doc.add_table(rows=1, cols=2)
    head.alignment = WD_TABLE_ALIGNMENT.CENTER
    head.autofit = False
    head.columns[0].width, head.columns[1].width = Cm(9), Cm(7)
    mark, sender = head.rows[0].cells
    mark.width, sender.width = Cm(9), Cm(7)
    for c in (mark, sender):
        borders(c)
    p = mark.paragraphs[0]
    r = p.add_run('KVK')
    r.font.name, r.font.size, r.font.bold, r.font.color.rgb = FONT, Pt(26), True, PETROL
    p.paragraph_format.space_after = Pt(0)
    p2 = mark.add_paragraph('Kamer van Koophandel', style='Letter Meta')
    p2.paragraph_format.space_before = Pt(0)
    for i, line in enumerate(['KVK, kantoor Utrecht', 'Sint-Jacobsstraat 300', '3511 BT Utrecht', 'kvk.nl  ·  088 585 22 22']):
        sp = sender.paragraphs[0] if i == 0 else sender.add_paragraph()
        sp.style = doc.styles['Letter Meta']
        sp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        sp.add_run(line)
    rule = doc.add_paragraph(style='Letter Meta')
    rule.paragraph_format.space_after = Pt(14)
    paragraph_border_bottom(rule, size=8, colour='00526E', space=4)

    # Recipient block, then the meta line.
    for i, line in enumerate(LETTER['recipient']):
        p = doc.add_paragraph(line, style='Letter Body')
        p.paragraph_format.space_after = Pt(0)
        if i == 0:
            p.runs[0].bold = True
    doc.add_paragraph(style='Letter Body').paragraph_format.space_after = Pt(6)

    meta = doc.add_table(rows=1, cols=3)
    meta.autofit = False
    widths = (Cm(5.4), Cm(5.4), Cm(5.2))
    labels = (('Datum', LETTER['date']), ('Ons kenmerk', LETTER['kenmerk']), ('Behandeld door', 'S. Verhoeven, team Registratie'))
    for cell, w, (label, value) in zip(meta.rows[0].cells, widths, labels):
        cell.width = w
        borders(cell, top=(4, HAIRLINE), bottom=(4, HAIRLINE))
        cell.paragraphs[0].style = doc.styles['Letter Label']
        cell.paragraphs[0].add_run(label.upper())
        v = cell.add_paragraph(value, style='Letter Value')
        v.paragraph_format.space_after = Pt(0)
    cell_margins(meta, top=100, bottom=100, left=0, right=120)
    doc.add_paragraph(style='Letter Body').paragraph_format.space_after = Pt(10)

    doc.add_paragraph(LETTER['subject'], style='Letter Heading')

    body = [
        'Geachte mevrouw Roelofs,',
        'Op 3 december 2026 heeft u uw onderneming Bakkerij De Gouden Korst ingeschreven in het Handelsregister. '
        'Met deze brief bevestigen wij de inschrijving en de gegevens die wij hebben vastgelegd. '
        'Uw KVK-nummer staat hieronder.',
        'Op uw verzoek is naast Bakkerij De Gouden Korst ook de handelsnaam De Gouden Korst Banket vastgelegd, '
        'voor de taarten en het banket op bestelling. Beide namen horen bij dezelfde onderneming op hetzelfde adres.',
    ]
    for text in body:
        doc.add_paragraph(text, style='Letter Body')

    intro = doc.add_paragraph('Vastgelegde gegevens', style='Letter Label')
    intro.paragraph_format.space_before = Pt(6)
    intro.paragraph_format.space_after = Pt(4)
    intro.paragraph_format.keep_with_next = True

    table = doc.add_table(rows=0, cols=2)
    table.autofit = False
    for label, value in LETTER['details']:
        row = table.add_row()
        k, v = row.cells
        k.width, v.width = Cm(4.6), Cm(11.4)
        shade(k, WASH)
        borders(k, bottom=(4, HAIRLINE))
        borders(v, bottom=(4, HAIRLINE))
        k.paragraphs[0].style = doc.styles['Letter Label']
        k.paragraphs[0].add_run(label)
        lines = value.split('\n')
        v.paragraphs[0].style = doc.styles['Letter Value']
        v.paragraphs[0].add_run(lines[0])
        for extra in lines[1:]:
            v.add_paragraph(extra, style='Letter Value')
    cell_margins(table, top=70, bottom=70, left=140, right=140)

    after = [
        'Klopt er iets niet? Geef wijzigingen binnen een week door via Mijn KVK of neem contact op met ons team. '
        'Wijzigingen in handelsnaam, adres of activiteiten geeft u altijd zelf door; wij passen het Handelsregister dan aan.',
        'Wij wensen u veel succes met uw bakkerij.',
    ]
    first = doc.add_paragraph(after[0], style='Letter Body')
    first.paragraph_format.space_before = Pt(12)
    doc.add_paragraph(after[1], style='Letter Body')

    close = doc.add_paragraph('Met vriendelijke groet,', style='Letter Body')
    close.paragraph_format.space_before = Pt(6)
    close.paragraph_format.space_after = Pt(22)
    sig = doc.add_paragraph(style='Letter Body')
    sig.paragraph_format.space_after = Pt(0)
    sig.add_run('Sanne Verhoeven').bold = True
    doc.add_paragraph('Registratiemedewerker, team Registratie', style='Letter Body').paragraph_format.space_after = Pt(0)
    doc.add_paragraph('Kamer van Koophandel', style='Letter Body')

    # Footer: contact details and the demo note.
    footer = section.footer
    fp = footer.paragraphs[0]
    fp.style = doc.styles['Letter Small']
    paragraph_border_bottom(fp, size=4, colour=HAIRLINE, space=4)
    fp.add_run(' ')
    f1 = footer.add_paragraph(style='Letter Small')
    f1.add_run('KVK  ·  Postbus 48, 3500 AA Utrecht  ·  088 585 22 22 (voorbeeldnummer)  ·  registratie@kvk.example  ·  kvk.nl')
    f2 = footer.add_paragraph(style='Letter Small')
    r = f2.add_run('Dit is een demo. ')
    r.bold = True
    r.font.color.rgb = MAGENTA
    f2.add_run('Alle bedrijven, personen, nummers en adressen in deze brief zijn verzonnen. Gemaakt met Dossiq en Euro-Office in de Conduction werkplek.')

    doc.save(OUT)
    print(OUT)


if __name__ == '__main__':
    build()
