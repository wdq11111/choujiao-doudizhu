"""Test touch gestures and Web Audio scheduling on the offline build in Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
 page=b.new_page(viewport=dict(width=375,height=812),has_touch=True,is_mobile=True,locale='zh-CN')
 page.set_default_timeout(5000)
 page.add_init_script("""window.created=0; window.notes=0;
 const create=AudioContext.prototype.createOscillator;
 AudioContext.prototype.createOscillator=function(...args){notes++;return create.apply(this,args)};
 window.AudioContext=class extends AudioContext{constructor(...args){super(...args);created++}}
 """)
 page.goto(Path('dist/Choujiao.html').resolve().as_uri()+'?seed=425')
 def click(n): page.get_by_role('button',name=n,exact=True).tap()
 assert page.evaluate('created===0 && notes===0')
 click('跳过引导');click('开始挑战');click('进入小场')
 assert page.evaluate('created===1 && notes===0')
 page.wait_for_timeout(950)
 c=page.context.new_cdp_session(page)
 def drag():
  for i in (0,1,4):
   rect=page.locator('.hand button').nth(i).bounding_box()
   pt=dict(x=int(rect['x']+18),y=int(rect['y']+24),id=1)
   c.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',touchPoints=[pt]))
  c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  page.wait_for_timeout(160)
 drag()
 assert page.locator('.card.chosen').count()==5
 drag()
 assert page.locator('.card.chosen').count()==0
 print('Chromium',b.version,'touch drag 0 -> 1 -> 4, 5 selected; repeat 0 selected')
 click('开始')
 page.locator('.card').first.tap()
 click('出牌')
 page.locator('.flight').wait_for()
 page.locator('.tally').wait_for()
 assert page.evaluate('notes>=2')
 click('设置');click('静音');click('跳过');click('关闭')
 assert not page.locator('.flight,.tally').count()
 page.wait_for_timeout(1200)
 n=page.evaluate('notes')
 if page.locator('.actions .secondary').is_enabled(): click('过')
 else:
  page.locator('.card').first.tap()
  click('出牌')
 page.wait_for_timeout(1250)
 assert page.evaluate('notes')==n
 print('no audio before click, first play Web Audio nodes scheduled, flight and tally shown; skip clears both, mute stops new notes')
 b.close()
