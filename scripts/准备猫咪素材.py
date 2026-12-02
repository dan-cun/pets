"""生成精选猫咪素材副本和来源台账，不修改原始资源。根目录运行，需 Pillow。"""
from pathlib import Path
from PIL import Image, __version__ as pillow_version
import hashlib
import json
import shutil

project = Path(__file__).resolve().parents[1]
library = project.parent / '逆向_anon' / '素材库'
target = project / 'web/public/assets/cats'
# 动作按实际画面选择，文件名中的 focus 不直接解释为陪玩。
roles = [
    ('black', 'cat_sir', 'sir', 'middle_cat_normal', 'middle_focus_ing', '陪它画画'),
    ('calico', 'cat_sh', 'sh', 'middle_cat_normal', 'small_focus_ing', '玩毛线球'),
    ('tuxedo', 'cat_nainiu', 'nainiu', 'middle_cat_normal', 'small_focus_ing', '踢小足球'),
    ('fluffy', 'cat_mianyin', 'mianyin', 'middle_cat_normal', 'small_focus_ing', '玩逗猫棒'),
    ('blue', 'cat_bo', 'xian', 'small_cat_normal', 'small_focus_ing', '玩小鱼玩具'),
]
entries = []
def record(src, dst, transform, **extra):
    entries.append({
        'source': src.relative_to(project.parent).as_posix(),
        'output': dst.relative_to(project).as_posix(),
        'sourceBytes': src.stat().st_size, 'outputBytes': dst.stat().st_size,
        'sourceSha256': hashlib.sha256(src.read_bytes()).hexdigest(),
        'outputSha256': hashlib.sha256(dst.read_bytes()).hexdigest(),
        'transform': transform, **extra,
    })
for skin, folder, icon, idle, play, meaning in roles:
    dest = target / skin
    dest.mkdir(parents=True, exist_ok=True)
    src = library / f'02_图像/image/s02/icon_cat_{icon}.webp'
    dst = dest / 'portrait.webp'
    with Image.open(src) as im:
        im.convert('RGBA').save(dst, 'WEBP', quality=84, method=6)
    record(src, dst, '保留原画布和透明边界，WebP quality=84')
    for action, filename in [('idle', idle), ('eat', 'middle_cat_eat'), ('play', play)]:
        src = library / f'05_形象/猫/s02/config/assets/{folder}/{filename}.json'
        dst = dest / f'{action}.json'
        data = json.loads(src.read_text(encoding='utf-8-sig'))
        assert all(not a.get('p') or a.get('e') == 1 or a['p'].startswith('data:') for a in data.get('assets', [])), src
        shutil.copyfile(src, dst)
        record(src, dst, '原样复制 Lottie JSON，保留内嵌图像', action=action,
               playMeaning=meaning if action == 'play' else None,
               seconds=(data['op'] - data.get('ip', 0)) / data['fr'])
manifest = {'tool': f'Python + Pillow {pillow_version}',
            'sourceType': '用户本地已保存素材；授权沿用用户记录', 'entries': entries}
(target / '素材台账.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'生成 {len(entries)} 项，共 {sum(e["outputBytes"] for e in entries)} bytes')
