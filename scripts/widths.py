"""Check every integer viewport width with a 20-card mid-run hand in a production build."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
 page=b.new_page(viewport=dict(width=375,height=812),reduced_motion='reduce')
 page.goto(Path('dist/Choujiao.html').resolve().as_uri())
 page.evaluate("""v=>{localStorage.setItem('ddz-ui',JSON.stringify({taught:true,speed:0}));localStorage.setItem('ddz-save-main',v)}""",Path('evidence/scoring.json').read_text())
 page.reload()
 page.locator('.hand').wait_for()
 for k in ['C3','C4','C5','D6','H7','H8','S9']:page.locator('[data-id="'+k+'"]').evaluate('e=>e.click()')
 errors=[]
 for w in range(375,1367):
  h=812 if w<560 else 375 if w<761 else 1024 if w<=820 else 768
  page.set_viewport_size({'width':w,'height':h})
  result=page.evaluate("""()=>{const buttons=[...document.querySelectorAll('button')];return [document.documentElement.scrollWidth>innerWidth, buttons.some(e=>Math.min(e.offsetWidth,e.offsetHeight)<44),buttons.some(e=>e.getBoundingClientRect().right>innerWidth+1 || e.getBoundingClientRect().left< -1)]}""")
  if any(result):errors.append([w,*result])
 print('Chromium',b.version,'375..1366 widths=992, failures=',len(errors),errors[:8])
 assert not errors
 b.close()
