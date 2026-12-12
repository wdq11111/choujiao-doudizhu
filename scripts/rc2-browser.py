from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json
url='http://127.0.0.1:8178/dist/'
with sync_playwright() as driver:
 b=driver.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
 page=b.new_page(viewport={'width':390,'height':844})
 page.set_default_timeout(5000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('**/table_bg.webp',lambda r:r.abort())
 page.goto(url)
 page.wait_for_selector('img[src$="table_tiny.webp"]')
 page.wait_for_function("document.querySelector('.felt').naturalWidth===160")
 print('full blocked: preview displayed')
 page.unroute('**/table_bg.webp')
 for v in [1,2]:
  page.evaluate("""version=>{
    localStorage.setItem('ddz-ui',JSON.stringify({taught:true}))
    const payload=JSON.stringify({version,runSeed:9,actions:[]})
    let h=2166136261
    for(const c of payload)h=Math.imul(h^c.charCodeAt(0),16777619)
    for (const key of ['main','backup'])localStorage.setItem('ddz-save-'+key,JSON.stringify({payload,sum:(h>>>0).toString(16).padStart(8,'0')}))
  }""",v)
  page.reload()
  page.get_by_text('游戏已更新，旧存档已失效，已开新 run').wait_for()
  assert page.evaluate("['main','backup'].every(k=>localStorage.getItem('ddz-save-'+k)===null)")
  print('v'+str(v),'notice visible; both slots empty')
 page.wait_for_function("document.querySelector('.felt').naturalWidth===1536")
 page.locator('.options .primary').click()
 page.locator('.hand').wait_for()
 assert page.evaluate("JSON.parse(JSON.parse(localStorage.getItem('ddz-save-main')).payload).version===3")
 page.reload()
 page.locator('.hand').wait_for()
 assert not errors,errors
 print('full table decoded; v3 persisted and resumed; errors=0')
 b.close()
