'use client';
import {useContext,useState} from 'react';
import Link from 'next/link';
import {ArrowRight,Check,ChevronDown,ChartNoAxesCombined,Wallet,ScanLine,ShieldCheck,Sparkles,Loader2,Layers,ArrowUpRight} from 'lucide-react';
import {collection,orderBy,query} from 'firebase/firestore';
import {FirebaseContext,useMemoFirebase,useLiveCollection} from '@/firebase';
import {authenticatedFetch} from '@/lib/api';
import {Button} from '@/components/ui/button';
import type {Plan} from '@/lib/types';

const limits=[
 ['Accounts','3','Unlimited'],['Monthly budgets','5','Unlimited'],['Savings goals','2','Unlimited'],
 ['AI requests per month','15','500','Service dependent'],['Receipt scans per month','3','100','Service dependent'],
 ['CSV and Excel exports','Included','Included'],['Cash forecasts','—','Included'],
 ['Portfolio allocation','—','Included'],['Dashboard customization','—','Included'],['Printable reports','—','Included']
];
const tools=[
 {icon:Wallet,name:'Everyday finances',text:'Track income and expenses across your accounts. Set category budgets and savings goals.',href:'/dashboard/budgets',action:'Open budgets'},
 {icon:ChartNoAxesCombined,name:'Cash flow planning',text:'Test a purchase against your 30, 60 and 90-day forecasts and review your portfolio allocation.',href:'/dashboard/plan?view=worth',action:'Explore forecasts'},
 {icon:ScanLine,name:'Receipt capture',text:'Turn a receipt into an expense with AI. Review the amount and category before saving.',href:'/dashboard/plan?view=scan',action:'Scan a receipt'},
];
type Props={account?:'included'|'loading'|'error'|'pro'|'free';status?:string;offline?:boolean};
export function Plans({account,status,offline}:Props){
 const billing=process.env.NEXT_PUBLIC_BILLING==='true';
 const context=useContext(FirebaseContext)
 const db=context?.firestore
 const plansQuery=useMemoFirebase(()=>db&&billing?query(collection(db,'plans'),orderBy('price')):null,[db,billing])
 const {data:plans}=useLiveCollection<Plan>(plansQuery)
 const [busy,wait]=useState(false)
 const [error,setError]=useState('')
 const [differences,filter]=useState(false)
 const manage=account==='pro'||!!status&&status!=='canceled'
 const signedIn=!!account||!!context?.user
 const destination=signedIn?'/dashboard/pricing':'/signup'
 const label=account==='loading'?'Checking your plan…':account==='error'?'Plan unavailable':account==='pro'?'Current plan · Pro':account==='free'?'Current plan · Free':'Free to start'
 async function checkout(){
   wait(true);setError('')
   try{
     const res=await authenticatedFetch('/api/billing',{method:'POST'})
     if(!res.ok)throw Error()
     const {url}=await res.json()
     if(typeof url!=='string'||new URL(url).protocol!=='https:')throw Error()
     location.assign(url)
   }catch{
     setError('We couldn’t open Stripe. Check your connection and try again, or contact support.')
     wait(false)
   }
 }
 return <div className="max-w-5xl mx-auto space-y-6">
  <div className="line flex-wrap"><h1 className="!text-3xl">{account?'My plan & billing':'Plans & pricing'}</h1>
   <Link href="/#contact" className="text-sm text-primary font-medium inline-flex items-center gap-1">Contact support <ArrowUpRight size={15}/></Link>
  </div>
  <section className="money-surface text-white p-6 sm:p-9 flex flex-wrap gap-6 justify-between items-center">
   <div className="max-w-xl">
    <div className="inline-flex items-center gap-2 rounded-full bg-white/10 text-emerald-100 px-3 py-1 text-xs font-semibold"><ShieldCheck size={16}/>{billing?label:'Full access included'}</div>
    <h2 className="!text-3xl sm:!text-4xl mt-5 mb-3">{billing?(account==='pro'?'Your Pro subscription':'Find your plan'):'All tools, free to use.'}</h2>
    <p className="text-sm text-emerald-50 leading-relaxed">{billing?(manage?`Subscription status: ${status || 'active'}. Review invoices and payment details in Stripe.`:'Start with everyday budgeting or choose Pro for higher limits, forecasts and printable reports.'):'No subscription or payment details required. Accounts, budgets and savings goals are unlimited while billing is off.'}</p>
   </div>
   {!billing?<div className="sm:text-right"><div className="mb-4"><strong className="text-5xl tracking-tight">$0</strong> / month</div>
    <Button asChild className="rounded-full bg-lime-200 text-emerald-950 hover:bg-lime-100"><Link href={signedIn?'/dashboard':'/signup'}>{signedIn?'Open dashboard':'Create free account'} <ArrowRight/></Link></Button></div>
    :account&&manage?<Button onClick={checkout} disabled={busy||offline||account==='loading'||account==='error'} className="rounded-full bg-lime-200 text-emerald-950 hover:bg-lime-100">{busy?<Loader2 className="animate-spin"/>:<ArrowUpRight/>}Manage subscription</Button>:<Layers size={62} className="hidden lg:block text-lime-200 mr-6" strokeWidth={1.3}/>}
  </section>
  {error&&<p role="alert" className="panel text-destructive">{error}</p>}
  {billing&&account==='error'&&<p role="alert">Your subscription couldn’t be verified. Reload before making billing changes.</p>}
  {!billing?<div className="metrics grid gap-4 lg:grid-cols-3">
   {tools.map(({icon:Icon,name,text,href,action})=><section className="panel flex flex-col" key={name}>
    <div className="metric-icon"><Icon/></div><h2>{name}</h2><p className="hint flex-1">{text}</p>
    {signedIn&&<Link className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline" href={href}>{action}<ArrowRight size={16}/></Link>}
   </section>)}
  </div>:<>
   <div className="metrics grid gap-5 lg:grid-cols-2">
   {['Free','Pro'].map((name,i)=>{
     const tier=plans?.find(p=>p.name.trim().toLowerCase()===name.toLowerCase())
     const Icon=i?Sparkles:Wallet;
     const current=account===name.toLowerCase()
     return <section key={name} className={`panel flex flex-col !p-6 ${i?'border-primary ring-2 ring-primary/10':''}`}>
       <div className="line"><div className="flex gap-3 items-center"><span className="metric-icon"><Icon/></span><h2 className="!text-2xl">{name}</h2></div>
        {(current||tier?.isPopular)&&<span className="rounded-full px-3 py-1 text-xs bg-accent text-accent-foreground font-semibold">{current?'Current plan':'Featured'}</span>}</div>
       <p className="hint">{tier?.description||(i?'For long-term planning and detailed reports.':'For tracking spending and building a budget.')}</p>
       <div>{!i||tier&&tier.price>0?<><strong className="text-4xl">${i?tier?.price:0}</strong><span className="hint"> USD / month</span></>:<strong className="text-xl">Price shown at checkout</strong>}</div>
       <ul className="space-y-3 flex-1">{(tier?.features?.length?tier.features:i?['Unlimited accounts, budgets and goals','500 AI requests and 100 scans per month','Cash forecasts and portfolio allocation','Custom dashboard and printable reports']:['3 accounts, 5 budgets and 2 goals','15 AI requests and 3 scans per month','Transaction tracking','CSV and Excel exports']).map((feature,j)=><li className="flex gap-2 text-sm" key={j}><Check size={17} className="text-primary shrink-0"/>{feature}</li>)}</ul>
       {!account?<Button asChild variant={i?'default':'outline'}><Link href={destination}>{signedIn?'View my plan':i?'Sign up to review Pro':'Start free'}<ArrowRight/></Link></Button>:
       !i?<Button asChild variant="outline"><Link href="/dashboard">Open dashboard</Link></Button>:
       !manage?<Button disabled={busy||offline||account!=='free'} onClick={checkout}>{busy?<Loader2 className="animate-spin"/>:<ArrowUpRight/>}Review Pro at checkout</Button>:<Button asChild><Link href="/dashboard/plan?view=worth">View net worth</Link></Button>}
     </section>
   })}
   </div>
   <p className="hint">Confirm the final price, currency and renewal terms in Stripe before subscribing. AI requests and scan attempts count toward monthly limits.</p>
   {plans?.filter(p=>!['free','pro'].includes(p.name.trim().toLowerCase())).map(p=><details key={p.id} className="panel"><summary className="cursor-pointer font-semibold">{p.name} · ${p.price} USD / month · not available online</summary><p>{p.description}</p><ul>{p.features.map((f,i)=><li key={i}>{f}</li>)}</ul></details>)}
  </>}
  <section className="panel">
    <div className="line flex-wrap"><h2>{billing?'Compare plans':'Included features'}</h2>
    {billing&&<label className="flex gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={differences} onChange={e=>filter(e.target.checked)}/>Only differences</label>}</div>
    <table className="w-full text-sm text-left"><thead><tr className="text-muted-foreground"><th scope="col" className="pb-3">Feature</th>{billing&&<th scope="col" className="text-right pb-3">Free</th>}<th scope="col" className="text-right pb-3">{billing?'Pro':'Your access'}</th></tr></thead>
    <tbody>{limits.filter(([,a,b])=>!differences||a!==b).map(([feature,free,pro,included])=><tr key={feature} className="border-t hover:bg-muted/50"><th scope="row" className="py-3 pr-2 font-medium">{feature}</th>{billing&&<td className="text-right text-muted-foreground">{free}</td>}<td className="text-right pl-3 font-semibold text-primary">{billing?pro:included??pro}</td></tr>)}</tbody></table>
  </section>
  <section className="panel">
   <h2>Billing questions</h2>
   {[[billing?'Where can I change my subscription?':'Will I be charged automatically?',billing?'Open My plan & billing from the dashboard, then choose Manage subscription to review available changes in Stripe.':'No. Billing is disabled. A paid subscription requires a separate checkout.'],
     ['How do receipt scans work?','Upload a receipt to create a draft transaction. AI tools require a configured service and an internet connection. Review every draft before saving.']].map(([q,a])=><details key={q} className="group border-t pt-4"><summary className="line text-sm font-semibold cursor-pointer">{q}<ChevronDown size={16} className="group-open:rotate-180 transition-transform"/></summary><p className="mt-2 hint">{a}</p></details>)}
   <Link href="/faq" className="block text-primary text-sm font-semibold">More questions →</Link>
  </section>
 </div>
}
