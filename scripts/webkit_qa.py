"""Serve repository root over loopback. Real AI timers, Playwright WebKit mobile emulation."""
from pathlib import Path
import json,os,sys
from playwright.sync_api import sync_playwright
out=Path('evidence')
url=os.getenv('DDZ_URL','http://127.0.0.1:8179/dist/')
actions=json.loads(json.loads((out/'shop.json').read_text())['payload'])['actions']
w=int(sys.argv[1])
h={375:812,768:1024,1366:900}[w]
with sync_playwright() as p:
 b=p.webkit.launch()
 ctx=b.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=w!=1366,locale='zh-CN',reduced_motion='reduce')
 page=ctx.new_page()
 page.set_default_timeout(6500)
 errors=[]
 page.on('pageerror',lambda x:errors.append(str(x)))
 def click(name):page.get_by_role('button',name=name,exact=True).tap()
 def check():
  page.wait_for_timeout(120)
  v=page.evaluate("""()=>[innerWidth,document.documentElement.scrollWidth, document.documentElement.scrollHeight, [...document.querySelectorAll('button')].filter(x=>x.offsetWidth&&Math.min(x.offsetWidth,x.offsetHeight)<44).map(x=>[x.className,x.offsetWidth,x.offsetHeight])]""")
  print('layout viewport, content width, height, undersized buttons',v,flush=True)
  assert v[0]==v[1] and not v[3],v
 def snap(name):
  page.evaluate('Promise.all(Array.from(document.images,im=>im.decode()))')
  page.screenshot(path=str(out/(name+'.png')),full_page=True)
 print('WebKit',b.version,w,h,flush=True)
 page.goto(url+'?seed=425')
 click('下一步');click('下一步');click('知道了')
 check()
 page.reload()
 page.locator('.opening').wait_for()
 assert not page.locator('.lesson').count()
 click('牌谱')
 assert page.locator('tbody tr').count()==14 and page.locator('.almanac article').count()==15
 assert page.locator('.almanac>p').count()==7
 click('关闭')
 click('设置')
 assert page.get_by_role('button',name='跳过',exact=True).get_attribute('aria-pressed')=='true'
 click('2×');click('静音');click('关闭')
 assert page.evaluate('JSON.parse(localStorage.getItem("ddz-ui")).mute')
 page.evaluate("""value=>{localStorage.setItem('ddz-save-main',value);localStorage.setItem('ddz-ui',JSON.stringify({taught:true,speed:0}))}""",(out/'scoring.json').read_text())
 page.reload()
 page.locator('.hand').wait_for()
 for k in ['C3','C4','C5','D6','H7','H8','S9']:
  page.locator('[data-id="'+k+'"]').tap(position={'x':10,'y':30})
 print('preview',page.locator('.preview').inner_text(),flush=True)
 check();snap('round-'+str(w))
 if w==1366:
  for a,d in [(375,667),(390,844),(414,896),(480,875),(568,812),(568,375),(620,875),(621,802),(667,375),(760,390),(812,375),(844,390),(915,412),(1024,768),(1180,820),(1366,768)]:
   page.set_viewport_size(dict(width=a,height=d));check()
   if a in [812,375,1024,667,568]:snap('layout-'+str(a))
  page.set_viewport_size(dict(width=1366,height=900))
  page.evaluate("localStorage.setItem('ddz-ui',JSON.stringify({taught:true,speed:1}))")
  page.reload()
  page.locator('.hand').wait_for()
  a=page.locator('.hand button').nth(0).bounding_box()
  z=page.locator('.hand button').nth(4).bounding_box()
  page.mouse.move(a['x']+14,a['y']+36);page.mouse.down()
  page.mouse.move(z['x']+14,z['y']+36,steps=8);page.mouse.up()
  assert page.locator('.chosen').count()==5
  print('5 cards in continuous pointer drag')
  page.locator('.line button').click()
  for k in ['C3','C4','C5','D6','H7','H8','S9']:page.locator('[data-id="'+k+'"]').evaluate('e=>e.click()')
  click('出牌')
  page.locator('.spark').wait_for()
  page.wait_for_function("document.querySelector('.tally strong')!==null")
  print('joker feedback',page.locator('.tally').inner_text(),flush=True)
  assert not errors,errors
  b.close();sys.exit(0)
 if w==375:
  page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
 page.goto(url+'?seed=425')
 if w==375:
  page.get_by_text('当前不会存档').wait_for()
  click('跳过引导')
 click('开始挑战');check();click('进入小场');check();click('开始')
 for a in actions:
  m=a.get('action',{})
  if m.get('seat')!='player':continue
  page.wait_for_function("document.querySelector('.hand button:enabled')!==null")
  if m['type']=='pass':click('过')
  else:
   for k in m['ids']:page.locator('[data-id="'+k+'"]').tap(position=dict(x=11,y=29))
   click('出牌')
 page.locator('.settle .panel').wait_for()
 check();snap('end-'+str(w))
 assert page.locator('.panel .numbers strong').inner_text()=='826'
 click('进入商店');check()
 assert not errors,errors
 print('seed=425 full round 826/300 -> shop, blocked storage='+str(w==375)+', page errors=0',flush=True)
 b.close()
