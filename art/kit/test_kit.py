import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import kit as K
K.reset(); ms = ['walnut','walnut.dark','walnut.table','leather.green','leather.tan','stone','stone.dark','plaster.cream','carpet.green','carpet.cream','wool.green','wool.grey','felt.green','brass','steel','enamel.green','ceramic.cream','paper']
obs = [K.rbox('floor', (8, 8, .1), (0, 0, -.05), 'plaster.cream')]
for i, m in enumerate(ms):
    x, y = (i % 6-2.5)*.6, (i//6)*.7; obs.append(K.rbox('b.'+m, (.45, .45, .3), (x, y, .15), m, .02, 3)); obs.append(K.lathe('l.'+m, [(.01,0),(.12,.0),(.13,.02),(.08,.12),(.1,.2),(.01,.24)], (x, y, .3), m, 32))
obs.append(K.text('t', 'VANTAGE & PELL', .2, (0, -.5, .1), 'brass', depth=.03)); obs.append(K.tube('tu', [(-1.5,-.5,.1),(-1.2,-.6,.3),(-1,-.4,.1)], .02, 'brass', smooth_path=8)); obs.append(K.stitches('st', [(1,-.6,.01),(1.6,-.5,.01)]))
K.light('a', 'AREA', (2, -2, 3), 120, layer='warm', size=.6, aim=(0, .5, 0)); K.light('b', 'AREA', (-3, 2, 2), 80, '#5A86FF', 'cool', size=1.5, aim=(0, .5, 0))
K.lightmap_unwrap(obs, 1024); f = K.bake_layers(obs, 'kit_test', res=1024, samples=32, out=os.path.join(K.ROOT, 'art/kit/out')); K.set_layer({'warm', 'cool'})
K.export_glb(os.path.join(K.ROOT, 'art/kit/out/test.glb'), obs); K.render(K.camera('c', (0, -3.4, 2.4), (0, .5, .2), 40), os.path.join(K.ROOT, 'art/kit/out/test.png'), samples=48)
