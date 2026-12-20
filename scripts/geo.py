import json, math
from shapely.geometry import Polygon, mapping
from shapely.ops import unary_union
W,S,E,N=25.33,-10.80,25.56,-10.65
w,h=2560,1699
def my(lat): return math.log(math.tan(math.pi/4+math.radians(lat)/2))
def iy(m): return math.degrees(2*math.atan(math.exp(m))-math.pi/2)
def ll(x,y): return (round(W+(E-W)*x/w,5), round(iy(my(N)-(my(N)-my(S))*y/h),5))
def poly(pts): return Polygon([ll(*p) for p in pts]).buffer(0)
F=[]
def add(kind,name,pts,**p):
    g=pts if hasattr(pts,"geom_type") else poly(pts)
    F.append({"type":"Feature","properties":{"kind":kind,"name":name,**p},"geometry":mapping(g)})
    return g
pits={
 "Northern pit and waste complex":[(680,620),(720,520),(770,460),(800,400),(1060,390),(1080,480),(1090,560),(1210,600),(1300,620),(1300,700),(1230,750),(1100,760),(1000,800),(900,790),(800,760),(700,720)],
 "South-western pit":[(90,1290),(80,1200),(90,1000),(110,880),(160,820),(250,800),(300,830),(320,900),(310,1000),(290,1100),(280,1300)],
 "Southern pit A":[(330,900),(420,880),(530,880),(600,950),(600,1080),(560,1110),(430,1100),(330,1080)],
 "Southern pit B":[(600,950),(700,900),(790,960),(800,1100),(720,1130),(620,1110)],
 "Pit by the processing plant":[(1100,1060),(1180,1050),(1200,1120),(1190,1200),(1130,1210),(1100,1150)],
 "City-edge pit (west)":[(1200,790),(1220,770),(1260,775),(1300,790),(1330,820),(1335,860),(1320,880),(1290,885),(1250,870),(1215,850),(1205,820)],
}
city25=poly([(1340,880),(1345,850),(1370,820),(1420,808),(1500,808),(1525,818),(1575,825),(1585,850),(1580,880),(1520,890),(1480,905),(1440,915),(1420,935),(1385,955),(1370,990),(1350,995),(1345,960),(1342,920)])
for k,v in pits.items(): add("pit",k,v)
add("pit","City-edge pit (east)",city25)
city17=poly([(1350,870),(1400,855),(1450,848),(1500,830),(1520,815),(1590,820),(1580,880),(1540,885),(1480,890),(1420,900),(1390,895),(1360,890)])
west17=poly([(1200,760),(1290,760),(1290,830),(1200,830)])
westnow=poly(pits["City-edge pit (west)"])
taken=unary_union([city25,westnow]).difference(unary_union([city17,west17])).buffer(-0.00005).buffer(0.00005)
add("taken","Built-up land now inside a pit (2017 → 2025)",taken)
ponds={
 "Turquoise ponds, north-east":[(1335,480),(1480,480),(1480,540),(1340,540)],
 "Green pond in the northern complex":[(540,560),(560,520),(600,515),(640,545),(640,575),(600,580),(560,585)],
 "Teal pond at the pit edge":[(1225,735),(1260,705),(1300,700),(1290,730),(1240,750)],
 "Tailings dam with green water":[(820,1240),(860,1200),(960,1200),(1000,1250),(980,1320),(900,1330),(830,1300)],
}
for k,v in ponds.items(): add("pond",k,v)
add("tailings","White tailings / stockpile",[(1105,345),(1150,330),(1225,330),(1230,380),(1215,440),(1170,440),(1110,420),(1100,380)])
json.dump({"type":"FeatureCollection","features":F},open('/tmp/build/ai-supply-chain-map/data/features.geojson','w'))
pts=[]
def pt(kind,name,x,y,**p): pts.append({"type":"Feature","properties":{"kind":kind,"name":name,**p},"geometry":{"type":"Point","coordinates":list(ll(x,y))}})
pt("label","Kolwezi city",2000,1000)
pt("label","Kolwezi airport",2250,1440)
pt("label","Industrial mine belt",650,830)
c=taken.centroid; pts.append({"type":"Feature","properties":{"kind":"label","name":"Homes → pit"},"geometry":{"type":"Point","coordinates":[round(c.x,5),round(c.y,5)]}})
print("taken area km2 ~", taken.area*(111.32*math.cos(math.radians(10.72)))*110.6)
print("frame corners", ll(0,0), ll(w,h))
