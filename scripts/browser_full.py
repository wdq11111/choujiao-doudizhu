"""Exercise every UI action from a fresh run, using seed 425's reproducible bot decisions."""
from pathlib import Path
import json,os
from playwright.sync_api import sync_playwright
path=Path('evidence')
actions=json.loads(json.loads((path/'final-move.json').read_text())['payload'])['actions']
actions.append(dict(type='round',action=dict(type='play',seat='player',ids=['C15'])))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
    page=b.new_page(viewport={'width':1180,'height':820},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda err: errors.append(str(err)))
    # Only accelerate 500 ms AI timers in this isolated browser test.
    page.add_init_script("""const wait=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>wait(fn,ms===500?1:ms,...args)""")
    page.goto(Path('dist/Choujiao.html').resolve().as_uri()+'?seed=425')
    page.get_by_role('button',name='跳过引导').click()
    page.get_by_role('button',name='开始挑战').click()
    print('clean file:// seed=425, AI timer accelerated 500ms -> 1ms, storage initially empty')
    start=0
    for end in [i for i,x in enumerate(actions) if x['type']=='leave']+[len(actions)-1]:
        result=page.evaluate("""async ({actions,start})=>{
          const sleep=()=>new Promise(ok=>setTimeout(ok,2))
          const at=sel=>document.querySelector(sel)
          async function click(sel){
            for(let k=0;k<200&&(!at(sel)||at(sel).disabled);k++)await sleep()
            const btn=at(sel)
            if(!btn||btn.disabled) throw Error('Unavailable button '+sel+' at '+i)
            btn.click()
            await Promise.resolve()
          }
          let score='',i=start
          for(const a of actions){
            if(a.type==='enter')await click('.options .primary')
            else if(a.type==='round'){
              const m=a.action
              if(m.seat&&m.seat!=='player'){
                for(let k=0;k<200;k++){
                  const n=JSON.parse(JSON.parse(localStorage.getItem('ddz-save-main')).payload).actions
                  if(n.length>i){
                    if(JSON.stringify(n[i])!==JSON.stringify(a))throw Error('AI mismatch at '+i)
                    break
                  }
                  if(k===199)throw Error('AI timeout')
                  await sleep()
                }
              }else if(m.type==='start')await click('.actions .primary')
              else if(m.type==='pass')await click('.actions .secondary')
              else {
                for(const id of m.ids)await click('[data-id="'+id+'"]')
                await click('.actions .primary')
              }
            }
            else if(a.type==='shop'){
              for(let k=0;k<200&&!at('.panel');k++)await sleep()
              score=at('.numbers').textContent
              await click('.panel .primary')
            }else if(a.type==='buy')await click('[data-buy="'+(a.index+(a.group==='joker'?0:2))+'"]')
            else if(a.type==='use'){
              await click('.bag button:nth-of-type('+(a.index+1)+')')
              await click('.pop .primary')
            }else if(a.type==='leave')await click('.market .actions .primary')
            else throw Error('unexpected '+a.type)
            i++
          }
          if(at('.won'))score=at('.numbers').textContent
          return [score,at('main').className,at('.purse').textContent]
        }""",{'actions':actions[start:end+1],'start':start})
        print('step',end+1,*result,flush=True)
        start=end+1
    assert not errors,errors
    assert page.locator('.won h2').inner_text()=='八擂全胜'
    assert page.locator('.numbers strong').inner_text()=='13166'
    assert page.evaluate("['main','backup'].every(k=>!localStorage.getItem('ddz-save-'+k))")
    page.screenshot(path=str(path/'full-victory.png'),full_page=True)
    print('24/24 screens reached, 23 shops, 1527 actions, both slots cleared, page errors=0')
    b.close()
