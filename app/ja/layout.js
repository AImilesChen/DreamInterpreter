import SiteLayout from '../site-layout.jsx';

export {metadata} from '../site-layout.jsx';

export default function JapaneseLayout({children}) {
  return <SiteLayout lang="ja">{children}</SiteLayout>;
}
