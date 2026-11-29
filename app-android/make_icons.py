# иконки и заставка приложения из значка сайта (../icons/icon-512.png); запуск: python make_icons.py
from pathlib import Path
from PIL import Image, ImageDraw

res = Path("android/app/src/main/res")
src = Image.open("../icons/icon-512.png").convert("RGBA")

def fit(size, part, bg=(0, 0, 0, 0)):
    """картинка size×size, значок занимает долю part по центру"""
    out = Image.new("RGBA", (size, size), bg)
    g = round(size * part)
    out.alpha_composite(src.resize((g, g), Image.LANCZOS), ((size - g) // 2, (size - g) // 2))
    return out

def round_(img):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, img.size[0] - 1, img.size[1] - 1), fill=255)
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, mask=mask)
    return out

for d in res.glob("mipmap-*dpi"):
    n = Image.open(d / "ic_launcher.png").size[0]
    fit(n, 1).save(d / "ic_launcher.png")
    round_(fit(n, 1)).save(d / "ic_launcher_round.png")
    m = Image.open(d / "ic_launcher_foreground.png").size[0]
    # значок — квадрат во весь край; фон адаптивной иконки того же цвета (values/ic_launcher_background.xml)
    fit(m, 1).save(d / "ic_launcher_foreground.png")

for p in res.glob("drawable*/splash.png"):
    w, h = Image.open(p).size
    s = round(min(w, h) * 0.4)
    out = Image.new("RGBA", (w, h), (11, 11, 30, 255))  # #0b0b1e — фон сайта
    out.alpha_composite(round_(fit(s, 1)), ((w - s) // 2, (h - s) // 2))
    out.convert("RGB").save(p)
print("ok")
