import numpy as np, cv2
from PIL import Image
def mask(f,pct):
    a=np.asarray(Image.open(f)).astype(np.float32)
    b=a.mean(2); r,g,bl=a[...,0],a[...,1],a[...,2]
    # bare/pit: bright, and low saturation-ish (beige/white) relative to red soil
    sat=(a.max(2)-a.min(2))/(a.max(2)+1)
    t=np.percentile(b,pct)
    m=((b>t)).astype(np.uint8)
    m=cv2.GaussianBlur(m.astype(np.float32),(0,0),4)>0.45
    m=m.astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((9,9),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(m)
    keep=np.zeros_like(m)
    for i in range(1,n):
        if st[i,4]>4000: keep[lab==i]=1
    return keep
m25=mask('frame10.jpg',86); m17=mask('s2017.jpg',86)
np.save('m25.npy',m25); np.save('m17.npy',m17)
for nm,m in [('m25',m25),('m17',m17)]:
    im=np.asarray(Image.open('frame10.jpg' if nm=='m25' else 's2017.jpg')).copy()
    im[m==1]=im[m==1]*0.5+np.array([255,0,255])*0.5
    Image.fromarray(im.astype(np.uint8)).resize((1280,850)).save(nm+'.jpg')
