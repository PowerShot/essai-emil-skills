# python3 tools/labels.py <dossier> : écrit avant.png / apres.png (bandeaux de titre 780x96)
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 40)
for name, text, color in [('avant', 'AVANT', (229, 72, 77)), ('apres', 'AVEC EMIL', (10, 108, 255))]:
    im = Image.new('RGB', (780, 96), color)
    d = ImageDraw.Draw(im)
    w = d.textlength(text, font=font)
    d.text(((780 - w) / 2, 24), text, font=font, fill='white')
    im.save(f'{out}/{name}.png')
