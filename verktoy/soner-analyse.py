"""Regner ut soneinndelingen i site/index.html (SONER_STD).
Bruk: python3 verktoy/soner-analyse.py site/adresser.txt
Simulerer sesonger med blomster på tilfeldige adresser, setter sammen turer som turForslag() i appen
(30 blomster per bil, nabosoner maks 8 km fra hverandre) og flytter postnumre mellom nabosoner
så lenge det gir færre kilometer (luftlinje) og turer. Tar noen minutter."""
import sys,math,random,collections,json
random.seed(1)
P=collections.defaultdict(list)
for l in open(sys.argv[1],encoding='utf8'):
  p=l.rstrip('\n').split('|')
  if len(p)<3:continue
  for it in p[2].split(','):
    n,la,lo=it.split(':');P[p[0]].append((int(la)/1e5,int(lo)/1e5))
LAT0=59.1
def xy(a):return ((a[1])*111.32*math.cos(math.radians(LAT0)),a[0]*110.57)
X={k:[xy(a) for a in v] for k,v in P.items()}
def dist(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
# adjacency via grid 0.35 km
G=collections.defaultdict(set);C=0.35
for k,v in X.items():
  for x,y in v:G[(int(x//C),int(y//C))].add(k)
adj=collections.defaultdict(collections.Counter)
for (i,j),ks in G.items():
  near=set()
  for di in(-1,0,1):
    for dj in(-1,0,1):near|=G.get((i+di,j+dj),set())
  for a in ks:
    for b in near:
      if a!=b:adj[a][b]+=1
def route(pts):
  # NN + 2opt open path length
  if len(pts)<2:return 0
  rest=pts[1:];path=[pts[0]]
  while rest:
    j=min(range(len(rest)),key=lambda i:dist(path[-1],rest[i]));path.append(rest.pop(j))
  imp=True
  while imp:
    imp=False
    for i in range(len(path)-2):
      for j in range(i+2,len(path)-1):
        if dist(path[i],path[i+1])+dist(path[j],path[j+1])>dist(path[i],path[j])+dist(path[i+1],path[j+1])+1e-9:
          path[i+1:j+1]=reversed(path[i+1:j+1]);imp=True
  return sum(dist(path[i],path[i+1]) for i in range(len(path)-1))
def zonecost(pcs,m=25,s=12):
  pts=[p for k in pcs for p in X[k]]
  return sum(route(random.sample(pts,min(m,len(pts)))) for _ in range(s))/s
def cent(pcs):
  pts=[p for k in pcs for p in X[k]];return (sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts)),len(pts)
OLD=[l.split(' ') for l in """3748
3721
3720 3729 3731 3728
3718 3723 3726 3727 3741 3742 3743 3744
3716 3717 3719
3714 3715 3722 3724 3725 3747
3730 3732 3733 3734 3746
3711 3712 3713 3736
3735 3737 3738 3740
3739 3965
3910 3911 3912 3913 3914 3919
3915 3916 3917 3918 3920 3921 3922 3924 3925 3933
3944 3946 3948
3928 3929 3930 3931 3936 3937
3940 3941 3942 3943
3947 3949 3950
3960 3961 3962
3970
3967
3766 3790
3770 3772
3780 3781 3783
3788 4990""".split('\n')]
def ward(K,cap):
  Z={k:[k] for k in X}
  CE={k:cent([k]) for k in X}
  while len(Z)>K:
    best=None
    keys=list(Z)
    for i,a in enumerate(keys):
      (ca,na)=CE[a]
      nb=set()
      for k in Z[a]:
        for o in adj[k]:
          for b in keys:
            if o in Z[b] and b!=a: nb.add(b)
      if not nb: # isolated: nearest
        nb={min((b for b in keys if b!=a),key=lambda b:dist(CE[b][0],ca))}
      for b in nb:
        if b<=a and a in nb: pass
        (cb,nb_)=CE[b]
        if na+nb_>cap:continue
        c=na*nb_/(na+nb_)*dist(ca,cb)**2
        if best is None or c<best[0]:best=(c,a,b)
    if not best:break
    _,a,b=best;Z[a]+=Z.pop(b);CE[a]=cent(Z[a]);del CE[b]
  return list(Z.values())
def report(zs,name):
  cs=[zonecost(z) for z in zs];ns=[cent(z)[1] for z in zs]
  print(name,len(zs),'snitt km/25 lev %.1f'%(sum(cs)/len(cs)),'vektet %.1f'%(sum(c*n for c,n in zip(cs,ns))/sum(ns)),'maks %.1f'%max(cs),'str min/maks',min(ns),max(ns))
  return cs

import sys,math,random
LAGER=xy((59.112,9.667))
def order_zones(zs):
  # open path through zone centroids, start at the zone farthest from lager, NN + 2opt
  C=[cent(z)[0] for z in zs]
  s=max(range(len(zs)),key=lambda i:dist(C[i],LAGER))
  idx=list(range(len(zs)));path=[s];idx.remove(s)
  while idx:
    j=min(idx,key=lambda i:dist(C[path[-1]],C[i]));path.append(j);idx.remove(j)
  imp=True
  while imp:
    imp=False
    for i in range(len(path)-2):
      for j in range(i+2,len(path)-1):
        if dist(C[path[i]],C[path[i+1]])+dist(C[path[j]],C[path[j+1]])>dist(C[path[i]],C[path[j]])+dist(C[path[i+1]],C[path[j+1]])+1e-9:
          path[i+1:j+1]=reversed(path[i+1:j+1]);imp=True
  return [zs[i] for i in path]
def trips(zs,flowers,cap=30,maxgap=8):
  # flowers: list of (postnr,pt). Policy: consecutive zones merged while sum<=cap and centroid gap<=maxgap km
  zi={p:i for i,z in enumerate(zs) for p in z}
  per=[[] for _ in zs]
  for p,pt in flowers:per[zi[p]].append(pt)
  C=[cent(z)[0] for z in zs]
  out=[];cur=[];last=None
  for i,f in enumerate(per):
    if not f:continue
    while len(f)>cap: # big zone: own trips, split by angle around centroid
      c=C[i];f=sorted(f,key=lambda q:math.atan2(q[1]-c[1],q[0]-c[0]))
      k=math.ceil(len(f)/cap);sz=math.ceil(len(f)/k);out.append(f[:sz]);f=f[sz:]
    if cur and len(cur)+len(f)<=cap and dist(C[last],C[i])<=maxgap:cur+=f
    else:
      if cur:out.append(cur)
      cur=list(f)
    last=i
  if cur:out.append(cur)
  return out
def cost(tr):return sum(route([LAGER]+t) for t in tr)
def season(N,seed):
  r=random.Random(seed);allp=[(k,p) for k,v in X.items() for p in v];return r.sample(allp,N)
def evalz(zs,name,N=700,seeds=(1,2,3),cap=30,merge=True):
  tot=0;nt=0
  for s in seeds:
    f=season(N,s);tr=trips(zs,f,cap,8 if merge else -1);tot+=cost(tr);nt+=len(tr)
  print(f'{name}: {len(zs)} soner, {nt/len(seeds):.1f} turer, {tot/len(seeds):.0f} km totalt');return tot/len(seeds)

def tripsB(zs,flowers,cap=30,maxgap=8):
  zi={p:i for i,z in enumerate(zs) for p in z}
  per=[[] for _ in zs]
  for p,pt in flowers:per[zi[p]].append(pt)
  C=[cent(z)[0] for z in zs];out=[]
  # full loads of big zones first
  for i,f in enumerate(per):
    if len(f)>cap:
      c=C[i];f.sort(key=lambda q:math.atan2(q[1]-c[1],q[0]-c[0]))
      k=len(f)//cap
      # take k full trips, leave remainder
      for j in range(k):out.append(f[j*cap:(j+1)*cap])
      per[i]=f[k*cap:]
  left={i for i,f in enumerate(per) if f}
  while left:
    s=max(left,key=lambda i:dist(C[i],LAGER));t=list(per[s]);left.remove(s);mem=[s]
    while True:
      cand=[i for i in left if len(t)+len(per[i])<=cap and min(dist(C[i],C[m]) for m in mem)<=maxgap]
      if not cand:break
      j=min(cand,key=lambda i:min(dist(C[i],C[m]) for m in mem));t+=per[j];left.remove(j);mem.append(j)
    out.append(t)
  return out
def ev(zs,name,pol,Ns=(300,700,1000),seeds=(1,2,3,4)):
  res=[]
  for N in Ns:
    tot=0;nt=0
    for s in seeds:
      f=season(N,s);tr=pol(zs,f);tot+=cost(tr);nt+=len(tr)
    res.append(f'N={N}: {nt/len(seeds):.1f} turer {tot/len(seeds):.0f} km')
  print(name,len(zs),' | '.join(res))
def nomerge(zs,f):return trips(zs,f,30,-1)

import time
CAP=3600
SAMP=[(N,season(N,s)) for N in (300,700,1000) for s in (11,12,13)]
def obj(zs):
  km=0;nt=0
  for N,f in SAMP:tr=tripsB(zs,f);km+=cost(tr);nt+=len(tr)
  return (km+10*nt)/len(SAMP),km/len(SAMP),nt/len(SAMP)
def connected(z):
  z=set(z);
  if len(z)<=1:return True
  st=[next(iter(z))];seen={st[0]}
  while st:
    a=st.pop()
    for b in adj[a]:
      if b in z and b not in seen:seen.add(b);st.append(b)
  return len(seen)==len(z)
def search(zs,iters=3):
  zs=[list(z) for z in zs];best=obj(zs)[0]
  for it in range(iters):
    imp=0
    for i in range(len(zs)):
      for p in list(zs[i]):
        if p not in zs[i] or len(zs[i])==1:continue
        for j in range(len(zs)):
          if j==i or not any(q in adj[p] for q in zs[j]):continue
          a=[q for q in zs[i] if q!=p]
          if not connected(a):continue
          cand=[list(z) for z in zs];cand[i]=a;cand[j]=cand[j]+[p]
          if cent(cand[j])[1]>CAP:continue
          v=obj(cand)[0]
          if v<best-0.5:best=v;zs=cand;imp+=1;break
    # try merging adjacent pairs
    for i in range(len(zs)):
      for j in range(i+1,len(zs)):
        if i>=len(zs) or j>=len(zs):continue
        if not any(q in adj[p] for p in zs[i] for q in zs[j]):continue
        if len(zs)<=20:continue
        cand=[z for k,z in enumerate(zs) if k not in(i,j)]+[zs[i]+zs[j]]
        if cent(cand[-1])[1]>CAP:continue
        v=obj(cand)[0]
        if v<best-0.5:best=v;zs=cand;imp+=1
    print('iter',it,'forbedringer',imp,'mål %.1f'%best,len(zs),flush=True)
    if not imp:break
  return zs

if __name__=="__main__":
  z=order_zones(search(OLD,6))[::-1]
  SAMP=[(N,season(N,s)) for N in (200,400,700,1000,1300) for s in (101,102,103,104)]
  print('nye soner: %.0f km %.1f turer'%obj(z)[1:])
  O=order_zones(OLD);print('gamle soner: %.0f km %.1f turer'%obj(O)[1:])
  for i,zz in enumerate(z,1):print(i,' '.join(sorted(zz)),cent(zz)[1],'adresser')