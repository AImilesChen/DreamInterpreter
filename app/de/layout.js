import SiteLayout from '../site-layout.jsx';

export {metadata} from '../site-layout.jsx';

export default function GermanLayout({children}) {
  return <SiteLayout lang="de">{children}</SiteLayout>;
}
