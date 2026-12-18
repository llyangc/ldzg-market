# -*- coding: utf-8 -*-
"""
从 BugPk API 拉取歌曲，下载封面/MP3/歌词到项目 assets/，并生成 data/bundled-songs.js。
拷贝整个项目到其他电脑后，即使 API 不可用也能播放已下载的资源。

用法（在项目根目录）:
  python scripts/sync_bugpk_cache.py
  python scripts/sync_bugpk_cache.py --only song7,song8   # 只同步指定歌曲
"""
import argparse
import json
import os
import re
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(__file__), '..')
ASSETS_MUSIC = os.path.join(ROOT, 'assets', 'music')
ASSETS_COVERS = os.path.join(ROOT, 'assets', 'covers')
ASSETS_LYRICS = os.path.join(ROOT, 'assets', 'lyrics')
MANIFEST_PATH = os.path.join(ROOT, 'data', 'local-manifest.js')
BUNDLED_OUT = os.path.join(ROOT, 'data', 'bundled-songs.js')
BUGPK_BASE = 'https://api.bugpk.com'
TIMEOUT = 60
RETRY_TIMES = 3
RETRY_DELAY = 2
USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'

SONG_RE = re.compile(
    r"\{\s*id:\s*'([^']+)',\s*shareUrl:\s*'([^']+)'\s*\}"
)

# 新增歌曲参考（manifest 中已配置 shareUrl，此处仅作文档）
NEW_SONGS_HINT = {
    'song7': '林俊杰 - 江南',
    'song8': '毛不易 - 像我这样的人',
    'song9': '薛之谦 - 演员',
    'song10': '陈奕迅 - 淘汰',
    'song11': '李荣浩 - 麻雀',
}


def read_manifest_songs():
    with open(MANIFEST_PATH, 'r', encoding='utf-8') as f:
        text = f.read()
    return SONG_RE.findall(text)


def extract_netease_id(share_url):
    m = re.search(r'[?&]id=(\d+)', share_url)
    return m.group(1) if m else None


def http_get_json(url):
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    last_err = None
    for attempt in range(1, RETRY_TIMES + 1):
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT, context=ctx) as resp:
                body = resp.read().decode('utf-8', errors='replace')
                code = getattr(resp, 'status', 200)
            if code == 520:
                raise urllib.error.HTTPError(url, 520, '520', None, None)
            return json.loads(body)
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            last_err = e
            if attempt < RETRY_TIMES:
                print('  retry %d/%d after error: %s' % (attempt, RETRY_TIMES, e))
                time.sleep(RETRY_DELAY * attempt)
    raise last_err


def http_download(url, dest):
    url = url.replace('http://', 'https://')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    ssl_ctx = ssl.create_default_context()
    last_err = None
    for attempt in range(1, RETRY_TIMES + 1):
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT, context=ssl_ctx) as resp:
                data = resp.read()
            if len(data) < 1024:
                raise ValueError('file too small (%d bytes)' % len(data))
            with open(dest, 'wb') as f:
                f.write(data)
            return len(data)
        except (urllib.error.HTTPError, urllib.error.URLError, ValueError) as e:
            last_err = e
            if attempt < RETRY_TIMES:
                print('  download retry %d/%d: %s' % (attempt, RETRY_TIMES, e))
                time.sleep(RETRY_DELAY * attempt)
    raise last_err


def save_lyric_lrc(song_id, lyric_lrc):
    if not lyric_lrc or not lyric_lrc.strip():
        return ''
    os.makedirs(ASSETS_LYRICS, exist_ok=True)
    lyric_file = os.path.join(ASSETS_LYRICS, song_id + '.lrc')
    with open(lyric_file, 'w', encoding='utf-8') as f:
        f.write(lyric_lrc.strip() + '\n')
    return '/assets/lyrics/%s.lrc' % song_id


def normalize_song(raw, song_id, share_url, platform_id):
    data = raw.get('data') if isinstance(raw.get('data'), dict) else raw
    if not isinstance(data, dict):
        raise ValueError((raw.get('msg') if isinstance(raw, dict) else None) or 'parse fail')

    name = data.get('name') or data.get('title') or '未知歌曲'
    artist = (
        data.get('author') or data.get('artist') or data.get('singername')
        or data.get('artistsname') or '未知歌手'
    )
    album = data.get('album') or ''
    cover = (data.get('cover') or data.get('pic') or data.get('albumpic') or '').replace('http://', 'https://')
    audio = (data.get('url') or data.get('music_url') or data.get('audio_url') or '').replace('http://', 'https://')
    lyric_lrc = data.get('lrc_data') or data.get('lyrics_url') or data.get('lyric') or data.get('lrc') or ''

    duration = 0
    stm = data.get('songTimeMinutes')
    if isinstance(stm, str) and ':' in stm:
        parts = [int(x) for x in stm.strip().split(':')[:2]]
        if len(parts) == 2:
            duration = parts[0] * 60 + parts[1]

    if not audio or not audio.startswith('https://'):
        raise ValueError('no valid audio url')

    return {
        'id': song_id,
        'name': name,
        'artist': artist,
        'album': album,
        'coverRemote': cover,
        'srcRemote': audio,
        'lyricLrc': lyric_lrc,
        'duration': duration,
        'shareUrl': share_url,
        'platform': 'netease',
        'platformId': str(platform_id or ''),
    }


def fetch_bugpk_song(share_url, song_id):
    platform_id = extract_netease_id(share_url)
    if not platform_id:
        raise ValueError('cannot parse netease id')
    qs = urllib.parse.urlencode({
        'id': platform_id,
        'media': 'netease',
        'type': 'song',
    })
    url = BUGPK_BASE + '/api/music?' + qs
    raw = http_get_json(url)
    if isinstance(raw, dict) and raw.get('code') not in (None, 200) and not raw.get('name'):
        raise ValueError(raw.get('msg') or 'api error')
    return normalize_song(raw, song_id, share_url, platform_id)


def load_existing_bundled():
    if not os.path.isfile(BUNDLED_OUT):
        return {}
    with open(BUNDLED_OUT, 'r', encoding='utf-8') as f:
        text = f.read()
    m = re.search(r'module\.exports\s*=\s*(\[[\s\S]*\])', text)
    if not m:
        return {}
    try:
        items = json.loads(m.group(1))
        return {item['id']: item for item in items if item.get('id')}
    except json.JSONDecodeError:
        return {}


def write_bundled_js(songs, sync_time):
    lines = [
        '/**',
        ' * 项目内离线歌曲包（随项目文件夹拷贝，换电脑仍可用）',
        ' * 生成: python scripts/sync_bugpk_cache.py',
        ' * 同步时间: %s' % sync_time,
        ' */',
        'module.exports = ' + json.dumps(songs, ensure_ascii=False, indent=2),
        '',
    ]
    with open(BUNDLED_OUT, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))


def sync_one_song(song_id, share_url):
    hint = NEW_SONGS_HINT.get(song_id, '')
    print('===', song_id, hint or share_url)
    meta = fetch_bugpk_song(share_url, song_id)
    print('  ->', meta['name'], '-', meta['artist'])

    cover_path = '/assets/covers/%s.jpg' % song_id
    src_path = '/assets/music/%s.mp3' % song_id
    cover_file = os.path.join(ASSETS_COVERS, song_id + '.jpg')
    src_file = os.path.join(ASSETS_MUSIC, song_id + '.mp3')

    if meta['coverRemote']:
        if os.path.isfile(cover_file):
            print('  cover SKIP (exists)')
        else:
            n = http_download(meta['coverRemote'], cover_file)
            print('  cover OK', n, 'bytes')
    else:
        print('  cover SKIP (no url)')
        cover_path = ''

    if os.path.isfile(src_file):
        print('  audio SKIP (exists)')
    else:
        n = http_download(meta['srcRemote'], src_file)
        print('  audio OK', n, 'bytes')

    lyric_path = ''
    if meta['lyricLrc']:
        lyric_path = save_lyric_lrc(song_id, meta['lyricLrc'])
        print('  lyric OK (from api)')
    else:
        lyric_file = os.path.join(ASSETS_LYRICS, song_id + '.lrc')
        if os.path.isfile(lyric_file):
            lyric_path = '/assets/lyrics/%s.lrc' % song_id
            print('  lyric SKIP (local file)')

    if not os.path.isfile(src_file):
        raise ValueError('audio file missing after sync')

    return {
        'id': song_id,
        'name': meta['name'],
        'artist': meta['artist'],
        'album': meta['album'],
        'cover': cover_path if os.path.isfile(cover_file) else '',
        'src': src_path,
        'lyric': lyric_path,
        'lyricLrc': meta['lyricLrc'],
        'duration': meta['duration'],
        'shareUrl': share_url,
        'platform': meta['platform'],
        'platformId': meta['platformId'],
        'playable': True,
        'bundled': True,
    }


def parse_args():
    parser = argparse.ArgumentParser(description='Sync BugPk songs to local assets')
    parser.add_argument(
        '--only',
        help='comma-separated song ids, e.g. song7,song8',
        default='',
    )
    return parser.parse_args()


def main():
    import datetime
    args = parse_args()
    only_ids = {x.strip() for x in args.only.split(',') if x.strip()}

    sync_time = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    manifest = read_manifest_songs()
    if not manifest:
        print('no songs in local-manifest.js')
        return 1

    if only_ids:
        manifest = [(sid, url) for sid, url in manifest if sid in only_ids]
        if not manifest:
            print('no matching songs for --only', args.only)
            return 1

    os.makedirs(ASSETS_MUSIC, exist_ok=True)
    os.makedirs(ASSETS_COVERS, exist_ok=True)
    os.makedirs(ASSETS_LYRICS, exist_ok=True)

    bundled = []
    ok = 0
    existing = load_existing_bundled()
    synced_by_id = {}
    for song_id, share_url in manifest:
        try:
            synced_by_id[song_id] = sync_one_song(song_id, share_url)
            ok += 1
        except (urllib.error.URLError, urllib.error.HTTPError, ValueError, json.JSONDecodeError) as e:
            print('  FAIL', e)

    merged = dict(existing)
    merged.update(synced_by_id)
    all_ids = [sid for sid, _ in read_manifest_songs()]
    bundled = []
    for song_id in all_ids:
        if song_id in merged:
            bundled.append(merged[song_id])
        else:
            print('missing (not synced yet):', song_id)

    write_bundled_js(bundled, sync_time)
    print('')
    print('done: %d synced this run, %d total in bundled-songs.js (manifest %d)' % (ok, len(bundled), len(all_ids)))
    if ok < len(manifest):
        print('tip: API 不稳定时可稍后重试；已下载文件会跳过，可多次运行')
    print('拷贝整个 musicProgram 文件夹到其他电脑即可离线使用已下载歌曲')
    return 0 if bundled else 1


if __name__ == '__main__':
    raise SystemExit(main())
