# 本地资源说明

## 目录结构

```
assets/
├── covers/     song1.jpg ~ song6.jpg（由 sync 脚本下载）
├── music/      song1.mp3 ~ song6.mp3（由 sync 脚本下载）
├── lyrics/     song1.lrc ~ song6.lrc
└── icons/      UI 图标
```

## 下载 API 资源到项目（换电脑可带走）

```bash
python scripts/sync_bugpk_cache.py
# 或 npm run sync:cache
```

成功后会写入 `assets/music`、`assets/covers`，并更新 `data/bundled-songs.js`。

## 生成 UI 图标/占位图

```bash
python scripts/ensure_assets.py
```

## 版权提示

请使用有合法授权的音乐与图片素材。
