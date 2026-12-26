import SiteLayout from '../site-layout.jsx';

export {metadata} from '../site-layout.jsx';

export default function FrenchLayout({children}) {
  return <SiteLayout lang="fr">{children}</SiteLayout>;
}
