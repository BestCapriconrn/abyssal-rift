"""Render the 48 authored combat recipes into transparent pixel flipbooks."""
import argparse
import json
import math as m
from pathlib import Path
from random import Random

from PIL import Image, ImageColor, ImageDraw

PI = m.pi
N = 64
C = 32

RECIPES = {
    'slash_red': ('crescent','sparks'), 'slash_gold': ('cleave','stars'),
    'whirlwind_fire': ('spiral','flames'), 'slam_crack': ('fracture','rubble'),
    'war_cry': ('pulse','runes'), 'proj_fireball': ('fireball','embers'),
    'proj_frost': ('frostbolt','shards'), 'proj_lightning': ('lightning','sparks'),
    'meteor_warn': ('sigil','runes'), 'meteor_impact': ('meteor','rubble'),
    'blackhole_core': ('void','stars'), 'frost_nova': ('ice_ring','shards'),
    'tao_shield': ('shield','runes'), 'dagger_cross': ('cross','sparks'),
    'proj_arrow': ('arrow','sparks'), 'shadow_dash': ('afterimage','smoke'),
    'poison_trap': ('trap','bubbles'), 'smoke_bomb': ('cloud','smoke'),
    'debuff_burn': ('flame','embers'), 'react_ignite': ('explosion','flames'),
    'debuff_poison': ('droplets','bubbles'), 'react_venom_burst': ('puddle','bubbles'),
    'debuff_bleed': ('bleed','droplets'), 'react_hemorrhage': ('rupture','droplets'),
    'debuff_shock': ('static','sparks'), 'react_thunderburst': ('thunder','stars'),
    'debuff_chill': ('snow','shards'), 'react_shatter': ('shatter','shards'),
    'debuff_mire': ('mire','rubble'), 'react_root_bind': ('roots','leaves'),
    'debuff_mark': ('mark','runes'), 'react_seven_stars': ('constellation','stars'),
    'summon_spirit': ('summon','runes'), 'spirit_trail': ('ribbon','stars'),
    'heal_aura': ('lotus','leaves'), 'level_up': ('ascend','stars'),
    'portal_camp': ('gate','runes'), 'loot_beam_gold': ('treasure','stars'),
    'hit_spark': ('hit','sparks'), 'crit_flash': ('critical','stars'),
    'boss_warn_circle': ('warning','runes'), 'boss_warn_cone': ('sector','runes'),
    'boss_ghost_pillar': ('ghost','flames'), 'boss_blood_wave': ('blood_wave','droplets'),
    'boss_lava_fissure': ('lava','embers'), 'boss_flame_breath': ('breath','flames'),
    'boss_void_beam': ('beam','static'), 'boss_taiji_nova': ('taiji','stars'),
}


def frame(key, tint, phase, seed):
    shape, mote = RECIPES[key]
    base = ImageColor.getrgb(tint)
    im = Image.new('RGBA', (N, N))
    d = ImageDraw.Draw(im)
    rng = Random(seed)
    p = phase
    radius = 6 + 21 * (1-(1-p)**2)
    fade = max(.25, 1 - p*.7)

    def ink(bright=.0, alpha=255):
        return tuple(round(v + (255-v)*bright) if bright >= 0 else round(v*(1+bright)) for v in base) + (max(0,min(255,int(alpha))),)

    def dot(x, y, s, color):
        d.rectangle((round(x-s),round(y-s),round(x+s),round(y+s)), fill=color)

    def polar(a, r, x=C, y=C):
        return (x+m.cos(a)*r, y+m.sin(a)*r)

    def arc(r, start, end, fill, width=1, x=C, y=C, v=1):
        if r < 1:
            return
        d.arc((x-r,y-r*v,x+r,y+r*v),start,end,fill=fill,width=width)

    def line(points, color, width=1):
        d.line(points,fill=color,width=width,joint='curve')

    def star(x, y, r, color, count=4):
        points = [polar(i*PI/count-PI/2, r if i%2==0 else max(1,r*.27),x,y) for i in range(count*2)]
        d.polygon(points, fill=color)

    def diamond(x, y, r, color):
        d.polygon(((x-r,y),(x,y-r*1.46),(x+r,y),(x,y+r*1.46)),fill=color)

    if shape in ('crescent','cleave','spiral'):
        center = -118 + 121*p
        count = 2 if shape == 'spiral' else 1
        for i in range(count):
            offset = i*178
            for sweep in range(34):
                angle = center + offset + sweep*5
                emphasis = (sweep/34)**.64
                r = (21 if shape=='cleave' else 25) - i*5 - (5*p if shape=='spiral' else 0)
                arc(r, angle,angle+8,ink(.55*emphasis,235*emphasis),max(1,int(emphasis*(8 if shape=='cleave' else 5))))
                arc(r-1,angle,angle+8,ink(.92,200*emphasis),1)
    elif shape in ('fireball','frostbolt','arrow','ribbon'):
        lead = 45 + 2*m.sin(p*PI*4)
        path = [(i, C + 2*m.sin(i*.16+p*PI*3)) for i in range(4,int(lead))]
        thickness = {'fireball':6,'frostbolt':3,'arrow':2,'ribbon':3}[shape]
        for i in range(len(path)-1):
            ratio = i / len(path)
            line(path[i:i+2],ink(ratio*.55,ratio*245),max(1,round(ratio*thickness)))
        if shape=='arrow':
            d.polygon(((lead+12,C),(lead-2,C-5),(lead+1,C),(lead-2,C+5)),fill=ink(.85))
            line([(lead-12,C),(lead+7,C)],ink(.64),2)
        elif shape=='frostbolt':
            d.polygon(((lead+11,C),(lead-4,C-5),(lead-11,C),(lead-4,C+5)),fill=ink(.53))
            line([(lead-9,C),(lead+9,C)],ink(.9),2)
        elif shape=='ribbon': star(lead,C,7,ink(.86))
        else:
            d.ellipse((lead-7,C-7,lead+7,C+7),fill=ink(.18,230))
            d.ellipse((lead-4,C-4,lead+5,C+4),fill=ink(.89))
    elif shape in ('fracture','lava','shatter'):
        for i in range(9):
            a = i*PI/4.5+p*.15
            points = [polar(a+(-1)**j*rng.uniform(.03,.17), 4+j*radius/4) for j in range(5)]
            line(points,ink(-.30,215),4 if shape=='lava' else 3)
            line(points,ink(.68,245),2 if shape=='lava' else 1)
            if shape == 'shatter': diamond(*points[-1],3,ink(.8,220))
    elif shape in ('thunder','lightning','static','beam'):
        count = 3 if shape in ('static','beam') else 2
        for j in range(count):
            pts = []
            for i in range(9):
                offset = rng.randint(-7,7) * (1-.45*p)
                if shape in ('lightning','beam'):
                    pts.append((3+i*7.2,C+offset+j*3-3))
                else: pts.append((C+offset+(j-1)*5,2+5.8*i))
            line(pts,ink(.08,112),6 if shape=='beam' else 4)
            line(pts,ink(.86,225),3 if shape=='beam' else 2)
    elif shape in ('shield','summon','gate','ascend','treasure','ghost'):
        h = 16 + 14*m.sin(p*PI)
        if shape in ('shield','gate'):
            width = 25 if shape=='shield' else 17
            arc(width,0,360,ink(.08,145),4,y=32,v=h/width)
            arc(width-1,12+p*170,173+p*170,ink(.8,247),2,y=32,v=h/width)
        else:
            widths = {'summon':12,'ascend':9,'treasure':4,'ghost':14}
            width=widths[shape]
            for i in range(3):
                r = width*(1-i*.29)
                d.polygon(((C-r,54),(C+r,54),(C+r*.28,55-h*1.75),(C-r*.28,55-h*1.75)),fill=ink(.21+i*.30,50+i*37))
            arc(18+p*9,0,359,ink(.7,185),2,y=51,v=.26)
    elif shape in ('afterimage','cloud','explosion','meteor','rupture','breath','flame'):
        count = 18 if shape!='flame' else 11
        for i in range(count):
            a = rng.uniform(0,PI*2)
            distance = rng.uniform(.12,1) * (5+19*p)
            x,y = polar(a,distance)
            if shape=='meteor': x-=8*(1-p);y-=16*(1-p)
            elif shape=='breath': x=8+2.7*i;y=C+(y-C)*(.26+i*.047)
            elif shape=='flame': x=C+(x-C)*.43;y=50-rng.random()*(24+15*p)
            elif shape=='afterimage': x-=12*(1-p);y=C+(y-C)*.63
            elif shape=='rupture': y=C+(y-C)*.45
            s = max(2,round(rng.uniform(2,8)*(1-.48*p)))
            brightness = rng.uniform(-.38,.31) if shape in ('afterimage','cloud') else rng.uniform(.03,.69)
            d.polygon(((x-s,y+s),(x-s*1.2,y),(x,y-s*1.55),(x+s*1.3,y-s*.35),(x+s,y+s)),fill=ink(brightness,rng.uniform(50,242)*fade))
    elif shape in ('cross','hit','critical','snow','lotus','constellation'):
        if shape=='lotus':
            for i in range(8):
                pts = [polar((i-.36)*PI/4,12), polar(i*PI/4,16+10*p), polar((i+.36)*PI/4,12),(C,C)]
                d.polygon(pts,fill=ink(.3+i*.07,205))
            star(C,C,8,ink(.95))
        elif shape=='constellation':
            points = [polar(i*PI/3.5+p, 13+10*p) for i in (0,2,4,6,1,3,5)]
            line(points+[points[0]],ink(.25,132))
            for x,y in points: star(x,y,3+3*m.sin(p*PI),ink(.85,235))
        elif shape=='cross':
            for side in [-1,1]:
                line([(C-side*22,C-19),(C+side*20,C+19)],ink(.27,170),4)
                line([(C-side*17,C-15),(C+side*18,C+15)],ink(.88,235),2)
        else:
            count = 6 if shape=='snow' else 4
            size = (10 if shape=='snow' else 24 if shape=='critical' else 15)*m.sin(PI*(.2+.68*p))
            star(C,C,size,ink(.92,248),count)
            if shape=='critical': arc(size*.68,20,330,ink(.46),2)
    elif shape in ('bleed','droplets','roots'):
        for i in range(8):
            x = 16+i*4.5
            y = 10 + (p*(20+i*2)+rng.randrange(16))%32
            if shape=='roots':
                line([(x,53),(x+5,43),(x-3,34),(x+3,26-i)],ink(.18,225),3)
                diamond(x+3,26-i,3,ink(.58))
            elif shape=='bleed': diamond(x,y,1+i%3,ink(.27+i*.05,230))
            else: arc(2+i%3,0,360,ink(.46+i*.04,225),2,x=x,y=y)
    elif shape == 'taiji':
        r = min(26, radius)
        d.pieslice((C-r,C-r,C+r,C+r),90+p*210,270+p*210,fill=ink(.32,175))
        d.pieslice((C-r,C-r,C+r,C+r),270+p*210,450+p*210,fill=(87,199,255,173))
        for side,col in [(-1,ink(.76,232)),(1,(180,240,254,230))]:
            x,y = polar(p*3.66+side*PI/2,side*r*.49)
            d.ellipse((x-r*.16,y-r*.16,x+r*.16,y+r*.16),fill=col)
        arc(r,0,359,ink(.85,235),2)
    else:
        r = 24 if shape in ('warning','sector','sigil','mark','trap') else radius
        if shape=='sector':
            d.pieslice((8,8,56,56),218,322,fill=ink(.1,60+85*p),outline=ink(.63,241),width=2)
            arc(14,218,322,ink(.71,210),1)
        else:
            if shape in ('void','mire','puddle','warning','trap'):
                fill = ink(-.52,130 if shape!='warning' else 47)
                d.ellipse((C-r,C-r,C+r,C+r),fill=fill)
            count = 3 if shape in ('void','mire','blood_wave') else 2
            for i in range(count):
                start = p*260 + i*185
                extent = 360 if shape in ('warning','pulse','blood_wave') else 165+i*75
                arc(r-i*4,start,start+extent,ink(.21+i*.24,214-i*38),3 if i==0 else 1)
            if shape in ('mark','sigil','warning','trap'):
                vertices = [polar(i*PI/4+p*.6,r*.63) for i in range(8)]
                line(vertices+[vertices[0]],ink(.46,180))
                line((vertices[0],vertices[4]),ink(.32,165))
                line((vertices[2],vertices[6]),ink(.32,165))
            if shape=='ice_ring':
                for i in range(12): diamond(*polar(i*PI/6+p*.2,r-3),2,ink(.78,235))

    # Motion accents are seeded per recipe, so successive frames keep a coherent trajectory.
    for i in range(12 if mote=='runes' else 19):
        a = rng.random()*PI*2
        r = rng.uniform(5,22)*(p*.62+.5)
        x,y = polar(a,r)
        if shape in ('fireball','arrow','frostbolt','ribbon'):
            x = rng.uniform(5,42); y = C + (y-C)*.24
        elif shape in ('ghost','summon','treasure','ascend','flame'):
            x=C+(x-C)*.65; y=54-(i*4+p*21)%49
        alpha = fade*rng.randint(98,246)
        if mote in ('stars','runes','shards','leaves'):
            diamond(x,y,1+rng.randrange(2),ink(.48 if mote=='shards' else .83,alpha))
        elif mote=='bubbles': arc(1+rng.randrange(3),0,359,ink(.71,alpha),1,x=x,y=y)
        else: dot(x,y,1 if i%5==0 else 0,ink(.46 if mote!='smoke' else -.17,alpha))
    return im


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('manifest',type=Path)
    cli.add_argument('output',type=Path)
    cli.add_argument('config',type=Path)
    args=cli.parse_args()
    effects=json.loads(args.manifest.read_text(encoding='utf-8'))['effects']
    assert {effect['id'][3:] for effect in effects} == RECIPES.keys()
    args.output.mkdir(parents=True,exist_ok=True)
    lines=[]
    for seed,effect in enumerate(effects):
        ident = effect['id']
        frames = effect['frames']
        columns = min(6,frames)
        rows = m.ceil(frames/columns)
        atlas = Image.new('RGBA',(columns*N,rows*N))
        for index in range(frames):
            cell=frame(ident[3:],effect['tint'],index/max(1,frames-1),seed*911+19)
            atlas.paste(cell,(index%columns*N,index//columns*N))
        atlas.save(args.output / f'{ident}.png',optimize=True)
        lines.append(f'  {ident}: '+json.dumps({'carrier':effect['carrier'],'tint':effect['tint'],'blend':effect['blend'],
                     'columns':columns,'rows':rows,'frames':frames,'fps':effect['fps'],'aspect':1})+',')
    args.config.write_text('// Generated from the 48 effect recipes and handoff manifest.\nexport const easternEffects = {\n'+
                           '\n'.join(lines)+'\n} as const;\n\nexport type EasternEffect = keyof typeof easternEffects;\n',encoding='utf-8')
    print(f'Generated {len(effects)} individual flipbooks.')


if __name__ == '__main__':
    main()
