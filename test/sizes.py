from PIL import Image
def row(n,h):
    r=[Image.open(f'shots/z_{n}_{i}.png').convert('RGB') for i in (1,2,3,4)];r=[i.resize((int(i.width*h/i.height),h)) for i in r];o=Image.new('RGB',(sum(i.width for i in r)+18,h),'white');x=0
    for i in r:o.paste(i,(x,0));x+=i.width+6
    return o
rs=[row('land',330),row('ipadL',480),row('ipad',760),row('small',760)];W=max(r.width for r in rs);o=Image.new('RGB',(W,sum(r.height+8 for r in rs)),'white');y=0
for r in rs:o.paste(r,(0,y));y+=r.height+8
o.save('shots/sizes.png')
