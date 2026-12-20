import rasterio, numpy as np
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from PIL import Image
import sys
scene=sys.argv[7] if len(sys.argv)>7 else "2025/7/S2B_35LLJ_20250713_0_L2A"
url="/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/35/L/LJ/"+scene+"/TCI.tif"
W,S,E,N=[float(x) for x in sys.argv[1:5]]
out=sys.argv[5]
with rasterio.open(url) as src:
    b3857=transform_bounds('EPSG:4326','EPSG:3857',W,S,E,N)
    res=float(sys.argv[6]) if len(sys.argv)>6 else 10
    w=int((b3857[2]-b3857[0])/res); h=int((b3857[3]-b3857[1])/res)
    from rasterio.transform import from_bounds as fb
    t=fb(*b3857,w,h)
    with WarpedVRT(src,crs='EPSG:3857',transform=t,width=w,height=h,resampling=Resampling.bilinear) as vrt:
        a=vrt.read()
print(a.shape,a.mean())
Image.fromarray(np.moveaxis(a,0,-1)).save(out,quality=88)
