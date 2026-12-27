# 撮影した画面を1枚に並べる: python test/sheet.py 出力 列数 幅 高さ 画像...
import sys
from PIL import Image
out,n,w,h=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]);fs=sys.argv[5:]
W=Image.new('RGB',((w+8)*n,(h+8)*((len(fs)+n-1)//n)),'white')
for i,f in enumerate(fs):W.paste(Image.open(f).convert('RGB').resize((w,h)),((i%n)*(w+8),(i//n)*(h+8)))
W.save(out)
