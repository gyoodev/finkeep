import type {MetadataRoute} from 'next';
import {origin} from '@/lib/seo';

export const dynamic='force-static';
export default function robots():MetadataRoute.Robots {
  // Crawlers must be able to read noindex on the private page shells.
  return {rules:{userAgent:'*',allow:'/',disallow:'/api/'},sitemap:`${origin}/sitemap.xml`};
}
