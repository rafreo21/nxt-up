# Draws the "I called it" badge, lit like soft plastic, in yellow and in black.
# Needs numpy, scipy and Pillow. Run it from the main folder:  python3 tools/badge.py
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
S=1536;c=S/2;y,x=np.mgrid[0:S,0:S].astype(np.float32);dx=x-c;dy=y-c
th=np.arctan2(dx,-dy);r=np.hypot(dx,dy);R=S*.415
def star(R,a):return R*(1+a*(np.cos(12*th)+.02*np.cos(24*th)))
body=(r<star(R,.095))
body=nd.gaussian_filter(body.astype(np.float32),10)>.5
def puff(m,w,s):
    d=nd.distance_transform_edt(m).astype(np.float32);t=np.clip(d/w,0,1)
    h=np.sqrt(1-(1-t)**2)*w
    return nd.gaussian_filter(h,s)*1.0
im=Image.new('L',(S,S));D=ImageDraw.Draw(im)
P=[(c-S*.178,c+S*.012),(c-S*.045,c+S*.145),(c+S*.2,c-S*.12)];W=int(S*.118)
D.line(P,fill=255,width=W,joint='curve')
for p in P:D.ellipse([p[0]-W/2,p[1]-W/2,p[0]+W/2,p[1]+W/2],fill=255)
tick=nd.gaussian_filter(np.asarray(im)/255.,9)>.5
def light(h,k):
    gy,gx=np.gradient(h);n=np.dstack([-gx*k,-gy*k,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);return n
def shade(n,dark,mid,hi,gloss):
    L=np.array([-.35,-.65,.68]);L/=np.linalg.norm(L);d=np.clip(n@L,0,1)
    H=L+np.array([0,0,1]);H/=np.linalg.norm(H);s=np.clip(n@H,0,1)
    t=np.clip((d-.15)/.6,0,1)[...,None];t=t*t*(3-2*t)
    col=np.array(dark)*(1-t)+np.array(mid)*t
    g=(s**28*gloss)[...,None];col=col*(1-g)+np.array(hi)*g
    rim=np.clip(n[...,1],0,1)[...,None]**3*.18;return col*(1-rim)+np.array(hi)*rim
def blur01(m,s,oy):return nd.shift(nd.gaussian_filter(m.astype(np.float32),s),(oy,0),order=1)
def aa(m):return np.clip(nd.gaussian_filter(m.astype(np.float32),1.2),0,1)[...,None]
def make(name,B,T):
    a=shade(light(puff(body,S*.12,16),1.0),*B)
    sh=(blur01(tick,20,20)*.42)[...,None];a=a*(1-sh)+np.array(B[0])*.45*sh
    b=shade(light(puff(tick,W*.42,7),1.0),*T);t=aa(tick);a=a*(1-t)+b*t
    al=aa(body)[...,0];ds=blur01(body,26,26)*.28
    A=al+ds*(1-al);rgb=(a*al[...,None]+np.array([21,18,12])*(ds*(1-al))[...,None])/np.maximum(A,1e-4)[...,None]
    o=np.dstack([np.clip(rgb,0,255),A*255]).round().astype(np.uint8);Image.fromarray(o,'RGBA').resize((512,512),Image.LANCZOS).save(name, quality=90)
make('badge-yellow.webp',([176,100,0],[255,190,8],[255,247,205],.75),([0,0,0],[44,38,28],[190,180,160],.6))
make('badge-black.webp',([4,3,2],[46,40,30],[215,200,170],.55),([190,115,0],[255,194,20],[255,250,220],.6))
