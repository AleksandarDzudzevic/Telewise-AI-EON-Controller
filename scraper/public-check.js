import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const day=process.argv[2]
if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('Supply YYYY-MM-DD')
const read=f=>JSON.parse(readFileSync(f))
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({timezoneId:'Europe/Belgrade'})
 await p.goto('https://epg.sbb.rs/',{waitUntil:'domcontentloaded'})
 await p.locator('.channel-title').first().waitFor()
 mkdirSync('data/'+day,{recursive:true})
 for(const name of (process.argv.length>3 ? process.argv.slice(3) : Object.keys(read("sample.json")))){
  const c=read('data/channels.json').find(c=>[c.fullName,c.name].includes(name))
  const positions=await p.locator('.channel-position').allTextContents()
  const label=p.locator('.channel-title').nth(positions.findIndex(n=>Number(n)===c.position))
  if((await label.textContent()).trim()!==c.name) throw Error(name)
  await Promise.all([p.waitForResponse(r=>new URL(r.url()).searchParams.get('cid')===String(c.id)&&r.url().includes('/events/epg')),label.click()])
  await p.waitForTimeout(1800)
  const items=p.locator('.event-list li.event')
  const count=await items.count()
  const markers=await p.locator('.event-list li').evaluateAll((els,day)=>{
   let active=false,i=0,out=[]
   for(const e of els){
    if(e.classList.contains('date'))active=e.className.includes(day)
    else if(e.classList.contains('event')){if(active)out.push(i);i++}
   }return out
  },day)
  const rows={}
  for(const i of markers.filter((_,i)=>i%30===0)){
   await items.nth(i).evaluate(e=>e.scrollIntoView({block:'center'}))
   await p.waitForTimeout(450)
   Object.assign(rows,await items.evaluateAll((els,ids)=>Object.fromEntries(ids.map(i=>[i,[els[i]?.querySelector('.event-subtitle')?.textContent,els[i]?.querySelector('.event-title')?.textContent]]).filter(r=>r[1][1])),markers))
   if(Object.keys(rows).length===markers.length)break
  }
  console.log(name,count,markers.length,Object.keys(rows).length)
  writeFileSync('data/'+day+'/'+c.id+'.dom.json',JSON.stringify({count,markers,rows}))
 }
}finally{await b.close()}
