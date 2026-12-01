"""Daily Bite card, new design (navy card, gold frame, white footer with logo, tagline and registration QR)."""
import sys, json, qrcode
from datetime import date
from PIL import Image, ImageDraw, ImageFont

FIG = '/home/claude/fonts/Figtree.ttf'
LOGO = '/home/claude/bcil-repo/app/public/logo-wordmark.png'
URL = 'https://live.bcilfoundation.org/register/fcb27-registration'
NAVY = (22, 52, 110); NAVY_D = (17, 38, 84); GOLD = (205, 162, 38); WHITE = (255, 255, 255); SOFT = (198, 210, 235)
W = H = 1080; FOOT = 936

def font(size, weight):
    f = ImageFont.truetype(FIG, size); f.set_variation_by_axes([weight]); return f

def wrap(d, text, f, width):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    lines.append(cur); return lines

def card(day, text, author, theme, out):
    # background: soft diagonal navy gradient
    bg = Image.new('RGB', (W, H), NAVY)
    px = bg.load()
    for y in range(FOOT):
        for x in range(0, W, 1):
            t = (x + y) / (W + FOOT)
            px[x, y] = tuple(int(NAVY[i] * (1 - t) + NAVY_D[i] * t) for i in range(3))
    # two faint circles, like the team's design
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); o = ImageDraw.Draw(ov)
    o.ellipse([690, -260, 1290, 340], fill=(255, 255, 255, 22))
    o.ellipse([-240, 600, 300, 1140], fill=(255, 255, 255, 18))
    bg = Image.alpha_composite(bg.convert('RGBA'), ov).convert('RGB')
    d = ImageDraw.Draw(bg)
    # white footer with a gold line on top
    d.rectangle([0, FOOT, W, H], fill=WHITE); d.rectangle([0, FOOT - 5, W, FOOT], fill=GOLD)
    # gold frame
    d.rectangle([44, 44, W - 44, FOOT - 50], outline=GOLD, width=4)
    # header
    dt = date.fromisoformat(day)
    d.text((96, 132), 'DAILY BITE', font=font(34, 800), fill=GOLD, anchor='ls')
    sub = f'{dt:%A}, {dt.day} {dt:%B %Y}' + (f'  ·  {theme}' if theme else '')
    d.text((96, 178), sub, font=font(27, 500), fill=SOFT, anchor='ls')
    # big quote mark
    qf = ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Lora-Variable.ttf', 200); qf.set_variation_by_axes([700])
    d.text((84, 186), chr(0x201C), font=qf, fill=GOLD, anchor='la')
    # quote: largest size that fits the space
    top, bottom, width = 336, 800, W - 96 - 110
    for size in range(66, 30, -2):
        f = font(size, 600); lh = int(size * 1.22)
        lines = wrap(d, text, f, width)
        if top + len(lines) * lh + 30 + 40 <= bottom: break
    block = len(lines) * lh + 34 + 40
    y = top + max(0, (bottom - top - block) // 2 - 10)
    for ln in lines: d.text((96, y), ln, font=f, fill=WHITE, anchor='la'); y += lh
    d.text((96, min(y + 34, FOOT - 110)), f'— {author}', font=font(32, 700), fill=GOLD, anchor='la')
    # footer: logo left; tagline, link and QR right
    logo = Image.open(LOGO).convert('RGBA'); lw = 330; logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    bg.paste(logo, (64, FOOT + (H - FOOT - logo.height) // 2 + 2), logo)
    q = qrcode.QRCode(border=1, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_M); q.add_data(URL); q.make()
    qs = 112; qr = q.make_image(fill_color=NAVY_D, back_color='white').convert('RGB').resize((qs, qs), Image.NEAREST)
    qx = W - 64 - qs; qy = FOOT + (H - FOOT - qs) // 2 + 2
    bg.paste(qr, (qx, qy))
    rx = qx - 22
    d.text((rx, FOOT + 50), 'Grooming Generational Leaders', font=font(27, 700), fill=NAVY, anchor='rs')
    d.text((rx, FOOT + 86), 'live.bcilfoundation.org', font=font(23, 500), fill=(90, 100, 120), anchor='rs')
    d.text((rx, FOOT + 118), 'Scan to register for FCB 2027 →', font=font(21, 700), fill=GOLD, anchor='rs')
    bg.save(out, quality=94)

if __name__ == '__main__':
    for item in json.loads(sys.argv[1]):
        card(**item)
