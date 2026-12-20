import numpy as np, cv2, json, math
from shapely.geometry import Polygon, mapping
from shapely.ops import unary_union
W,S,E,N=25.33,-10.80,25.56,-10.65; w,h=2560,1699
def my(lat): return math.log(math.tan(math.pi/4+math.radians(lat)/2))
def iy(m): return math.degrees(2*math.atan(math.exp(m))-math.pi/2)
def ll(x,y): return (round(W+(E-W)*x/w,5), round(iy(my(N)-(my(N)-my(S))*y/h),5))
m=np.load('m25.npy')
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8))
m[1180:1370,1800:2020]=0  # airport apron
cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
ps=[]
for c in cs:
    if cv2.contourArea(c)<6000: continue
    c=cv2.approxPolyDP(c,3,True)[:,0,:]
    if len(c)<4: continue
    ps.append(Polygon([ll(float(x),float(y)) for x,y in c]).buffer(0))
fc=json.load(open('/tmp/build/ai-supply-chain-map/data/features.geojson'))
manual=[__import__('shapely.geometry',fromlist=['shape']).shape(f['geometry']) for f in fc['features'] if f['properties']['kind']=='pit']
u=unary_union(ps+manual).simplify(0.00008)
gj={"type":"FeatureCollection","features":[{"type":"Feature","properties":{"kind":"disturbed"},"geometry":mapping(g)} for g in (u.geoms if hasattr(u,'geoms') else [u])]}
json.dump(gj,open('/tmp/build/ai-supply-chain-map/data/disturbed-2025.geojson','w'))
print(len(gj['features']), round(u.area*111.32*math.cos(math.radians(10.72))*110.6,1),'km2')
