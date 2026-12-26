import SiteLayout from '../site-layout.jsx';

export {metadata} from '../site-layout.jsx';

export default function PortugueseLayout({children}) {
  return <SiteLayout lang="pt-BR">{children}</SiteLayout>;
}
