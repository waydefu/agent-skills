// Optional: Node 22.18+ and Playwright with Chromium. Uses generated fixtures only.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const {boardHtml} = require('../hooks/band/board.ts')

async function check(browser) {
  const p = await browser.newPage({ timezoneId:'UTC' })
  const errors = []
  p.on('pageerror',e => errors.push(e.message))
  const tasks = ['agent-skills','GPU'].map((project,i)=>({
    project,name:['動態路由驗收','測試裝置工作階段'][i],started:'2026-12-12 09:30',
    model:'claude-opus-5-5',cost:[3,7][i],turns:8,agentMinutes:[12,28][i],
    tokens:40000,tests:i?'2 failed':'8 passed',level:'auto'
  }))
  const load = async rows => {
    // Each fixture is a new board document, with no resize timer from a prior fixture.
    await p.goto('about:blank')
    await p.setContent(boardHtml(rows, Date.parse('2026-12-12T11:00Z')))
  }
  await load(tasks)
  for (const width of [1440,1024,768,390,320]) {
    await p.setViewportSize({width,height:844})
    await p.waitForTimeout(160)
    const pill = await p.locator('.pill.bad').boundingBox()
    if (width <= 390) assert.ok(pill.y < 844, 'failure below initial viewport')
    assert.ok(pill && pill.x >= 0 && pill.x + pill.width <= width, 'failure off screen at '+width)
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  }
  // Simulate the browser viewport left over after host panels, in CSS pixels.
  for (const [screen,height,left,right] of [[430,932,72,72],[932,430,220,230],[1920,1080,360,440],[2560,1440,480,520]]) {
    for (const inset of [0,left,right,left+right]) {
      const width = screen - inset
      await p.setViewportSize({width,height})
      const geometry = await p.evaluate(()=>{
        const table = document.querySelector('.table-wrap')
        const pill = document.querySelector('.pill.bad').getBoundingClientRect()
        return { fits:table.scrollWidth <= table.clientWidth && pill.right <= table.getBoundingClientRect().right && document.body.scrollWidth<=innerWidth }
      })
      assert.ok(geometry.fits, 'sidebar viewport '+width+'x'+height)
    }
  }
  await p.setViewportSize({width:320,height:844})
  await p.waitForTimeout(180)
  const chip = p.locator('#legend button').first()
  await chip.focus()
  await chip.press('Enter')
  assert.equal(await chip.evaluate(el=>document.activeElement===el),true)
  assert.equal(await p.textContent('#c-cost'),'$10.00')
  await load(tasks.map(t=>({...t,cost:0})))
  await p.click('[data-metric="cost"]')
  await p.locator('#stream').hover()
  assert.equal(await p.isVisible('#tip'),false)
  assert.match(await p.textContent('.empty-chart'),/零/)
  await load([{...tasks[0],project:'constructor',cost:null}])
  assert.equal(await p.textContent('#c-sessions'),'1')
  await p.click('[data-metric="cost"]')
  assert.equal(await p.textContent('#chart-total'),'未知')
  await load([{...tasks[0],project:'a'.repeat(64)}])
  await p.locator('#projects button').last().click()
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await p.locator('#day').press('End')
  assert.match(await p.textContent('#tip'),/12 分/)
  // Large totals: Chinese units, and nothing on the share card runs into its right column.
  // The older row gives every KPI a wide percentage next to its value.
  await load([{...tasks[0],agentMinutes:170*60+22,tokens:15179500000,cost:7719.11},{...tasks[0],started:'2026-10-20 09:30',agentMinutes:220,tokens:332000000,cost:71}])
  assert.equal(await p.textContent('#c-time'),'170 小時 22 分')
  assert.equal(await p.textContent('#c-tokens'),'151.8 億')
  for (const width of [1866,1641,1640,1440,1401,1400,1024,861,390,320]) {
    await p.setViewportSize({width,height:900})
    assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.kpi-value')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.textContent)),[],'KPI cut off at '+width)
    assert.equal(await p.locator('.delta').count(),4)
  }
  assert.ok(await p.evaluate(()=>{ const s=document.querySelector('#share-dialog'); s.showModal(); const b=document.querySelector('#c-time').getBBox(); return b.x+b.width<750 }),'share card time overlaps the stats')
  assert.deepEqual(errors,[])
}

// Issue #92 acceptance, one block per item. Each prints "ok <item>" so a red run names the item.
async function check92(browser) {
  const p = await browser.newPage({ timezoneId:'UTC' })
  const errors = []
  p.on('pageerror',e => errors.push(e.message))
  const mk = (project,i,o={}) => ({
    project,name:['動態路由驗收','測試裝置工作階段'][i%2],started:'2026-12-12 09:30',
    model:'claude-opus-5-5',cost:[3,7][i%2],turns:8,agentMinutes:[12,28][i%2],
    tokens:40000,tests:i%2?'2 failed':'8 passed',level:'auto',...o
  })
  const two = ['agent-skills','GPU'].map((n,i)=>mk(n,i))
  const load = async (rows,width=1024) => {
    await p.setViewportSize({width,height:844})
    await p.goto('about:blank')
    await p.setContent(boardHtml(rows, Date.parse('2026-12-12T11:00Z')))
  }
  const text = sel => p.textContent(sel)
  const hoverLast = async () => { const b = await p.locator('#stream').boundingBox(); await p.mouse.move(b.x+b.width-2,b.y+b.height/2) }

  const press = async m => { const b = p.locator('[data-metric="'+m+'"]'); await b.focus(); await b.press('Enter') }
  // 1. metric switch clears the old tip and the old handlers.
  await load(two)
  await hoverLast()
  assert.equal(await p.isVisible('#tip'),true,'tip should show before the switch')
  await press('tokens') // keyboard, so the mouse stays over the chart and cannot hide the tip itself
  assert.equal(await p.isVisible('#tip'),false,'stale tip after metric switch')
  assert.equal(await p.evaluate(()=>document.querySelector('.hover-line').getAttribute('visibility')),'hidden','stale hover line after metric switch')
  await load(two.map(t=>({...t,cost:0})))
  await hoverLast()
  assert.equal(await p.isVisible('#tip'),true)
  await press('cost')
  assert.equal(await p.isVisible('#tip'),false,'stale tip on zero chart')
  assert.equal(await p.isVisible('#day'),false,'day slider left on an empty chart')
  assert.equal(await p.evaluate(()=>document.querySelector('#stream').onmousemove),null,'stale mouse handler on zero chart')
  await hoverLast()
  assert.equal(await p.isVisible('#tip'),false,'tip reappeared on zero chart')
  console.log('ok metric switch clears tip and events')

  // 2. four empty states, four different texts.
  const empty = async (rows,act) => { await load(rows); if (act) await act(); return text('.empty-chart') }
  const hideAll = async () => { await p.locator('#legend button').nth(0).click(); await p.locator('#legend button').nth(1).click() }
  const msgs = {
    none: await empty([mk('a',0,{started:'2026-01-01 09:30'})]),
    zero: await empty(two.map(t=>({...t,cost:0})),()=>p.click('[data-metric="cost"]')),
    unknown: await empty(two.map(t=>({...t,cost:null})),()=>p.click('[data-metric="cost"]')),
    hidden: await empty(two,hideAll)
  }
  assert.equal(new Set(Object.values(msgs)).size,4,'empty-state texts not distinct: '+JSON.stringify(msgs))
  console.log('ok four empty states',JSON.stringify(msgs))

  // 3. legend scope is stated; share preview and export agree with KPI and list.
  await load(two)
  await p.locator('#legend button').first().click()
  assert.match(await text('.legend + .sub'),/圖例.*趨勢圖/,'legend scope not stated')
  const nums = await p.evaluate(()=>{
    const svg = new XMLSerializer().serializeToString(document.querySelector('#card'))
    return {count:document.querySelector('#count').textContent, kpiCost:document.querySelectorAll('.kpi-value')[2].textContent.replace(/\D*↑.*|↓.*/,''),
      cardSessions:document.querySelector('#c-sessions').textContent, cardCost:document.querySelector('#c-cost').textContent,
      exported:svg.includes('>$10.00<') && svg.includes('id="c-sessions"')}
  })
  assert.equal(nums.count,'2'); assert.equal(nums.cardSessions,'2'); assert.equal(nums.cardCost,'$10.00'); assert.equal(nums.exported,true)
  console.log('ok legend scope and share consistency',JSON.stringify(nums))

  // 4. keyboard focus stays on the legend control (key, click, and a resize redraw).
  const focused = () => p.evaluate(()=>[...document.querySelectorAll('#legend button')].indexOf(document.activeElement))
  await load(two)
  const chip = p.locator('#legend button').nth(1)
  await chip.focus(); await chip.press('Space')
  assert.equal(await focused(),1,'focus lost after legend key toggle')
  await chip.click()
  assert.equal(await focused(),1,'focus lost after legend click')
  await p.setViewportSize({width:700,height:844}); await p.waitForTimeout(300)
  assert.equal(await focused(),1,'focus lost after resize redraw')
  console.log('ok legend keeps focus')

  // 5. names that are properties of Object.prototype.
  for (const name of ['constructor','__proto__','toString']) {
    await load([mk(name,0),mk('other',1)])
    assert.equal(await text('#c-sessions'),'2',name)
    assert.equal(await text('#c-cost'),'$10.00',name)
    const chips = await p.locator('#legend button').allTextContents()
    assert.ok(chips.some(c=>c.startsWith(name)),'legend lacks '+name)
    assert.equal(await p.locator('#stream path[fill^="url(#sf"]').count(),2,'chart lacks layer for '+name)
    await p.locator('#legend button').first().click(); await p.locator('#legend button').first().click()
    assert.equal(await text('#c-cost'),'$10.00',name+' after toggle')
    await load([mk(name,0)])
    assert.equal(await text('#c-cost'),'$3.00',name+' alone')
    assert.equal(await p.locator('#stream path[fill^="url(#sf"]').count(),1,'chart lacks layer for lone '+name)
  }
  console.log('ok inherited-property project names')

  // 6. five widths: no page-level horizontal scroll, long name does not widen, name and failure visible at once.
  const long = 'a'.repeat(64)
  for (const width of [320,390,768,1024,1440]) {
    for (const rows of [two,[mk(long,0),mk('GPU',1)]]) {
      await load(rows,width)
      for (const pick of [0,1]) {
        if (pick) await p.locator('#projects button').nth(1).click()
        await p.waitForTimeout(180)
        const g = await p.evaluate(()=>{
          const de = document.documentElement, vw = de.clientWidth
          const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return {l:b.left,r:b.right,t:b.top} }
          return {sw:de.scrollWidth,cw:vw,task:r('.task'),bad:r('.pill.bad'),tw:(document.querySelector('.table-wrap')||{}).scrollWidth,tc:(document.querySelector('.table-wrap')||{}).clientWidth}
        })
        const tag = width+'px '+(rows===two?'normal':'long')+' pick'+pick
        assert.ok(g.sw<=g.cw,'page scrolls sideways at '+tag+' '+JSON.stringify(g))
        assert.ok(g.tw<=g.tc,'table scrolls sideways at '+tag)
        if (rows===two && !pick) {
          assert.ok(g.task && g.task.l>=0 && g.task.r<=width && (width>390 || g.task.t<844),'task name not visible at '+tag)
          assert.ok(g.bad && g.bad.l>=0 && g.bad.r<=width && (width>390 || g.bad.t<844),'failed test not visible at '+tag)
        }
      }
    }
  }
  await load([mk(long,0)],390)
  const kpiH = await p.evaluate(()=>document.querySelector('#kpis').getBoundingClientRect().height)
  assert.ok(kpiH<=300,'KPI block too tall on 390px: '+kpiH)
  console.log('ok widths 320/390/768/1024/1440; kpi height at 390 =',kpiH)
  assert.deepEqual(errors,[])
}
;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM})
  try { await check(browser); await check92(browser) } finally { await browser.close() }
})().catch(e=>{ console.error(e); process.exitCode=1 })
