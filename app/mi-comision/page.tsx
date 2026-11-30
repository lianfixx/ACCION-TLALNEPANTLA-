import {enlacesPaused} from '@/lib/enlaces';
import {enlacesPauseNotice} from '@/lib/enlaces-shared';
import {redirect} from 'next/navigation';
import {getStaffIdentity} from '@/lib/staff-auth';
import Workspace from './Workspace';
import {workspaceTab} from '@/lib/workspace-navigation';
import {isCommission} from '@/lib/commissions';
import {siteContent} from '@/lib/site-content';
import {CommissionCatalogProvider} from '@/app/CommissionCatalog';
export const dynamic='force-dynamic';
export const metadata={title:'Mi comisión',robots:{index:false,follow:false,noarchive:true}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){const q=await searchParams,tab=workspaceTab(q.tab),area=isCommission(q.commission)?q.commission:'';const search=new URLSearchParams();if(tab)search.set('tab',tab);if(area)search.set('commission',area);const user=await getStaffIdentity();if(!user)redirect('/ingresar?returnTo='+encodeURIComponent('/mi-comision'+(search.size?'?'+search.toString():'')));const content=await siteContent();return <CommissionCatalogProvider commissions={content.commissions} steps={content.steps}>{enlacesPaused()&&<div className="registry-pause-bar"><p className="registry-pause" role="status">{enlacesPauseNotice}</p></div>}<Workspace accountId={user.accountId} key={`${user.accountId}:${tab}:${area}`} initialTab={tab} initialArea={area}/></CommissionCatalogProvider>}
