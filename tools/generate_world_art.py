from pathlib import Path
import numpy as np
import cv2
from PIL import Image
from scipy.spatial import cKDTree

W, H = 3120, 1800
rng = np.random.default_rng(20261228)

def noise(scales):
    out = np.zeros((H, W), np.float32)
    total = 0.0
    for gw, gh, amp in scales:
        small = rng.random((gh, gw), dtype=np.float32)
        out += cv2.resize(small, (W, H), interpolation=cv2.INTER_CUBIC) * amp
        total += amp
    return out / total

X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
poly = np.array([
    [1716,118],[1930,142],[2180,220],[2440,350],[2700,520],[2964,742],
    [2700,960],[2440,1130],[2180,1260],[1930,1340],[1716,1366],
    [1490,1340],[1240,1260],[990,1130],[730,960],[468,742],
    [730,520],[990,350],[1240,220],[1490,142]
], np.int32)
land8 = np.zeros((H,W), np.uint8)
cv2.fillPoly(land8, [poly], 255)
land = cv2.GaussianBlur(land8, (0,0), 1.4).astype(np.float32)/255
inside = cv2.distanceTransform(land8, cv2.DIST_L2, 5)
outside = cv2.distanceTransform(255-land8, cv2.DIST_L2, 5)
signed = inside-outside

n1 = noise(((6,4,1),(18,12,.55),(48,32,.28),(130,86,.14),(330,220,.08),(780,500,.04)))
n2 = noise(((12,8,1),(36,24,.5),(100,66,.22),(300,190,.08)))
near = np.clip(1-outside/260, 0, 1)
water = np.zeros((H,W,3), np.float32)
water[:,:,0] = 4 + 5*n1 + 5*near + 5*n2
water[:,:,1] = 56 + 20*n1 + 60*near + 10*n2
water[:,:,2] = 128 + 28*n1 + 32*near + 12*n2
# Irregular caustic cells: warped Voronoi edges, softened and faded into deep water.
seeds = np.column_stack([rng.uniform(0,W,950), rng.uniform(0,H,950)]).astype(np.float32)
cw,ch = 780,450
gx,gy = np.meshgrid(np.linspace(0,W-1,cw), np.linspace(0,H-1,ch))
d,_ = cKDTree(seeds).query(np.column_stack([gx.ravel(),gy.ravel()]), k=2, workers=-1)
edge = np.exp(-((d[:,1]-d[:,0]).reshape(ch,cw)/5.5)**2)
edge = cv2.resize(edge.astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)
edge = cv2.GaussianBlur(edge,(0,0),3.5)
caustic = edge*np.clip((outside-12)/70,0,1)*np.exp(-outside/760)
water += caustic[:,:,None]*np.array([18,48,58],np.float32)
water += (n2-.5)[:,:,None]*np.array([8,13,16],np.float32)

# Warm, richly varied sand with broad wind-shaped dunes and fine granular detail.
sn = noise(((7,5,1),(20,14,.6),(54,36,.32),(140,90,.16),(360,230,.09),(800,520,.05)))
wind = .5+.5*np.sin((X*.006 + Y*.003 + n1*2.3)*2.4)
sand = np.zeros((H,W,3),np.float32)
sand[:,:,0] = 218+36*sn+9*wind
sand[:,:,1] = 148+39*sn+10*wind
sand[:,:,2] = 59+25*sn+4*wind
dunes = np.sin((Y*.010 + np.sin(X*.0022)*1.8 + n1*2.1)*2.0)
dune_mask = np.exp(-(dunes/.22)**2)*np.clip((sn-.25)*1.3,0,1)*.055
sand += dune_mask[:,:,None]*np.array([48,35,18],np.float32)
grain = rng.normal(0,7.5,(H,W)).astype(np.float32)
sand += grain[:,:,None]*np.array([1,.82,.58],np.float32)
# Thousands of tiny, low-contrast mineral grains.
speck = (rng.random((H,W))>.992).astype(np.float32)
speck = cv2.GaussianBlur(speck,(3,3),.6)
sand += speck[:,:,None]*np.array([13,9,4],np.float32)
# Natural, warm pebbles; restrained so the resource sprites remain the focal points.
for _ in range(1450):
    x=int(rng.integers(480,3000)); y=int(rng.integers(130,1380))
    if land8[y,x] == 0: continue
    rx=int(rng.integers(2,7)); ry=max(1,int(rx*rng.uniform(.45,.78)))
    angle=float(rng.uniform(-25,25))
    cv2.ellipse(sand,(x+1,y+2),(rx+1,ry+1),angle,0,360,(151,108,61),-1,cv2.LINE_AA)
    cv2.ellipse(sand,(x,y),(rx,ry),angle,0,360,(197,151,89),-1,cv2.LINE_AA)
    cv2.line(sand,(x-rx//2,y-1),(x+rx//2,y-2),(238,190,118),1,cv2.LINE_AA)

# River centerline follows the existing playable river and bridge coordinates.
segments = [
 ((2184,352),(2160,420),(2130,458),(2108,470)),
 ((2108,470),(2058,510),(1990,535),(1948,546)),
 ((1948,546),(1860,566),(1770,574),(1707,582)),
 ((1707,582),(1618,602),(1535,620),(1476,622)),
 ((1476,622),(1422,638),(1372,674),(1334,707)),
 ((1334,707),(1305,754),(1280,798),(1266,829)),
 ((1266,829),(1238,879),(1208,919),(1179,942)),
 ((1179,942),(1128,982),(1065,1000),(1000,1008))
]
path=[]
for p0,p1,p2,p3 in segments:
    for t in np.linspace(0,1,110,endpoint=False):
        u=1-t
        path.append((int(u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0]),
                     int(u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1])))
path.append(segments[-1][-1])
river8=np.zeros((H,W),np.uint8)
cv2.polylines(river8,[np.array(path,np.int32)],False,255,158,cv2.LINE_AA)
river=cv2.GaussianBlur(river8,(0,0),1.5).astype(np.float32)/255
river_dist=cv2.distanceTransform(255-river8,cv2.DIST_L2,5)
river_noise=noise(((9,6,1),(28,18,.5),(76,50,.2),(200,130,.08)))
river_rgb=np.zeros((H,W,3),np.float32)
river_rgb[:,:,0]=7+11*river_noise
river_rgb[:,:,1]=111+42*river_noise
river_rgb[:,:,2]=139+42*river_noise
flow=np.sin((X*.010+Y*.006+river_noise*2.2)*3)
river_rgb += np.exp(-(flow/.2)**2)[:,:,None]*np.array([5,13,12],np.float32)
river_rgb += (edge*.08)[:,:,None]*np.array([18,45,50],np.float32)

# Feathered wet sand, shallow-water halo and broken foam: all in one raster image.
wet=np.exp(-np.maximum(signed,0)/42)*(land8>0)
sand=sand*(1-wet[:,:,None]*.42)+np.array([169,151,101],np.float32)*wet[:,:,None]*.42
img=water*(1-land[:,:,None])+sand*land[:,:,None]
river_bank=np.exp(-river_dist/72)*(land8>0)*.38
img=img*(1-river_bank[:,:,None])+np.array([105,165,139],np.float32)*river_bank[:,:,None]
img=img*(1-river[:,:,None])+river_rgb*river[:,:,None]
foam=np.exp(-((river_dist-79)/2.8)**2)*np.clip(noise(((18,12,1),(54,36,.4),(150,100,.1)))*1.2,0,1)*.11
img=img*(1-foam[:,:,None])+np.array([211,220,184],np.float32)*foam[:,:,None]
coast=np.exp(-np.abs(signed)/13)*.11
img=img*(1-coast[:,:,None])+np.array([163,190,148],np.float32)*coast[:,:,None]
img=np.clip(img,0,255).astype(np.uint8)
out=Path("public/assets/tiles/desert_world_art_v2.webp")
out.parent.mkdir(parents=True,exist_ok=True)
Image.fromarray(img,"RGB").save(out,"WEBP",quality=93,method=6)
print(f"Generated {out} ({out.stat().st_size} bytes)")

# Trigger generation on the branch now that the workflow is enabled on the default branch.

# Regenerate after workflow push-conflict fix.
