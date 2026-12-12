"""Run after build and proof.ts, with Vite running. Uses a clean Chromium context."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
url=os.getenv('DDZ_URL','http://127.0.0.1:5173/')
e=Path('evidence')
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
    page=b.new_page(viewport={'width':1366,'height':900},locale='zh-CN',reduced_motion='reduce')
    page.set_default_timeout(5000)
    page.on('pageerror',lambda x:errors.append(str(x)))
    def click(text):
        page.get_by_role('button',name=text,exact=True).click()
    def snap(name):
        page.mouse.move(0,0)
        page.wait_for_timeout(200)
        page.evaluate('Promise.all(Array.from(document.images,im=>im.decode()))')
        page.screenshot(path=str(e/(name+'.png')),full_page=True)
    def load(name):
        value=(e/(name+'.json')).read_text()
        page.evaluate("v=>{localStorage.clear();localStorage.setItem('ddz-save-main',v)}",value)
        page.reload()
        page.locator('.game').wait_for()
    def record():
        return page.evaluate("JSON.parse(JSON.parse(localStorage.getItem('ddz-save-main')).payload)")
    def choose(key):
        x=page.locator('[data-id="'+key+'"]')
        x.click(position={'x':13,'y':36})
        assert x.get_attribute('aria-pressed')=='true'
    def empty():
        return page.evaluate("['main','backup'].every(k=>!localStorage.getItem('ddz-save-'+k))")
    def viewport(w,h):
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(90)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    print('Chromium',b.version)
    page.goto(url+'?seed=425')
    page.locator('.intro').wait_for()
    snap('00-start')
    click('开始挑战')
    assert '单薄' in page.locator('.stages').inner_text()
    snap('01-select')
    print('start -> select, boss shown')
    click('进入小场')
    choose(page.locator('.card').first.get_attribute('data-id'))
    page.locator('.secondary').click()
    assert page.locator('.fresh').count()==1
    page.reload()
    assert page.locator('.fresh').count()==0
    click('开始')
    assert record()['actions'][1]['action']['type']=='swap'
    print('swap and reload OK')
    page.goto(url+'?seed=0')
    click('开始挑战')
    click('跳过 · 获随机消耗品')
    page.locator('.bag .slot').first.click()
    click('选择盖印牌')
    assert page.locator('[data-seal-id]').count()==54
    page.locator('[data-seal-id="H13"]').click()
    assert record()['actions'][-1]['cardId']=='H13'
    page.reload()
    click('牌谱')
    assert 'H13 · 百搭印' in page.locator('.pop').inner_text()
    page.keyboard.press('Escape')
    print('skip, 54-card picker, wild on H13, refresh OK')
    load('shop')
    page.locator('.market .secondary').click()
    assert '6 铜钱' in page.locator('.market .secondary').inner_text()
    assert record()['actions'][-1]['type']=='reroll'
    load('shop')
    page.locator('[data-buy="1"]').click()
    page.locator('[data-slot="0"]').click()
    page.locator('.sell').click()
    assert record()['actions'][-1]['type']=='sell'
    assert page.locator('.purse').inner_text()=='6 铜钱'
    print('reroll and sell OK')
    load('shop')
    snap('02-shop')
    print('shop',page.locator('.shelf').inner_text().replace('\n',' '))
    page.locator('[data-buy="1"]').click()
    page.locator('[data-buy="2"]').click()
    page.locator('.bag .slot').first.click()
    click('研习秘籍')
    page.reload()
    assert page.locator('.artwork').count()==1
    assert page.locator('[data-slot="0"]').inner_text()=='桃园三兄弟'
    click('下一关')
    click('进入大场')
    print('purchase, use book, reload, advance OK')
    load('scoring')
    for k in ['C3','C4','C5','D6','H7','H8','S9']:choose(k)
    preview=page.locator('.preview').inner_text().replace('\n',' ')
    print('score preview',preview)
    assert '顺风镖师' in preview and '592' in preview
    snap('03-scoring')
    click('出牌')
    page.wait_for_timeout(1300)
    assert page.get_by_test_id('score').inner_text()=='592'
    snap('03-played')
    click('出牌记录')
    assert '顺风镖师' in page.locator('aside').inner_text()
    page.keyboard.press('Escape')
    before=record()
    page.reload()
    page.locator('.hand').wait_for()
    assert record()==before
    a=page.locator('[data-slot="0"]')
    z=page.locator('[data-slot="2"]')
    a.drag_to(z)
    assert record()['actions'][-1]['type']=='move'
    page.reload()
    assert page.locator('[data-slot="2"]').inner_text()=='桃园三兄弟'
    page.evaluate("localStorage.setItem('ddz-save-main','!')")
    page.reload()
    page.get_by_text('存档损坏，已恢复到上一步').wait_for()
    assert record()==before
    print('drag reorder saved and restored; corrupt main -> backup OK')
    load('final-move')
    choose('C15')
    click('出牌')
    page.get_by_text('八擂全胜').wait_for()
    print(page.locator('.outcome').inner_text().replace('\n',' '))
    assert empty()
    snap('04-victory')
    page.evaluate("""() => { const payload=JSON.stringify({version:1,seed:2,actions:[]});let h=2166136261;for(const c of payload)h=Math.imul(h^c.charCodeAt(0),16777619);localStorage.setItem('ddz-save-main',JSON.stringify({payload,sum:(h>>>0).toString(16).padStart(8,'0')})) }""")
    page.reload()
    page.get_by_text('旧版存档已失效，已开新 run').wait_for()
    assert empty()
    print('v1 warning and cleanup OK')
    viewport(1024,768)
    load('shop')
    snap('tablet-shop')
    load('scoring')
    snap('tablet-game')
    viewport(390,844)
    load('shop')
    snap('mobile-shop')
    load('scoring')
    snap('mobile-game')
    page.goto(Path('dist/Choujiao.html').resolve().as_uri()+'?seed=425')
    click('开始挑战')
    snap('mobile-select')
    click('进入小场')
    click('开始')
    choose(page.locator('.card').first.get_attribute('data-id'))
    click('出牌')
    page.wait_for_timeout(1150)
    assert int(page.get_by_test_id('score').inner_text())>0
    print('file:// 390x844 local play and AI OK')
    assert not errors,errors
    print('page errors=0')
    b.close()
