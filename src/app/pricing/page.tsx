import {PublicShell} from '@/components/public-shell';
import {Plans} from '@/components/plans';
import {publicMetadata} from '@/lib/seo';

export const metadata=publicMetadata('/pricing');
export default function Pricing(){
  return <PublicShell><Plans/></PublicShell>
}
