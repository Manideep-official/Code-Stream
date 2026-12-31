"""
Zero-dependency pure-Python PDF 1.4 generator for CodeStream certificates.

Generates a crisp landscape A4 certificate using the brand Navy (#102a43)
and Teal (#08a89b) palette without requiring external native libraries.
"""

from datetime import datetime


def _pdf_escape(text: str) -> str:
    """Escape text for a PDF literal string."""
    safe = (
        str(text or '')
        .encode('latin-1', 'replace')
        .decode('latin-1')
        .replace('\\', '\\\\')
        .replace('(', '\\(')
        .replace(')', '\\)')
    )
    return safe


def generate_certificate_pdf(
    *,
    certificate_id: str,
    user_name: str,
    course_title: str,
    issued_at: datetime | str,
    final_score: int = 100,
    verification_url: str = '',
) -> bytes:
    """Return raw PDF bytes for a CodeStream course completion certificate."""
    # Landscape A4: 842 x 595 pt
    w, h = 842, 595

    if isinstance(issued_at, datetime):
        date_str = issued_at.strftime('%B %d, %Y')
    else:
        date_str = str(issued_at)[:10]

    display_name = (user_name or 'MadhuTechSkills Learner').strip()
    title = (course_title or 'Programming Course').strip()
    # Wrap long course title gently onto two lines if needed
    if len(title) > 52:
        split_at = title.rfind(' ', 0, 52)
        if split_at == -1:
            split_at = 52
        title_line1 = title[:split_at]
        title_line2 = title[split_at:].strip()
    else:
        title_line1 = title
        title_line2 = ''

    # Brand colors in PDF 0..1 RGB
    navy = '0.063 0.165 0.263'      # #102a43
    teal = '0.031 0.659 0.608'      # #08a89b
    teal_soft = '0.875 0.973 0.957' # #dff8f4
    ice = '0.957 0.976 0.988'       # #f4f9fc
    slate = '0.392 0.455 0.545'     # #64748b
    border = '0.898 0.929 0.953'    # #e5edf3

    cmds = [
        # Soft ice background
        f'{ice} rg 0 0 {w} {h} re f',
        # Main white certificate card
        f'1 1 1 rg 32 32 {w - 64} {h - 64} re f',
        # Outer navy frame
        f'{navy} RG 3 w 32 32 {w - 64} {h - 64} re S',
        # Inner teal hairline frame
        f'{teal} RG 1.2 w 44 44 {w - 88} {h - 88} re S',
        # Top navy header ribbon
        f'{navy} rg 44 {h - 118} {w - 88} 74 re f',
        # Teal accent strip beneath ribbon
        f'{teal} rg 44 {h - 124} {w - 88} 6 re f',
        # Teal badge square top left
        f'{teal_soft} rg 70 495 18 18 re f',
    ]

    # Simple geometric check mark emblem inside header left
    cmds.extend([
        f'{teal} rg 68 {h - 97} 32 32 re f',
        f'1 1 1 RG 3 w 76 {h - 81} m 82 {h - 88} l 93 {h - 74} l S',
        # Brand name in header
        f'BT /F2 22 Tf 1 1 1 rg 112 {h - 88} Td ({_pdf_escape("MadhuTechSkills")}) Tj ET',
        f'BT /F1 10 Tf 0.827 0.878 0.925 rg 112 {h - 103} Td ({_pdf_escape("ALL-ACCESS PROGRAMMING EDUCATION")}) Tj ET',
        # Certificate label on right of header
        f'BT /F2 11 Tf 0.851 0.969 0.949 rg {w - 255} {h - 85} Td ({_pdf_escape("VERIFIED CERTIFICATE")}) Tj ET',
        # Eyebrow
        f'BT /F2 11 Tf {teal} rg 336 420 Td ({_pdf_escape("CERTIFICATE OF COMPLETION")}) Tj ET',
        # Subtitle
        f'BT /F1 13 Tf {slate} rg 336 392 Td ({_pdf_escape("This certifies that")}) Tj ET',
        # Learner Name (centered approx)
    ])

    def _center_x(text: str, font_size: float, char_factor: float = 0.52) -> float:
        est_width = len(text) * font_size * char_factor
        return max(60.0, (w - est_width) / 2.0)

    name_x = _center_x(display_name, 34, 0.54)
    cmds.append(f'BT /F2 34 Tf {navy} rg {name_x:.1f} 342 Td ({_pdf_escape(display_name)}) Tj ET')

    # Decorative divider under name
    cmds.append(f'{teal} RG 1.5 w 230 326 m {w - 230} 326 l S')

    intro = 'has successfully completed the programming course'
    cmds.append(f'BT /F1 13 Tf {slate} rg {_center_x(intro, 13, 0.46):.1f} 296 Td ({_pdf_escape(intro)}) Tj ET')

    # Course title
    cmds.append(f'BT /F2 22 Tf {navy} rg {_center_x(title_line1, 22, 0.52):.1f} 258 Td ({_pdf_escape(title_line1)}) Tj ET')
    if title_line2:
        cmds.append(f'BT /F2 22 Tf {navy} rg {_center_x(title_line2, 22, 0.52):.1f} 230 Td ({_pdf_escape(title_line2)}) Tj ET')

    # Pill bar for score
    score_box_w = 180
    score_box_x = (w - score_box_w) / 2
    cmds.append(f'{teal_soft} rg {score_box_x:.1f} 182 {score_box_w} 28 re f')
    cmds.append(f'{teal} RG 0.8 w {score_box_x:.1f} 182 {score_box_w} 28 re S')
    score_text = f'Final Assessment Score: {final_score}%'
    cmds.append(f'BT /F2 11 Tf {navy} rg {_center_x(score_text, 11, 0.49):.1f} 192 Td ({_pdf_escape(score_text)}) Tj ET')

    # Bottom metadata panel
    cmds.append(f'{border} RG 1 w 72 146 m {w - 72} 146 l S')

    # Left column: Issue Date
    cmds.append(f'BT /F1 9 Tf {slate} rg 84 120 Td ({_pdf_escape("ISSUED ON")}) Tj ET')
    cmds.append(f'BT /F2 13 Tf {navy} rg 84 102 Td ({_pdf_escape(date_str)}) Tj ET')

    # Center column: Certificate ID
    cmds.append(f'BT /F1 9 Tf {slate} rg 330 120 Td ({_pdf_escape("CERTIFICATE ID")}) Tj ET')
    cmds.append(f'BT /F3 13 Tf {teal} rg 330 102 Td ({_pdf_escape(certificate_id)}) Tj ET')

    # Right column: Issuer signature
    cmds.append(f'{navy} RG 0.8 w {w - 250} 112 m {w - 84} 112 l S')
    cmds.append(f'BT /F2 11 Tf {navy} rg {w - 245} 98 Td ({_pdf_escape("MadhuTechSkills Academic Board")}) Tj ET')
    cmds.append(f'BT /F1 9 Tf {slate} rg {w - 245} 85 Td ({_pdf_escape("Verified Digital Credential")}) Tj ET')

    # Verification URL footer
    if verification_url:
        ver_label = f'Verify authenticity: {verification_url}'
        cmds.append(f'BT /F1 9 Tf {slate} rg 84 62 Td ({_pdf_escape(ver_label)}) Tj ET')

    stream_bytes = '\n'.join(cmds).encode('latin-1', 'replace')

    objects = [
        b'1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
        b'2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
        (
            f'3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w} {h}] '
            f'/Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> '
            f'/Contents 7 0 R >>\nendobj\n'
        ).encode('latin-1'),
        b'4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
        b'5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
        b'6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
        (
            f'7 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n'.encode('latin-1')
            + stream_bytes
            + b'\nendstream\nendobj\n'
        ),
    ]

    pdf = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f'xref\n0 {len(objects) + 1}\n'.encode('latin-1'))
    pdf.extend(b'0000000000 65535 f \n')
    for off in offsets[1:]:
        pdf.extend(f'{off:010d} 00000 n \n'.encode('latin-1'))

    pdf.extend(
        f'trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n'.encode('latin-1')
    )
    return bytes(pdf)
