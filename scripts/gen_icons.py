from PIL import Image, ImageDraw
import os

base = os.path.join(os.path.dirname(__file__), '..', 'assets', 'icons')
os.makedirs(base, exist_ok=True)


def save(name, img):
    path = os.path.join(base, name)
    img.save(path)
    print('ok', name)


def rgba(hex6, a=255):
    return tuple(int(hex6[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def heart(name, color):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    d.ellipse([24, 28, 48, 52], fill=c)
    d.ellipse([48, 28, 72, 52], fill=c)
    d.polygon([(24, 40), (72, 40), (48, 78)], fill=c)
    save(name, img)


def triangle_play(color='FFFFFF'):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    d.polygon([(32, 24), (32, 72), (72, 48)], fill=c)
    save('ic-play.png', img)


def pause(color='FFFFFF'):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    d.rectangle([28, 24, 44, 72], fill=c)
    d.rectangle([52, 24, 68, 72], fill=c)
    save('ic-pause.png', img)


def chevron(name, direction, color='333333'):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    if direction == 'left':
        d.polygon([(56, 20), (36, 48), (56, 76)], fill=c)
    else:
        d.polygon([(40, 20), (60, 48), (40, 76)], fill=c)
    save(name, img)


def loop_icon(one=False, color='333333'):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    d.arc([20, 20, 76, 76], 45, 315, fill=c, width=8)
    d.polygon([(68, 18), (78, 34), (54, 34)], fill=c)
    if one:
        d.rectangle([42, 42, 54, 54], fill=c)
    save('ic-loop-one.png' if one else 'ic-loop.png', img)


def search_icon(color='FFFFFF'):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    d.ellipse([22, 22, 58, 58], outline=c, width=8)
    d.line([(54, 54), (74, 74)], fill=c, width=8)
    save('ic-search.png', img)


def list_icon(color='FFFFFF'):
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba(color)
    for y in (26, 48, 70):
        d.rectangle([20, y, 76, y + 8], fill=c)
    d.ellipse([58, 58, 78, 78], fill=c)
    save('ic-list.png', img)


def ai_icon():
    img = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = rgba('FFFFFF')
    d.ellipse([16, 16, 80, 80], outline=c, width=6)
    d.text((34, 30), 'AI', fill=c)
    save('ic-ai.png', img)


def avatar():
    img = Image.new('RGBA', (96, 96), rgba('CCCCCC'))
    d = ImageDraw.Draw(img)
    d.ellipse([30, 18, 66, 54], fill=rgba('888888'))
    d.ellipse([18, 52, 78, 92], fill=rgba('888888'))
    save('default-avatar.png', img)


def cover_placeholder():
    covers = os.path.join(os.path.dirname(__file__), '..', 'assets', 'covers')
    os.makedirs(covers, exist_ok=True)
    hues = [210, 200, 190, 220, 205, 195]
    for i, hue in enumerate(hues, 1):
        col = rgba(f'{min(255, hue):02x}a8e0')
        img = Image.new('RGB', (400, 400), col[:3])
        d = ImageDraw.Draw(img)
        d.ellipse([80, 80, 320, 320], outline=rgba('FFFFFF')[:3], width=6)
        d.polygon([(175, 140), (175, 260), (270, 200)], fill=rgba('FFFFFF')[:3])
        img.save(os.path.join(covers, f'song{i}.jpg'), quality=90)
        print('ok', f'covers/song{i}.jpg')
    # 默认封面
    default = Image.new('RGB', (400, 400), rgba('E8F4FF')[:3])
    d = ImageDraw.Draw(default)
    d.ellipse([120, 120, 280, 280], outline=rgba('6BA3F7')[:3], width=8)
    default.save(os.path.join(covers, 'default.jpg'), quality=90)
    print('ok', 'covers/default.jpg')


def banner_placeholder():
    banners = os.path.join(os.path.dirname(__file__), '..', 'assets', 'banners')
    os.makedirs(banners, exist_ok=True)
    colors = ['6BA3F7', '5B8DEF', '7EB8FF', '4A90E2', 'A8C8FF']
    for i, col in enumerate(colors, 1):
        img = Image.new('RGB', (750, 340), rgba(col)[:3])
        d = ImageDraw.Draw(img)
        d.ellipse([520, 40, 700, 220], fill=rgba('FFFFFF')[:3])
        d.ellipse([40, 180, 200, 320], fill=rgba('E8F4FF')[:3])
        img.save(os.path.join(banners, f'banner{i}.jpg'), quality=90)
        print('ok', f'banners/banner{i}.jpg')


heart('ic-favorite.png', '666666')
heart('ic-favorite-on.png', '6BA3F7')
triangle_play()
pause()
chevron('ic-prev.png', 'left')
chevron('ic-next.png', 'right')
loop_icon(False)
loop_icon(True)
search_icon()
list_icon()
ai_icon()
avatar()
cover_placeholder()
banner_placeholder()
