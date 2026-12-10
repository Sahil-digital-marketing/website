import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runServiceChecks } from './check-services.mjs'
import { runProcessChecks } from './check-process.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const servicesCheck = process.argv.includes('--services')
const processCheck = process.argv.includes('--process')
const layoutOnly = process.argv.includes('--layout-only')
const output = path.join(root, '.artifacts', processCheck ? 'process' : servicesCheck ? 'services' : 'homepage')
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
let chromePath
for (const candidate of chromeCandidates) {
  try { await fs.access(candidate); chromePath = candidate; break } catch { /* Try the next browser path. */ }
}
assert.ok(chromePath, 'Chrome is required; set CHROME_PATH to your Chrome/Chromium executable')
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'sahil-homepage-'))
await fs.mkdir(output, { recursive: true })
const url = process.env.SAHIL_BASE_URL || 'http://127.0.0.1:4173'
const chrome = spawn(chromePath, [
  '--headless=new', '--no-first-run', '--no-default-browser-check',
  '--no-sandbox', '--disable-gpu', '--disable-extensions', '--disable-background-networking',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank',
], { windowsHide: true, stdio: 'ignore' })

let socket
const pending = new Map()
const runtimeErrors = []
const imageRequests = new Set()
const failedResponses = []
let sequence = 0
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(check, description) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const value = await check()
      if (value) return value
    } catch { /* The browser may still be starting. */ }
    await delay(100)
  }
  throw new Error(`Timed out: ${description}`)
}

function send(method, params = {}) {
  const id = ++sequence
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)) }, 15000)
    pending.set(id, { resolve, reject, timeout })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
  return result.result.value
}

async function click(selector) {
  await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)}); const r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > innerHeight) el.scrollIntoView({block:'center',behavior:'instant'});
  })()`)
  await delay(400) // Let smooth-scroll state and scroll-triggered layout settle.
  const point = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2} })()`)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point })
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 })
}

async function screenshot(name, fullPage = false) {
  const metrics = await send('Page.getLayoutMetrics')
  const options = { format: 'png', captureBeyondViewport: fullPage }
  if (fullPage) options.clip = { x: 0, y: 0, width: metrics.cssContentSize.width, height: metrics.cssContentSize.height, scale: 1 }
  const shot = await send('Page.captureScreenshot', options)
  await fs.writeFile(path.join(output, name + '.png'), Buffer.from(shot.data, 'base64'))
}

async function checkImages(selector = 'img') {
  const images = await evaluate(`(async () => {
    const images = [...document.querySelectorAll(${JSON.stringify(selector)})];
    await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode() }));
    return images.map(image => ({ src: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight, sized: image.hasAttribute('width') && image.hasAttribute('height'), responsive: Boolean(image.srcset && image.sizes), alt: image.getAttribute('alt') }));
  })()`)
  for (const image of images) {
    assert.ok(image.src.startsWith(url + '/'), `Local image: ${image.src}`)
    assert.ok(image.width && image.height && image.sized, `Loaded, dimensioned image: ${image.src}`)
    if (image.src.includes('/images/home/')) assert.ok(image.responsive, 'Editorial photos have responsive sources')
    assert.notEqual(image.alt, null, 'Alt attribute is present')
  }
  return images.length
}

async function sectionScreenshot(selector, name) {
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`)
  await delay(500)
  // Keep the viewport fixed: oversized CDP clips can alter viewport-dependent layouts.
  await screenshot(name)
}

async function keypress(key, code = key) {
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code })
}

const results = []
try {
  const portFile = await waitFor(() => fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8'), 'browser startup')
  const port = Number(portFile.split('\n')[0])
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl)
  await once(socket, 'open')
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.exceptionThrown') runtimeErrors.push(message.params.exceptionDetails)
    if (message.method === 'Network.requestWillBeSent' && message.params.type === 'Image') imageRequests.add(message.params.request.url)
    if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) failedResponses.push(message.params.response.url)
    const callback = pending.get(message.id)
    if (!callback) return
    clearTimeout(callback.timeout)
    pending.delete(message.id)
    if (message.error) callback.reject(new Error(message.error.message))
    else callback.resolve(message.result)
  })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')
  if (layoutOnly) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 712, deviceScaleFactor: 1, mobile: false })
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await send('Page.navigate', { url })
    await waitFor(() => evaluate('Boolean(document.querySelector("#services .service-row"))'), 'desktop services')
    await evaluate('document.fonts.ready.then(() => true)')
    await evaluate('document.querySelector("#services").scrollIntoView({behavior:"instant",block:"start"})')
    await delay(350)
    console.log(await evaluate(`(() => { const section = document.querySelector('#services').getBoundingClientRect(); return {top:section.top,bottom:section.bottom,height:section.height,links:[...document.querySelectorAll('#services .service-row .text-link')].map(link=>link.getBoundingClientRect().bottom)} })()`))
    await screenshot('desktop-1600x712-services')
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url })
    await waitFor(() => evaluate('Boolean(document.querySelector(".particle-eagle.is-ready"))'), 'mobile eagle')
    await delay(600)
    await screenshot('review-mobile-eagle')
    await send('Emulation.setDeviceMetricsOverride', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url })
    await waitFor(() => evaluate('Boolean(document.querySelector("#services .service-row"))'), 'tablet services')
    await evaluate('document.fonts.ready.then(() => true)')
    await evaluate('document.querySelector("#services").scrollIntoView({behavior:"instant",block:"start"})')
    await delay(250)
    await screenshot('review-tablet-services')
  } else if (processCheck) {
    await runProcessChecks({ send, evaluate, click, waitFor, screenshot, sectionScreenshot, keypress, delay, url, output })
    assert.equal(runtimeErrors.length, 0, 'No process-page runtime exceptions')
    assert.deepEqual(failedResponses, [], 'No failed process-page resources')
  } else if (servicesCheck) {
    await runServiceChecks({ send, evaluate, click, waitFor, screenshot, sectionScreenshot, checkImages, keypress, delay, url, output })
    assert.equal(runtimeErrors.length, 0, 'No service-page runtime exceptions')
    assert.deepEqual(failedResponses, [], 'No failed service-page resources')
  } else {
  for (const theme of ['dark', 'light']) {
    for (const width of [375, 768, 1024, 1440]) {
      const height = width === 375 ? 812 : width === 768 ? 1024 : 900
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'no-preference' }] })
      if (results.length) await evaluate('localStorage.clear()')
      await send('Page.navigate', { url })
      await waitFor(() => evaluate('Boolean(document.querySelector(".particle-eagle canvas"))'), 'particle eagle')
      await waitFor(() => evaluate('Boolean(document.querySelector(".particle-eagle.is-ready"))'), 'particle eagle renders')
      await evaluate('document.fonts.ready.then(() => true)')
      await delay(1500) // Let the hero copy finish entering.
      await checkImages()
      const editorialImages = await evaluate(`({ eagleStill: Boolean(document.querySelector('.particle-eagle-still')?.naturalWidth), about: Boolean(document.querySelector('.about-photo img')?.naturalWidth), services: document.querySelectorAll('.service-row-art img').length, notes: document.querySelectorAll('.note-art img').length, contact: getComputedStyle(document.querySelector('.contact-photo')).display !== 'none' })`)
      assert.deepEqual(editorialImages, { eagleStill: true, about: true, services: 2, notes: 5, contact: true }, 'Homepage artwork and editorial photography are present')
      const metrics = await evaluate(`({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light', headings: document.querySelectorAll('h1').length, sections: document.querySelectorAll('main > section').length, links: [...document.querySelectorAll('a[href^="#"]')].every(a => document.getElementById(a.getAttribute('href').slice(1))) })`)
      assert.ok(metrics.scrollWidth <= width, `Overflow at ${width} ${theme}`)
      assert.equal(metrics.theme, theme)
      assert.equal(metrics.headings, 1)
      assert.ok(metrics.links, 'Anchor destinations exist')
      assert.ok(await evaluate(`(() => { const r = document.querySelector('.contact-aside').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth })()`), 'Contact copy stays in viewport')
      assert.ok(await evaluate(`(() => { const r = document.querySelector('.enquiry-form').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth })()`), 'Contact form stays in viewport')
      assert.ok(await evaluate(`(() => { const label = document.querySelector('.contact-topline .section-kicker'); return label.scrollWidth <= label.clientWidth })()`), 'Contact kicker does not clip')
      assert.equal(await evaluate('document.querySelector("h1").textContent'), 'The signature of success.')
      assert.ok(await evaluate(`['description', 'og:description', 'twitter:description'].every(name => document.querySelector('meta[name="'+name+'"],meta[property="'+name+'"]').content?.includes('SAHIL Digital Marketing'))`), 'Branded description metadata')
      assert.ok(await evaluate(`document.title.includes('SAHIL Digital Marketing') && document.querySelector('meta[property="og:title"]').content === document.title && document.querySelector('meta[name="twitter:title"]').content === document.title`), 'Exact title metadata')
      assert.equal(await evaluate('document.querySelector(".hero > .section-photo")'), null, 'Hero photo is replaced by eagle artwork')
      assert.equal(await evaluate('document.querySelector(".motion-control")'), null, 'Header motion control is removed')
      assert.equal(await evaluate('document.querySelectorAll(".footer-places a svg").length'), 3, 'Footer contact methods have icons')
      assert.ok(await evaluate(`document.querySelector('.brand-logo--${theme}').naturalWidth > 0`), 'Theme logo loads')
      assert.equal(await evaluate('document.querySelector(".footer-name")'), null, 'Oversized footer word is removed')
      if (theme === 'light') assert.equal(await evaluate('getComputedStyle(document.querySelector(".site-header .brand")).backgroundColor'), 'rgb(255, 255, 255)', 'Light logo has white backing')
      if (width === 375) {
        await click('.menu-toggle')
        await waitFor(() => evaluate('document.querySelector(".menu-toggle").getAttribute("aria-expanded") === "true"'), 'menu opens')
        assert.equal(await evaluate('document.querySelector(".menu-toggle").getAttribute("aria-expanded")'), 'true')
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' })
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' })
        await waitFor(() => evaluate('!document.querySelector(".mobile-navigation-panel")'), 'menu dismisses')
        assert.equal(await evaluate('document.activeElement.className'), 'menu-toggle')
        assert.equal(await evaluate('document.querySelector(".mobile-navigation-panel")'), null)
      }
      await evaluate('scrollTo({top:0,behavior:"instant"})')
      await screenshot(`${theme}-${width}-hero`)
      // Trigger the real scroll reveals before section captures.
      for (const selector of ['#about', '.vision', '#services', '#process', '#explore', '#notes', '#contact', '.site-footer']) {
        await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant'})`)
        await delay(80)
      }
      await delay(1500)
      await evaluate('scrollTo({top:0,behavior:"instant"})')
      await screenshot(`${theme}-${width}`)
      for (const selector of ['#about', '.vision', '#services', '#process', '#explore', '#notes', '#contact', '.site-footer']) {
        await sectionScreenshot(selector, `${theme}-${width}-${selector.replace(/[.#]/g, '')}`)
      }
      const undersized = await evaluate(`([...document.querySelectorAll('a,button,input,select,textarea')].filter(el => {
        const r = el.getBoundingClientRect(); const style = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && (r.width < 44 || r.height < 44);
      }).map(el => ({ className: el.className, text: el.textContent.trim() })))`)
      assert.deepEqual(undersized, [], '44px control targets')
      const serviceIds = ['web','growth']
      for (const id of serviceIds) {
        await click('#tab-' + id)
        await waitFor(() => evaluate(`document.querySelector('#tab-${id}').getAttribute('aria-selected') === 'true'`), `service selection: ${id}`)
        await checkImages('.explorer-image')
        assert.ok(await evaluate('document.documentElement.scrollWidth') <= width, 'Service panel does not overflow')
        if (width === 375 || width === 1440) await sectionScreenshot('.explorer-panel', `${theme}-${width}-service-${id}`)
      }
      if (width === 375 || width === 1440) {
        const notePaths = await evaluate('[...document.querySelectorAll(".note-tile a")].map(link => new URL(link.href).pathname)')
        assert.deepEqual(notePaths, ['/field-notes/social-media-community','/field-notes/seo-search-intent','/field-notes/google-ads-conversions','/field-notes/content-with-purpose','/field-notes/marketing-measurement'])
        for (const notePath of notePaths) assert.equal(await evaluate(`fetch(${JSON.stringify(notePath)}).then(response => response.status)`), 200, `Article route ${notePath}`)
        await click('.notes-filters button:nth-child(2)')
        assert.equal(await evaluate('document.querySelectorAll(".note-tile").length'), 1, 'Filtered note count')
        assert.equal(await evaluate('new URLSearchParams(location.search).get("noteTopic")'), 'Social Media')
        await click('.note-tile a')
        await waitFor(() => evaluate('location.pathname === "/field-notes/social-media-community"'), 'article opens')
        assert.ok((await evaluate('document.querySelector(".field-note-page h1")?.textContent')).includes('audience'))
        await delay(350)
        await checkImages('.field-note-image')
        await screenshot(`${theme}-${width}-article`)
        await evaluate('history.back()')
        await waitFor(() => evaluate('location.pathname === "/" && document.querySelectorAll(".note-tile").length === 1'), 'Back restores note filter')
      }
      await evaluate('document.querySelector("#tab-web").focus()')
      await keypress('ArrowDown')
      assert.equal(await evaluate('document.activeElement.id'), 'tab-growth', 'Keyboard service navigation')
      assert.ok(await evaluate('document.activeElement.matches(":focus-visible") && getComputedStyle(document.activeElement).outlineStyle !== "none"'), 'Visible keyboard focus')
      results.push({ ...metrics, menu: width === 375 ? 'pass' : 'not applicable', eagle: 'pass' })
      console.log(`${theme} ${width}: layout, anchors, articles, eagle${width === 375 ? ', menu and Escape' : ''} passed`)
    }
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 712, deviceScaleFactor: 1, mobile: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
  await send('Page.navigate', { url })
  await waitFor(() => evaluate('Boolean(document.querySelector("#services .service-row"))'), 'desktop services')
  await evaluate('document.fonts.ready.then(() => true)')
  await evaluate('document.querySelector("#services").scrollIntoView({behavior:"instant",block:"start"})')
  await delay(300)
  const compactServices = await evaluate(`(() => { const section = document.querySelector('#services').getBoundingClientRect(); const links = [...document.querySelectorAll('#services .service-row .text-link')].map(link => link.getBoundingClientRect().bottom); return { top: section.top, bottom: section.bottom, links } })()`)
  assert.ok(compactServices.top >= 75 && compactServices.bottom <= 712, `Complete services section fits a 1600×712 desktop view: ${JSON.stringify(compactServices)}`)
  assert.ok(compactServices.links.every(bottom => bottom <= 712), 'Both service links are visible in one view')
  await screenshot('desktop-1600x712-services')

  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url })
  await waitFor(() => evaluate('Boolean(document.querySelector(".theme-toggle"))'), 'theme control')
  const beforeTheme = await evaluate('document.documentElement.classList.contains("dark")')
  await click('.theme-toggle')
  await waitFor(() => evaluate(`localStorage.getItem("sahil-theme") === ${JSON.stringify(beforeTheme ? 'light' : 'dark')}`), 'theme changes')
  await send('Page.reload')
  await waitFor(() => evaluate('Boolean(document.querySelector(".theme-toggle"))'), 'persisted theme')
  await delay(1200) // Next.js renders controls before their client handlers hydrate.
  assert.equal(await evaluate('document.documentElement.classList.contains("dark")'), !beforeTheme)

  // Choosing a service updates the panel and opens its detail page.
  await click('#tab-growth')
  await waitFor(() => evaluate('document.querySelector("#tab-growth").getAttribute("aria-selected") === "true"'), 'service tab selects')
  assert.match(await evaluate('document.querySelector(".explorer-tagline").textContent'), /growth|content|presence/i)
  assert.equal(await evaluate('new URL(document.querySelector(".explorer-start").href).pathname'), '/services/digital-growth')
  assert.equal(await evaluate('document.querySelector("dialog.reader")'), null, 'Notes use article pages')
  assert.equal(await evaluate('document.querySelector("#faq")'), null, 'FAQ removed')
  await evaluate('document.querySelector("form").reset()')
  assert.equal(await evaluate('document.querySelector("form").checkValidity()'), false)
  await evaluate(`(() => { for (const [name,value] of Object.entries({name:'Test Business',email:'test@example.com',project:'A business website and marketing enquiry.'})) document.querySelector('[name="'+name+'"]').value=value; document.querySelector('[name="service"]').selectedIndex=1 })()`)
  assert.equal(await evaluate('document.querySelector("form").checkValidity()'), true)
  if (await evaluate('Boolean(document.querySelector(".turnstile-error"))')) {
    assert.ok(await evaluate('document.querySelector(".enquiry-form button[type=submit]").disabled'), 'Submit is disabled while enquiries are unavailable')
    assert.ok(await evaluate('Boolean(document.querySelector(".turnstile-error a[href^=mailto]"))'), 'Direct email fallback is available')
    assert.ok(await evaluate('Boolean([...document.querySelectorAll(".turnstile-error a")].some(a => a.href.startsWith("https://wa.me/")))'), 'WhatsApp fallback is available')
    await click('.turnstile-error button')
    await waitFor(() => evaluate('Boolean(document.querySelector(".turnstile-error"))'), 'security retry result')
    assert.equal(await evaluate('document.querySelector("[name=name]").value'), 'Test Business', 'Retry preserves entered details')
  }

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await evaluate('scrollTo({top:0,behavior:"instant"})')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero-copy h1")).animationName'), 'none')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".intro-sequence") || document.querySelector(".ambient-scene")).display'), 'none')
  await screenshot('reduced-motion')
  for (const [width, height] of [[340, 234], [454, 312]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url })
    await waitFor(() => evaluate('Boolean(document.querySelector(".menu-toggle"))'), 'short viewport header')
    await delay(700)
    await click('.menu-toggle')
    await waitFor(() => evaluate('Boolean(document.querySelector(".mobile-navigation-panel"))'), 'short viewport menu')
    await delay(400)
    assert.ok(await evaluate('Boolean(document.elementFromPoint(innerWidth / 2, 100)?.closest(".mobile-navigation-panel"))'), 'Menu is visible above the page')
    assert.ok(await evaluate('Number(getComputedStyle(document.querySelector(".mobile-navigation-panel")).opacity) > 0.95'), 'Menu is opaque when motion is paused')
    const panel = await evaluate(`(() => { const element = document.querySelector('.mobile-navigation-panel'); const rect = element.getBoundingClientRect(); return { top: rect.top, bottom: rect.bottom, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight, background: getComputedStyle(element).backgroundColor, locked: document.body.classList.contains('menu-open'), inert: document.querySelector('main').inert } })()`)
    assert.ok(panel.top >= 70 && panel.bottom <= height + 1, 'Menu fits the viewport below the header')
    assert.ok(panel.scrollHeight > panel.clientHeight, 'Short menu has a scrollable surface')
    assert.notEqual(panel.background, 'rgba(0, 0, 0, 0)', 'Menu has an opaque background')
    assert.ok(panel.locked && panel.inert, 'Background content is inactive')
    await evaluate('document.querySelector(".mobile-navigation-panel").scrollTop = document.querySelector(".mobile-navigation-panel").scrollHeight')
    assert.ok(await evaluate('document.querySelector(".mobile-navigation-panel a:last-child").getBoundingClientRect().bottom <= innerHeight'), 'Last menu action is reachable')
    await screenshot(`short-menu-${width}x${height}`)
    await keypress('Escape')
    await waitFor(() => evaluate('!document.querySelector(".mobile-navigation-panel")'), 'short viewport menu closes')
  }
  assert.equal(runtimeErrors.length, 0, 'No runtime exceptions')
  assert.deepEqual(failedResponses, [], 'No failed resource requests')
  assert.ok([...imageRequests].every(src => src.startsWith(url + '/')), 'All image requests are local')
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, runtimeErrors, failedResponses, localImageRequests: imageRequests.size, responsiveImages: 'pass', controlTargets: 'pass', keyboardTabs: 'pass', keyboardFocus: 'pass', themePersistence: 'pass', serviceExplorer: 'pass', articleRoutes: 'pass', faqRemoved: 'pass', formValidation: 'pass', reducedMotion: 'pass' }, null, 2))
  console.log('Theme persistence, service explorer, article routes, FAQ removal, form validation, reduced motion, runtime errors: passed')
  console.log(`Screenshots: ${output}`)
  }
} finally {
  socket?.close()
  chrome.kill()
}
