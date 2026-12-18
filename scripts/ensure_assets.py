"""
生成/补齐本地图片资源（封面、Banner、图标）
并尝试从本地 NeteaseCloudMusicApi 下载真实封面
"""
import json
import os
import urllib.request

ROOT = os.path.join(os.path.dirname(__file__), '..')
ASSETS = os.path.join(ROOT, 'assets')
MANIFEST = os.path.join(ROOT, 'data', 'local-manifest.js')

# 直接运行 gen_icons 里的生成逻辑
import gen_icons  # noqa: E402

API_BASE = 'http://localhost:3000/v1/'


def read_manifest_songs():
    """简单解析 manifest 中的 neteaseId（避免 require JS）"""
    songs = [
        ('song1', 186016), ('song2', 210049), ('song3', 185809),
        ('song4', 190137), ('song5', 259138), ('song6', 185424)
    ]
    return songs


def download_file(url, dest):
    url = url.replace('http://', 'https://')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = resp.read()
    with open(dest, 'wb') as f:
        f.write(data)
    print('downloaded', dest, len(data))


def fetch_song_covers_from_api():
    songs = read_manifest_songs()
    ids = ','.join(str(nid) for _, nid in songs)
    url = API_BASE + 'song/detail?ids=' + ids
    try:
        with urllib.request.urlopen(url, timeout=8) as resp:
            body = json.loads(resp.read().decode('utf-8'))
    except Exception as e:
        print('API unavailable, skip remote covers:', e)
        return False

    if body.get('code') != 200:
        print('API error', body)
        return False

    by_id = {s['id']: s for s in body.get('songs', [])}
    ok = 0
    for local_id, ncm_id in songs:
        song = by_id.get(ncm_id)
        if not song:
            continue
        al = song.get('al') or {}
        pic = al.get('picUrl') or song.get('picUrl')
        if not pic:
            continue
        try:
            dest = os.path.join(ASSETS, 'covers', local_id + '.jpg')
            download_file(pic, dest)
            ok += 1
        except Exception as e:
            print('fail', local_id, e)
    return ok > 0


def fetch_banners_from_api():
    url = API_BASE + 'banner?type=2'
    try:
        with urllib.request.urlopen(url, timeout=8) as resp:
            body = json.loads(resp.read().decode('utf-8'))
    except Exception as e:
        print('banner API skip:', e)
        return False
    banners = body.get('banners') or []
    if not banners:
        return False
    dest_dir = os.path.join(ASSETS, 'banners')
    os.makedirs(dest_dir, exist_ok=True)
    for i, b in enumerate(banners[:5], 1):
        pic = b.get('picUrl') or b.get('imageUrl') or b.get('pic')
        if not pic:
            continue
        try:
            download_file(pic, os.path.join(dest_dir, 'banner%d.jpg' % i))
        except Exception as e:
            print('banner fail', i, e)
    return True


if __name__ == '__main__':
    print('=== generate local placeholders ===')
    gen_icons.heart('ic-favorite.png', '666666')
    gen_icons.heart('ic-favorite-on.png', '6BA3F7')
    gen_icons.triangle_play()
    gen_icons.pause()
    gen_icons.chevron('ic-prev.png', 'left')
    gen_icons.chevron('ic-next.png', 'right')
    gen_icons.loop_icon(False)
    gen_icons.loop_icon(True)
    gen_icons.search_icon()
    gen_icons.list_icon()
    gen_icons.ai_icon()
    gen_icons.avatar()
    gen_icons.cover_placeholder()
    gen_icons.banner_placeholder()

    print('=== try netease API covers/banners ===')
    fetch_song_covers_from_api()
    fetch_banners_from_api()
    print('done')
