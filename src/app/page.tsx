import {origin,pages,publicMetadata} from '@/lib/seo';
import LandingPage from './welcome';

export const metadata=publicMetadata('/');
export default function Home(){
  const schema={
    '@context':'https://schema.org',
    '@graph':[
      {'@type':'WebSite',name:'FinKeep',url:origin, inLanguage:'en',publisher:{'@id':`${origin}/#organization`}},
      {'@type':'Organization','@id':`${origin}/#organization`,name:'FinKeep',url:origin,logo:`${origin}/apple-icon.png`},
      {'@type':'WebApplication',name:'FinKeep',url:origin,description:pages['/'].description,
        applicationCategory:'FinanceApplication',operatingSystem:'Web',publisher:{'@id':`${origin}/#organization`},
        offers:{'@type':'Offer',name:'Free',price:0,priceCurrency:'USD',url:`${origin}/pricing`}},
    ]
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/><LandingPage/></>
}
