"""Wiwe block, modelled from the owner's two photos. Usage: wiwe.py out.png day|night|corner width samples"""
import bpy, math, sys
from mathutils import Vector
out, mode, W, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
night = mode == 'night'; exporting = mode == 'export'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
F = 3.4; TOP = 3*F                      # storey height, wall top
def lin(h): return tuple(((int(h[i:i+2],16)/255)+.055)**2.4/1.055**2.4 if int(h[i:i+2],16)>10 else 0 for i in (1,3,5))+(1,)
def mat(n, col, rough=.7, metal=0, emit=0, bump=0, scale=40):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = emit
    if bump:
        t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        g = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(g.outputs['Position'], t.inputs['Vector'])
        u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02
        nt.links.new(t.outputs[0], u.inputs['Height']); nt.links.new(u.outputs[0], b.inputs['Normal'])
    return m
wall = mat('wall','#F6EDD6',.85,bump=.25); inner = mat('inner','#F0DDB4',.8,bump=.2); white = mat('white','#F3F2EC',.6)
quoin = mat('quoin','#E3E8EA',.8,bump=.3); black = mat('black','#0E0E0F',.35,.6); flower = mat('flower','#F7F5F0',.4)
glass = mat('glass','#1F7F5E',.12, emit=(.9 if night else 0)); pane = mat('pane','#1F7F5E',.1, emit=(1.3 if night else .06)); tile = mat('tile','#2A2422',.3); dark = mat('dark','#15201C',.25)
wood = mat('wood','#2B1710',.4); fascia = mat('fascia','#24282C',.4,.3); pave = mat('pave','#CDBFA8' if mode=='corner' else '#B9AFA0',.9,bump=.5,scale=8); ceil = mat('ceil','#F4EFE3',.8)
solar = mat('solar','#12305C',.15,.3); alu = mat('alu','#C6CCD2',.3,.9); silver = mat('silver','#D5DADD',.25,.8); leaf = mat('leaf','#3C7A2E',.7,bump=.8,scale=12); lamp = mat('lamp','#FFE3A8',.5,emit=(14 if night else 1.5))
def roofmat():
    m = mat('roof','#5A392C',.75); nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    g = N.new('ShaderNodeNewGeometry'); x = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], x.inputs[0])
    nx = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['True Normal'], nx.inputs[0])
    def M(op,a,c=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i,v in enumerate((a,c)):
            if v is None: continue
            if isinstance(v,(int,float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    row = M('FRACT', M('DIVIDE', x.outputs['Z'], .27))
    side = M('GREATER_THAN', M('ABSOLUTE', nx.outputs['X']), M('ABSOLUTE', nx.outputs['Y']))
    u = M('ADD', M('MULTIPLY', x.outputs['X'], M('SUBTRACT', 1, side)), M('MULTIPLY', x.outputs['Y'], side))
    rib = M('ABSOLUTE', M('SINE', M('MULTIPLY', u, math.pi/1.3)))
    h = M('ADD', M('SUBTRACT', 1, row), M('MULTIPLY', rib, .12))
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 1; bu.inputs['Distance'].default_value = .05
    L.new(h, bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.0; r.color_ramp.elements[0].color=lin('#5A3E44'); r.color_ramp.elements[1].position=1; r.color_ramp.elements[1].color=lin('#2A1B20')
    L.new(row, r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color']); return m
roof = roofmat()
def mesh(n, v, f, m):
    me = bpy.data.meshes.new(n); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(n, me); me.materials.append(m); C.objects.link(o); return o
def box(x0,x1,y0,y1,z0,z1,m,rx=0,rz=0):
    c = ((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); a,b,d = (x1-x0)/2,(y1-y0)/2,(z1-z0)/2
    o = mesh('b',[(sx*a,sy*b,sz*d) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m)
    o.location = c; o.rotation_euler = (rx,0,rz); return o
def plate(outer, holes, y, th, m):       # wall with holes, drawn in the x-z plane
    cu = bpy.data.curves.new('w','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=th/2
    for pts in [outer]+holes:
        s = cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for p,q in zip(s.points,pts): p.co=(q[0],q[1],0,1)
    cu.materials.append(m); o = bpy.data.objects.new('w',cu); o.rotation_euler=(math.pi/2,0,0); o.location=(0,y,0); C.objects.link(o)
def rect(x0,x1,z0,z1): return [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]
def tube(pts, r, m, cyc=False):
    cu = bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=0 if exporting else 2
    s = cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=cyc
    for p,q in zip(s.points,pts): p.co=(*q,1)
    cu.materials.append(m); C.objects.link(bpy.data.objects.new('t',cu))
AX0,AX1 = -2.05,2.3
def arch(z, inset=0):
    x0,x1 = AX0+inset, AX1-inset; sp, ap = z+2.35, z+2.95-inset; c=(x0+x1)/2; a=(x1-x0)/2
    # a wide shallow arc that meets the jambs at a clear corner, as on the building
    R=(a*a+(ap-sp)**2)/(2*(ap-sp)); t=math.asin(a/R)
    return [(x0,z+.12),(x1,z+.12)]+[(c+R*math.sin(t-2*t*i/40), ap-R+R*math.cos(t-2*t*i/40)) for i in range(41)]
RAIL=set()
TALL=[(-4.45,-3.8),(-2.95,-2.3)]; SM=(3.5,4.45)
holes=[]
for f in range(3):
    z=f*F; holes+=[arch(z)]+[rect(a,b,z+.55,z+2.6) for a,b in (TALL if f else [])]+[rect(*SM,z+1.45,z+2.4)]
plate(rect(-4.99,4.99,0,TOP), holes, .15, .3, wall)
def slats(x0,x1,z0,z1,y,m,n):
    for i in range(n): box(x0,x1,y-.012,y+.012,z0+(i+.04)*(z1-z0)/n,z0+(i+1.0)*(z1-z0)/n,m,rx=-.22)
def window(x0,x1,z0,z1,y,parts,opened=False,m=None):
    b=.055
    for a in (x0,x1-b): box(a,a+b,y-.05,y+.09,z0,z1,white)
    for a in (z0,z1-b): box(x0+.01,x1-.01,y-.045,y+.085,a,a+b,white)
    box(x0-.09,x1+.09,y-.14,y+.05,z0-.07,z0,white)
    box(x0,x1,y+.1,y+.13,z0,z1,dark)
    for (k,a,c,e,g) in parts:              # kind and its share of the opening
        X0,X1=x0+b+(x1-x0-2*b)*a, x0+b+(x1-x0-2*b)*c; Z0,Z1=z0+b+(z1-z0-2*b)*e, z0+b+(z1-z0-2*b)*g
        if k=='g': slats(X0,X1,Z0,Z1,y+.03,m or pane,max(3,round((Z1-Z0)/.17)))
        if k=='l':
            for i in range(6): zz=Z0+(i+.5)*(Z1-Z0)/6; box(X0,X1,y,y+.07,zz-.012,zz+.012,alu,rx=.5)
        if e>0: box(x0+.01,x1-.01,y-.045,y+.09,Z0-b/2,Z0+b/2,white)
        if a>0: box(X0-b/2,X0+b/2,y-.05,y+.09,z0,z1,white)
    if opened:                             # green casements standing open
        for s,x in((-1,x0),(1,x1)):
            w=.36; o=box(0,w,-.02,.02,z0+.03,z1-.03,pane); piv=.75
            o.location=(x+s*math.cos(piv)*w/2,y-.05-math.sin(piv)*w/2,(z0+z1)/2); o.rotation_euler=(0,0,s*-piv if s>0 else piv)
            for zz in(z0+.03,z1-.03):
                q=box(0,w,-.03,.03,zz-.02,zz+.02,white); q.location=(o.location.x,o.location.y,zz); q.rotation_euler=o.rotation_euler
def scroll(cx,z0,y):                       # wrought-iron panel with white flowers
    h=.78
    for s in(-1,1):
        for (ox,oz,r,d) in((.13,.17,.10,1),(.13,.58,.10,-1),(.07,.38,.06,1)):
            tube([(cx+s*(ox-(r*(1-i/30))*math.cos(i*.42)),y,z0+oz+d*(r*(1-i/30))*math.sin(i*.42)) for i in range(24)],.011,black)
    tube([(cx,y,z0),(cx,y,z0+h)],.012,black)
    for (dx,dz) in((0,.70),(-.17,.50),(.17,.50),(0,.36),(-.14,.18),(.14,.18)):
        for k in range(5):
            a=k*2*math.pi/5+.3; bpy.ops.mesh.primitive_uv_sphere_add(segments=5 if exporting else 8,ring_count=3 if exporting else 6,radius=.028,location=(cx+dx+.03*math.cos(a),y-.025,z0+dz+.03*math.sin(a))); o=bpy.context.object; o.scale=(1,.4,1); o.data.materials.append(flower)
for f in range(3):
    z=f*F
    for a,b in (TALL if f else []): window(a,b,z+.55,z+2.6,.02,[('g',0,1,0,.42),('g',0,1,.42,1)])
    window(*SM,z+1.45,z+2.4,.02,[('g',0,.5,0,1),('g',.5,1,0,1)])
    # the balcony recess
    D=2.0; box(-4.7,4.7,D,D+.15,z,z+F,inner); box(AX0-.12,AX0,.3,D,z,z+F,inner); box(AX1,AX1+.12,.3,D,z,z+F,inner)
    box(-4.7,4.7,.28,D,z-.02,z+.12,tile); box(-4.7,4.7,.28,D,z+F-.25,z+F-.02,ceil)
    if 1:
        box(-1.72,-.4,D-.06,D,z+.12,z+2.5,black); box(-1.62,-.5,D-.1,D-.04,z+.12,z+2.4,wood)
        for px in(-1.5,-1.0):
            for pz in(.35,1.35): box(px,px+.4,D-.12,D-.09,z+pz,z+pz+.8,mat('w2','#3A221B',.35))
        window(1.0,2.15,z+1.35,z+2.35,D-.12,[('l',0,.5,0,1),('g',.5,1,0,1)])
        rl0=set(o.name for o in C.objects); y=.06; RX0=AX0 if f else -.3; box(RX0-.02,AX1+.02,y-.03,y+.03,z+1.12,z+1.17,black); box(RX0-.02,AX1+.02,y-.02,y+.02,z+.24,z+.27,black)
        ps=[-1.3,.12,1.55] if f else [.35,1.55]; n=36
        for i in range(n+1):
            x=AX0+(AX1-AX0)*i/n
            if x>=RX0-.01 and min(abs(x-p) for p in ps)>.27: box(x-.011,x+.011,y-.011,y+.011,z+.12,z+1.13,black)
        for p in ps: scroll(p,z+.3,y)
        RAIL|=set(o.name for o in C.objects)-rl0
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.11,location=(0,1.1,z+F-.32)); bpy.context.object.data.materials.append(lamp)
    if night or mode!='x':
        l=bpy.data.lights.new('l','POINT'); l.energy=150 if night else 16; l.color=(1,.84,.62); l.shadow_soft_size=.2; o=bpy.data.objects.new('l',l); o.location=(0,1.0,z+F-.55); C.objects.link(o)
# lettering between the two upper balconies
t=bpy.data.curves.new('sign','FONT'); t.body='WIWE   HOUSE'; t.size=.34; t.extrude=.03; t.align_x='CENTER'; t.font=bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'); t.materials.append(silver)
o=bpy.data.objects.new('sign',t); o.rotation_euler=(math.pi/2,0,0); o.location=(0,-.05,2*F-.28); C.objects.link(o)
# side wings, set back
LX,RX,YW,YB=-10.3,10.7,1.7,12.5
for x0,x1,ws in((LX,-5,[(-8.6,-7.3)]),(5,RX,[(7.4,8.7)])):
    plate(rect(x0,x1,0,TOP),[rect(a,b,f*F+1.25,f*F+2.35) for f in range(3) for a,b in ws],YW,.3,wall)
    for f in range(3):
        for a,b in ws: window(a,b,f*F+1.25,f*F+2.35,YW-.13,[('g',0,.5,0,1),('g',.5,1,0,1)])
for f in range(3):                      # small window on the return wall
    box(-5.05,-5,.62,1.2,f*F+1.6,f*F+2.3,white); box(-5.07,-5.03,.68,1.14,f*F+1.66,f*F+2.24,dark); box(5,5.05,.62,1.2,f*F+1.6,f*F+2.3,white); box(5.03,5.07,.68,1.14,f*F+1.66,f*F+2.24,dark)
box(LX,LX+.2,YW,YB,0,TOP,wall); box(-5,-4.8,.02,YW+.4,0,TOP,wall); box(4.8,5,.02,YW+.4,0,TOP,wall); box(LX,RX,YB-.2,YB,0,TOP,wall)
# right side with its windows and air conditioners
def sidewin(y,f):
    z=f*F+1.1; box(RX,RX+.06,y-.62,y+.62,z-.05,z+1.35,white); box(RX+.03,RX+.08,y-.55,y-.03,z,z+1.3,pane); box(RX+.03,RX+.08,y+.03,y+.55,z,z+1.3,pane)
for f in range(3):                      # windows on the back wall (guessed: it is not in the photos or video)
    for x in(-7,-3.4,.2,3.8,7.4):
        z=f*F+1.25; box(x-.65,x+.65,YB,YB+.06,z-.05,z+1.15,white); box(x-.58,x-.04,YB+.03,YB+.08,z,z+1.1,pane); box(x+.04,x+.58,YB+.03,YB+.08,z,z+1.1,pane)
box(RX-.2,RX,YW,YB,0,TOP,wall)
for f in range(3):
    for y in(4.3,10.3): sidewin(y,f)
    for y in(7.1+.35*(f-1),): box(RX,RX+.38,y-.45,y+.45,f*F+1.0,f*F+1.65,white); box(RX+.36,RX+.4,y-.3,y+.2,f*F+1.07,f*F+1.58,dark)
# corner blocks
def quoins(x,y,s):
    x+=s*.03
    n=26; h=TOP/n
    for i in range(n): w=.44 if i%2 else .30; box(min(x,x-s*w),max(x,x-s*w),y-.07,y+.4,i*h+.012,(i+1)*h-.012,quoin)
quoins(-5,0,-1); quoins(5,0,1); quoins(LX,YW-.15,-1); quoins(RX,YW-.15,1)
for i in range(26): h=TOP/26; w=.5 if i%2 else .34; box(RX-.05,RX+.07,YW-.2,YW+w,i*h+.012,(i+1)*h-.012,quoin)
# cornice and gutter
def cornice(x0,x1,y0,y1):
    for z0,z1,e in((0,.14,.06),(.14,.30,.14),(.30,.44,.26)): box(x0-e,x1+e,y0-e,y1+e,TOP+z0,TOP+z1,white)
    box(x0-.42,x1+.42,y0-.42,y1+.42,TOP+.44,TOP+.60,fascia)
cornice(-5,5,0,3); cornice(LX,RX,YW-.15,YB)
# hipped roofs
def hip(x0,x1,y0,y1,z,p):
    w=(x1-x0)/2; d=(y1-y0)/2; r=min(w,d); h=r*p; cx=(x0+x1)/2
    v=[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z),(cx,y0+r,z+h),(cx,y1-r,z+h)]
    if w>d: v[4:]=[(x0+r,(y0+y1)/2,z+h),(x1-r,(y0+y1)/2,z+h)]
    mesh('hip',v,[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)] if d>=w else [(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)],roof)
    for a,b in(((0,4),(1,4),(4,5)) if d>=w else ((0,4),(1,5),(4,5))): tube([v[a],v[b]],.075,roof)
Z=TOP+.6; P=.6
hip(LX-.45,RX+.45,YW-.6,YB+.45,Z,P); hip(-5.45,5.45,-.45,7.6,Z,P*.97)
# solar panels on the upper front slope
import mathutils
sl=math.atan(P); y0=YW-.6
def panel(cx,dist,w,l):
    yy=y0+dist*math.cos(sl); zz=Z+dist*math.sin(sl)+.12
    for (hw,hl,dz,m) in((w/2,l/2,0,alu),(w/2-.04,l/2-.04,.02,solar)):
        o=box(-hw,hw,-hl,hl,-.02,.02,m); o.rotation_euler=(sl,0,0); o.location=(cx,yy-dz*math.sin(sl),zz+dz*math.cos(sl))
    for i in(1,2,3):
        o=box(-w/2+.04,w/2-.04,-.008,.008,-.005,.005,alu); o.rotation_euler=(sl,0,0); d=dist-l/2+l*i/4; o.location=(cx,y0+d*math.cos(sl)-.045*math.sin(sl),Z+d*math.sin(sl)+.12+.045*math.cos(sl))
for i in range(12): panel(-4.65+i*.82+(.2 if i>4 else 0),5.95,.79,1.45)
import mathutils
p0=Vector((.35,5.15,Z+5.1*P)); p1=Vector((5.0,.1,Z+.4*P)); q=(p1-p0).normalized(); nrm=Vector((math.sin(sl),0,math.cos(sl))); q=(q-nrm*q.dot(nrm)).normalized(); side=nrm.cross(q)
for i in range(5):
    c=p0+q*(.75+i*1.03)-side*(-.62)+nrm*.16
    M4=mathutils.Matrix((q,side,nrm)).transposed().to_4x4()
    for hw,hl,dz,m in((.5,.62,0,alu),(.46,.58,.025,solar)):
        o=box(-hw,hw,-hl,hl,-.02,.02,m); o.rotation_euler=M4.to_euler(); o.location=c+nrm*dz
# ---- the compound, from the drone footage ----
HOUSE=set(o.name for o in C.objects); GATE=set()
if mode in('corner','export'):
    yel=mat('panel','#EFD79A',.85); blu=mat('pillar','#7F9FCB',.7); iron=black; yard=mat('yard','#AEB4B6',.9,bump=.4,scale=2)
    gcyl=mat('gas','#2E62A8',.4); plastic=mat('plastic','#16181A',.5); orange=mat('orange','#D98A2B',.6); bench=mat('bench','#8C7F73',.8); drain=mat('drain','#2C2A28',.9); road=mat('road','#D9CCB6',.95)
    # corners, clockwise from the front left; the gate is between G0 and G1
    A=(-13,-9); G0=(10.2,-9); G1=(14.4,-9); K=(16.8,-6.6); B=(15,14); E=(-12.4,14)
    def seg(p,q,z0,z1,th,m,off=0):
        L=math.dist(p,q); a=math.atan2(q[1]-p[1],q[0]-p[0]); o=box(-L/2,L/2,-th/2,th/2,z0,z1,m); o.location=((p[0]+q[0])/2-math.sin(a)*off,(p[1]+q[1])/2+math.cos(a)*off,(z0+z1)/2); o.rotation_euler=(0,0,a)
    def lerp(p,q,t): return (p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t)
    def post(p,h=2.35,w=.24): box(p[0]-w,p[0]+w,p[1]-w,p[1]+w,0,h,blu); box(p[0]-w-.05,p[0]+w+.05,p[1]-w-.05,p[1]+w+.05,h,h+.09,blu)
    def run(p,q,rail,h=1.55):
        n=max(1,round(math.dist(p,q)/3.2))
        for k in range(n):
            a,b=lerp(p,q,k/n),lerp(p,q,(k+1)/n); seg(a,b,0,h,.18,yel); seg(a,b,h,h+.07,.26,white); post(a)
            if rail:                      # curved ironwork on top of the wall
                pts=[(*lerp(a,b,t/10),h+.2+.62*math.sin(math.pi*t/10)) for t in range(11)]; tube(pts,.022,iron)
                for t in range(1,20):
                    c=lerp(a,b,t/20); top=h+.2+.62*math.sin(math.pi*t/20); box(c[0]-.012,c[0]+.012,c[1]-.012,c[1]+.012,h,top+.12,iron)
    run(A,G0,1); run(G1,K,1); run(K,B,1); run(B,E,0,2.2); run(E,A,0,1.9)
    for p in(G0,G1): post(p,2.75,.32)
    g0=set(o.name for o in C.objects)
    # sliding gate
    box(G0[0]+.3,G1[0]-.3,-9.05,-8.97,.08,2.05,iron)
    for k in range(24): x=G0[0]+.38+k*(G1[0]-G0[0]-.76)/23; box(x-.02,x+.02,-9.1,-8.95,.08,2.4,iron)
    for z in(1.75,2.05): box(G0[0]+.3,G1[0]-.3,-9.1,-8.95,z,z+.04,alu)
    for k in range(9): x=G0[0]+.7+k*.38; tube([(x-.12,-9.11,1.8),(x+.12,-9.11,2.03)],.012,alu); tube([(x+.12,-9.11,1.8),(x-.12,-9.11,2.03)],.012,alu)
    GATE=set(o.name for o in C.objects)-g0
    # paved yard, the drain along the side road and the two sand roads
    mesh('yard',[(p[0],p[1],.02) for p in(A,G0,G1,K,B,E)],[(0,1,2,3,4,5)],yard)
    seg((17.6,-7),(15.8,14.2),0,.03,.5,drain)
    # gatehouse, against the front wall
    gx0,gx1,gy0,gy1=1.6,5.4,-8.7,-5.7
    box(gx0,gx1,gy0,gy1,0,2.7,wall); box(gx1-.1,gx1+.9,gy1-.35,gy1,0,2.7,wall); box(gx1+.55,gx1+.9,gy0,gy0+.35,0,2.7,wall)
    box(gx1-.02,gx1+.03,-7.6,-6.7,.05,2.2,wood)
    for x in(2.4,4.1): box(x-.5,x+.5,gy1,gy1+.06,1.0,2.1,white); box(x-.43,x-.03,gy1+.03,gy1+.08,1.07,2.03,pane); box(x+.03,x+.43,gy1+.03,gy1+.08,1.07,2.03,pane)
    hip(gx0+.6,gx1+1.4,gy0-.35,gy1+.5,2.7,.62); hip(gx0-.75,gx1-.6,gy0+.25,gy1+.05,2.74,.62)
    box(gx0+.6,gx1+1.4,gy0-.35,gy1+.5,2.62,2.72,fascia)
    # water tower: two tanks on top, one half way
    tx,ty,h=-7.9,-2.1,11.0
    for a in(-.8,.8):
        for b in(-.8,.8): tube([(tx+a,ty+b,0),(tx+a*.85,ty+b*.85,h)],.055,alu)
    for k in range(9):
        z0,z1=k*h/9,(k+1)*h/9
        for a,b,c2,d2 in((-.77,-.77,.77,-.77),(.77,-.77,.77,.77),(.77,.77,-.77,.77),(-.77,.77,-.77,-.77)): tube([(tx+a,ty+b,z0),(tx+c2,ty+d2,z1)],.028,alu); tube([(tx+a,ty+b,z1),(tx+c2,ty+d2,z1)],.028,alu)
    def tank(x,y,z,rad,hh,m):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18,radius=rad,depth=hh,location=(x,y,z+hh/2)); bpy.context.object.data.materials.append(m)
        bpy.ops.mesh.primitive_cylinder_add(vertices=18,radius=rad*.35,depth=.16,location=(x,y,z+hh+.06)); bpy.context.object.data.materials.append(m)
    box(tx-1.35,tx+1.35,ty-.95,ty+.95,h,h+.08,alu)
    for z in(.5,1.0):
        tube([(tx-1.35,ty-.95,h+z),(tx+1.35,ty-.95,h+z),(tx+1.35,ty+.95,h+z),(tx-1.35,ty+.95,h+z)],.025,alu,True)
    for a in(-.62,.62): tank(tx+a,ty,h+.08,.58,1.35,plastic)
    tank(tx,ty,7.4,.52,1.3,plastic); box(tx-.75,tx+.75,ty-.75,ty+.75,7.32,7.4,alu); tank(tx+.2,ty-.1,0,.32,.75,gcyl)
    # odds and ends: gas cylinders, black tank, bench, bin, motorbike
    for k in range(4): tank(12.1+k*.42,13.2,0,.17,1.45,gcyl)
    tank(14.0,11.6,0,.6,1.3,plastic); box(12.2,13.8,12.2,12.5,.0,.5,bench)
    box(-7.6,-5.6,1.0,1.5,.42,.5,bench); [box(x-.05,x+.05,1.05,1.45,0,.42,bench) for x in(-7.4,-5.8)]
    box(15.0,15.8,-2.6,-1.9,0,.9,plastic); box(14.95,15.85,-2.65,-1.85,.9,1.05,orange)
    mx,my=7.3,.55
    for x in(-.62,.62): bpy.ops.mesh.primitive_torus_add(major_segments=16,minor_segments=5,major_radius=.29,minor_radius=.05,location=(mx+x,my,.33),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(plastic)
    box(mx-.35,mx+.3,my-.1,my+.1,.42,.72,mat('bike','#7E1F1F',.4)); box(mx-.75,mx+.1,my-.12,my+.12,.76,.86,plastic); tube([(mx+.62,my,.33),(mx+.42,my,1.0)],.03,alu); tube([(mx+.4,my-.33,1.02),(mx+.4,my+.33,1.02)],.02,plastic)
# ground
box(-60,60,-40,60,-.3,0,pave)
# compound wall behind, for the flat picture only
if mode in('day','night'):
  fence=mat('fence','#EBCF85',.85,bump=.2); blue=mat('blue','#6C93C4',.7)
  box(-40,40,13.6,13.8,0,2.3,fence)
  for i in range(-14,15): box(i*2.9-.25,i*2.9+.25,13.45,13.95,0,2.65,blue)
if exporting:
    import json, base64, array
    dg=bpy.context.evaluated_depsgraph_get(); G={}
    for o in list(C.objects):
        if o.type not in('MESH','CURVE','FONT'): continue
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); 
        if not me.materials or not len(me.vertices): continue
        n=me.materials[0].name.split('.')[0]
        if n in('pave','fence','blue','road'): continue
        me.calc_loop_triangles(); g=G.setdefault((n,'h' if o.name in HOUSE else 'g' if o.name in GATE else 'c'),([],[])); k=len(g[0])//3; M=o.matrix_world if o.matrix_world else None
        bpy.context.view_layer.update(); M=o.matrix_world
        for v in me.vertices:
            p=M@v.co; g[0].extend((round(p.x*1600),round(p.z*1600),round(-p.y*1600)))
        for t in me.loop_triangles: g[1].extend(i+k for i in t.vertices)
    enc=lambda t,a: base64.b64encode(array.array(t,a).tobytes()).decode()
    def hexcol(m): 
        c=m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
        return '#'+''.join('%02x'%max(0,min(255,round((1.055*x**(1/2.4)-.055 if x>.0031308 else x*12.92)*255))) for x in c[:3])
    json.dump([{'n':n,'w':w,'c':hexcol(bpy.data.materials[n]),'p':enc('h',p),'i':enc('I',i)} for (n,w),(p,i) in G.items()],open(out,'w'),separators=(',',':'))
    print('Saved',out,{n:(len(p)//3,len(i)//3) for n,(p,i) in G.items()}); sys.exit()
# light
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
bg.inputs[0].default_value=lin('#2A3C66' if night else '#C9DDF2'); bg.inputs[1].default_value=.35 if night else .85
sun=bpy.data.lights.new('s','SUN'); sun.energy=.35 if night else 3.3; sun.color=(.6,.7,1) if night else (1,.93,.82); sun.angle=.03
o=bpy.data.objects.new('s',sun); o.rotation_euler=(math.radians(48),0,math.radians(-38)); C.objects.link(o)
# camera: level, straight on, with a long lens (no leaning walls)
cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); C.objects.link(o); S.camera=o
if mode=='corner':
    o.location=(31,-37,31); cam.lens=39; o.rotation_euler=(Vector((2,1,4.2))-o.location).to_track_quat('-Z','Y').to_euler(); S.render.resolution_x=W; S.render.resolution_y=int(W*.66)
else:
    span=23.6; hgt=17.8; dist=60; o.location=(.2,-dist,5.4); o.rotation_euler=(math.pi/2,0,0); cam.sensor_width=36
    cam.sensor_fit='HORIZONTAL'; cam.lens=36*dist/span; cam.shift_y=(hgt/2-1.4-5.4)/span
    S.render.resolution_x=W; S.render.resolution_y=round(W*hgt/span)
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=6; S.render.film_transparent=True
S.view_settings.view_transform='Standard' if not night else 'AgX'; S.view_settings.exposure=-.45 if not night else .9
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=out
if mode=='rail':
    for q in list(C.objects):
        if q.type in('MESH','CURVE','FONT') and q.name not in RAIL: bpy.data.objects.remove(q)
bpy.ops.render.render(write_still=True)
