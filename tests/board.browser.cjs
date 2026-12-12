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
  assert.match(await p.textContent('#tip'),/12m/)
  assert.deepEqual(errors,[])
}
;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM})
  try { await check(browser) } finally { await browser.close() }
})().catch(e=>{ console.error(e); process.exitCode=1 })
