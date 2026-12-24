import SiteLayout from '../site-layout.jsx';

export {metadata} from '../site-layout.jsx';

export default function ChineseLayout({children}) {
  return <SiteLayout lang="zh-Hans">{children}</SiteLayout>;
}
