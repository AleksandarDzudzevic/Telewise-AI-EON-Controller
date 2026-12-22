import {readFileSync,writeFileSync} from 'node:fs'
const day=process.argv[2]
if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('Supply YYYY-MM-DD')
const read=f=>JSON.parse(readFileSync(f))
const folder='data/'+day+'/'
const results=[]
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Belgrade',dateStyle:'short',timeStyle:'short'})
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
for(const [name,key] of Object.entries(read('sample.json'))){
 const c=read('data/channels.json').find(c=>[c.fullName,c.name].includes(name))
 const {events}=read('data/'+c.id+'.json')
 const rows=events.filter(e=>e.localStart.startsWith(day)).map(e=>[e.localStart.slice(11,16),e.title])
 const dom=read(folder+c.id+'.dom.json')
 const shown=Object.values(dom.rows)
 const errors=rows.filter(([t,n],i)=>t!==shown[i]?.[0]||n!==shown[i]?.[1])
 const r={name,total:events.length,eon:rows.length,shown:shown.length,errors:errors.length,allRows:dom.count===events.length}
 if(key){
  const xml=read(folder+key+'.json').map(([t,n])=>[fmt.format(new Date(t)),n]).filter(([t])=>t.startsWith(day)).map(([t,n])=>[t.slice(-5),n]).sort()
  const starts=rows.filter(([t])=>xml.some(x=>x[0]===t))
  const titles=rows.filter(([t,n])=>xml.some(x=>x[0]===t&&norm(n)===norm(x[1])))
  Object.assign(r,{xml:xml.length,starts:starts.length,titles:titles.length,sequence:rows.length===xml.length&&rows.every(([t],i)=>t===xml[i][0]),shift:rows.filter(([t],i)=>xml.some(([s],j)=>s===t&&i!==j)).length})
 }
 results.push(r)
}
console.table(results)
writeFileSync(folder+'metrics.json',JSON.stringify(results,null,2))
