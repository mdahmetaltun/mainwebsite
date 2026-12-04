"""Draws the contour logo and the social share images. Run: python scripts/brand_assets.py"""
import math
from PIL import Image, ImageDraw, ImageFont

NAVY=(19,35,58); PAPER=(230,236,228); COBALT=(127,155,255); SOFT=(159,176,194)

def bez(p0,p1,p2,p3,n=240):
    return [tuple(((1-t)**3)*a+3*((1-t)**2)*t*b+3*(1-t)*t*t*c+t**3*e for a,b,c,e in zip(p0,p1,p2,p3)) for t in (i/n for i in range(n+1))]

def mark(d, ox, oy, k, width):
    # three nested contour lines, top one in cobalt
    for i,col in enumerate([COBALT, PAPER, PAPER]):
        dy=i*6
        pts=bez(*[(ox+x*k, oy+(y+dy)*k) for x,y in ((7,20),(13,8),(25,8),(33,14))], n=1500)
        r=width/2
        for p in pts:  # stamp round brush for a clean stroke
            d.ellipse([p[0]-r,p[1]-r,p[0]+r,p[1]+r], fill=col)

# Logo 1024
S=1024; img=Image.new("RGBA",(S*2,S*2),(0,0,0,0)); d=ImageDraw.Draw(img)
d.rounded_rectangle([0,0,2*S-1,2*S-1], radius=460, fill=NAVY)
mark(d, 0, 8*S/40, 2*S/40, int(2*S*0.075))
img.resize((S,S), Image.LANCZOS).save("brand/logo.png")

# Social images: field of contour rings + name
def social(w,h,path):
    im=Image.new("RGB",(w,h),NAVY); dr=ImageDraw.Draw(im, "RGBA")
    cx,cy=w*0.82,h*0.2
    for r in range(40, int(w*1.2), 34):
        wob=[ (cx+ (r+10*math.sin(a*3+r*0.02))*math.cos(a), cy+(r*0.78+8*math.cos(a*2+r*0.03))*math.sin(a)) for a in [i/180*math.pi for i in range(361)] ]
        dr.line(wob, fill=(127,155,255,150) if r==244 else (230,236,228,38), width=3 if r==244 else 2)
    big=ImageFont.truetype("/System/Library/Fonts/Avenir Next Condensed.ttc", int(h*0.25), index=8)
    small=ImageFont.truetype("/System/Library/Fonts/Avenir Next.ttc", int(h*0.05), index=0)
    x=int(w*0.07)
    dr.text((x, int(h*0.30)), "Ahmet", font=big, fill=PAPER)
    dr.text((x+int(h*0.1), int(h*0.52)), "Altun", font=big, fill=COBALT)
    dr.text((x, int(h*0.84)), "Sivas Cumhuriyet Üniversitesi  /  ahmetaltun.cumhuriyet.edu.tr", font=small, fill=SOFT)
    im.save(path, optimize=True)

social(1200,630,"public/og-image.png")
social(1200,675,"public/twitter-image.png")
social(1200,1200,"public/og-square.png")
