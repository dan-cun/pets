"""从用户本地素材生成网页副本；不改源文件。使用 Pillow，根目录运行。"""
from pathlib import Path
from PIL import Image, __version__ as pillow_version
import hashlib
import json

project = Path(__file__).resolve().parents[1]
source = project.parent / '逆向_anon' / '素材库' / '02_图像' / 'image' / 's02'
target = project / 'web' / 'public' / 'assets' / 'rooms'
target.mkdir(parents=True, exist_ok=True)
jobs = [
    ('my_cat_bg.webp', 'room-warm.webp', 1120, False),
    ('my_cat_bg_spring.webp', 'room-spring.webp', 1120, False),
    ('icon_cat_sir.webp', 'cat-black.webp', 280, True),
    ('icon_cat_sh.webp', 'cat-calico.webp', 280, True),
]
entries = []
for original, output, width, crop in jobs:
    src, dst = source / original, target / output
    with Image.open(src) as im:
        before = list(im.size)
        im = im.convert('RGBA')
        if crop:
            bounds = im.getchannel('A').getbbox()
            if bounds:
                im = im.crop(bounds)
        im.thumbnail((width, width * 2), Image.Resampling.LANCZOS)
        im.save(dst, 'WEBP', quality=84, method=6)
        size = list(im.size)
    entries.append({
        'source': str(src), 'output': dst.relative_to(project).as_posix(),
        'sourceSize': before, 'outputSize': size, 'sourceBytes': src.stat().st_size,
        'outputBytes': dst.stat().st_size,
        'sourceSha256': hashlib.sha256(src.read_bytes()).hexdigest(),
        'outputSha256': hashlib.sha256(dst.read_bytes()).hexdigest(),
        'transform': '透明边界裁切、等比缩小、WebP quality=84' if crop else '等比缩小、WebP quality=84',
    })
manifest = {'tool': f'Pillow {pillow_version}', 'sourceType': '用户本地已保存素材；授权不由匿名化推断', 'entries': entries}
(target / '素材台账.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps([{'output': e['output'], 'bytes': e['outputBytes']} for e in entries]))
