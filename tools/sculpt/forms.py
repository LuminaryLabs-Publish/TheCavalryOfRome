"""Sections for the painted miniatures. All measurements are in game space."""
from math import pi, sin, cos, tau
from mathutils import Matrix, Vector


def sections(index, rows, emit, smooth=True):
    n = len(rows[0])
    last = n*(len(rows)-1)
    v = [p[:3] for row in rows for p in row]
    faces = [tuple(range(n)),tuple(reversed(range(last,last+n)))]
    for k in range(0,last,n):
        for i in range(n):
            a,b = k+i,k+(i+1)%n
            faces.append((a,a+n,b+n,b))
    emit(index,v,faces,[p[3] for row in rows for p in row],smooth)


def form(index, p, emit, hero, soldier=False):
    w,h,d = (p[k] for k in 'whd')
    rx,ry,rz = (p.get('r'+a,0) for a in 'xyz')
    matrix = Matrix.Rotation(rx,3,'X')@Matrix.Rotation(ry,3,'Y')@Matrix.Rotation(rz,3,'Z')
    center = Vector((p['x'],p['y'],p['z']))
    shape = p['shape']
    rig = p.get('rig','')
    large = max(w,h,d) > .19
    n = (14 if large else 9) if hero else (8 if large else 5)
    if not soldier and not hero: n=6
    def point(x,y,z,shade):
        if rig=='cape':
            z += .025*sin(32*x)
            x *= 1-.44*y
        pt = matrix@Vector((x,y,z))+center
        if rig=='flag':
            pt.z += (1.45-pt.y)*(.052*sin(21*pt.x+.6)+.034)
        if rig=='sail':
            pt.z += .094*sin((p['pivot'][1]-pt.y)*3)
        return (*pt,shade)
    rows = []
    if shape=='gable':
        vertices = [point(x*w,y*h,z*d,s) for z in (-.5,.5)
                    for x,y,s in ((-.5,-.5,.83),(.5,-.5,.83),(0,.5,1.14))]
        emit(index,[a[:3] for a in vertices],[(2,1,0),(3,4,5),(1,4,3,0),(1,2,5,4),(2,0,3,5)],
             [a[3] for a in vertices],False)
        return
    if shape=='box':
        bevel = min(w,h,d)*.122 if hero and large else 0
        stages = [(-h/2,bevel,.80),(h/2,bevel,1.07)]
        if bevel:
            stages[1:1]=[(-h/2+bevel,0,.96),(h/2-bevel,0,1)]
        if rig in ('flag','sail') and h>.16:
            stages = [(h*(t/6-.5),0,.87+t*.03) for t in range(7)]
        for y,b,s in stages:
            x,z = w/2-b,d/2-b
            r = bevel*.78
            ring = [(x,z),(-x,z),(-x,-z),(x,-z)]
            if r:
                ring=[(x,z-r),(x-r,z),(-x+r,z),(-x,z-r),(-x,-z+r),(-x+r,-z),(x-r,-z),(x,-z+r)]
            if rig=='cape':
                steps = 20 if hero else 8
                ring=[(x*(1-2*i/steps)*sign,z*sign) for sign in (1,-1) for i in range(steps+1)]
            rows.append([point(a,y,c,s) for a,c in ring])
        sections(index,rows,emit,False)
        return
    if shape in ('ball','stone'):
        steps = (9 if large else 6) if hero else (5 if large else 4)
        profile=[(sin(a),cos(a)) for a in [1.48*(2*i/(steps-1)-1) for i in range(steps)]]
        if shape=='stone':
            n=10 if hero else 6
            profile=[(-.94,.39),(-.66,.92),(-.13,1),(.49,.82),(.80,.62),(.93,.23)] if hero else [(-.86,.55),(.02,1),(.85,.33)]
    elif shape=='spire':
        profile=[(-1,.85),(-.77,1),(.11,.65),(1,.052)] if hero else [(-1,1),(1,.055)]
    elif rig.startswith('leg') and shape=='pole':
        profile=[(-1,1.12),(-.52,1.24),(-.02,1.16),(.59,.9),(1,.69)] if p['y']>.4 else [(-1,1),(-.46,.91),(.55,.86),(1,1.04)]
    else:
        r = .67 if shape=='taper' else 1
        profile=[(-1,.91),(-.91,1),(.91,r),(1,.9*r)] if hero else [(-1,1),(1,r)]
    for j,(y,r) in enumerate(profile):
        row=[]
        for i in range(n):
            a=i*tau/n
            gain=1
            if shape=='stone':
                a+=.12*sin(5*j)
                gain+=.115*sin(index+a*4+j*.8)+.055*sin(a*3+j*2.8)
            if rig=='tail':
                gain+=.122*sin(6*a+2*y)
            row.append(point(.5*w*cos(a)*r*gain,.5*h*y,.5*d*sin(a)*r*gain,.965+y*.135))
        rows.append(row)
    sections(index,rows,emit,shape!='stone')


def figures(family, parts, hero, emit):
    mounted = family.endswith('heavy')
    y = .655 if mounted else 0
    body = 'rider' if mounted else 'infantry'
    def match(rig, **traits):
        return next(i for i,p in enumerate(parts) if p.get('rig')==rig and all(p[k]==v for k,v in traits.items()))
    def bead(i,x,y,z,w,h,d,rx=0,rz=0,shape='ball'):
        form(i,dict(shape=shape,x=x,y=y,z=z,w=w,h=h,d=d,rx=rx,rz=rz),emit,hero)
    if mounted:
        # Build the barrel in cross section from croup through withers and chest.
        rings=[]
        for z,h,w,d in [(-.713,.82,.045,.06),(-.67,.815,.15,.17),(-.54,.81,.248,.252),
                         (-.39,.81,.273,.279),(-.19,.80,.247,.246),(.025,.788,.252,.249),
                         (.22,.80,.256,.258),(.38,.815,.26,.299),(.502,.81,.207,.234),
                         (.589,.828,.117,.153),(.624,.85,.034,.05)]:
            n=20 if hero else 10
            # reverse the order when the section axis changes from Y to Z
            rings.append([(w*cos(a)*(1+.07*sin(a)),h-d*sin(a),z,.96-.17*sin(a))
                          for a in [tau*i/n for i in range(n)]])
        sections(0,rings,emit)
        eyes=match('neck',c='#2d2832',w=.061)
        mane=match('neck',w=.176)
        gold=match('neck',finish='metal',w=.055)
        coat=match('neck',w=.342)
        bridle=match('neck',w=.347)
        for a in (-1,1):
            bead(eyes,.078*a,1.361,1.03,.052,.044,.022,.2,-a*.47)
            bead(gold,.18*a,1.535,.761,.014,.017,.016)
            bead(bridle,a*.167,1.543,.692,.024,.056,.147,.59)
            bead(coat,a*.109,1.34,.74,.077,.188,.216,.41)
            if hero:
                bead(bridle,a*.109,1.699,.605,.053,.127,.047,-.084,-a*.164,'spire')
                for j in range(5):
                    bead(gold,a*.164,1.413+j*.04,.824-j*.057,.022,.02,.022)
                for j in range(6):
                    bead(mane,a*.065,1.1+j*.081,.197+j*.043,.095,.211,.105,.76,-a*.21)
                for j in range(7):
                    bead(match('horse',finish='metal'),a*.313,.718,-.316+j*.077,.018,.025,.021)
                for b in ('F','B'):
                    limb='leg'+b+('R' if a==1 else 'L')
                    leg=match(limb,h=.134)
                    bead(leg,a*.171,.037,parts[leg]['z'],.143,.038,.183,shape='pole')
        bead(eyes,0,1.299,1.03,.14,.012,.029,.36)
        bead(mane,0,1.27,.957,.215,.09,.148,.2)
        for j in range(5 if hero else 2):
            bead(mane,(j-2)*.017,1.635,.607+j*.019,.055,.14,.075,-.55,-.23)
    if not hero: return
    dark=match(body,c='#2d2832',w=.034)
    skin=match(body,w=.301)
    gold=match(body,w=.087)
    belt=match(body,w=.453)
    bead(skin,0,y+.989,.165,.042,.053,.037)
    for s in (-1,1):
        bead(dark,s*.057,y+1.047,.151,.071,.012,.022,0,.17*s)
        bead(gold,s*.065,y+1.029,.17,.01,.011,.009)
        bead(gold,s*.146,y+.846,.126,.057,.057,.033)
        if mounted: bead(belt,s*.308,y+.108,.088,.155,.051,.18,shape='pole')
    for i in range(-5,6):
        a=i*.265
        bead(belt,.221*sin(a),y+.453,.188*cos(a),.056,.144,.044,.174,.16*sin(a),'taper')
        bead(gold,.225*sin(a),y+.407,.204*cos(a),.021,.022,.023)
    for i in range(-3,4):
        a=i*.33
        bead(gold,.196*sin(a),y+.593,.163*cos(a),.02,.019,.022)
    for i,p in enumerate(parts):
        if p.get('rig')==body and p['finish']=='cloth' and p['shape']=='box' and p['w']==.144:
            for j in range(-2,3):
                bead(i,p['x']+j*.026,p['y']+.072,p['z'],.043,.132-.006*abs(j),.112,0,p['rz']-.04*j)
