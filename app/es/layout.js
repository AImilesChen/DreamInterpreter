import SiteLayout from '../site-layout.jsx';

export {metadata} from '../site-layout.jsx';

export default function SpanishLayout({children}) {
  return <SiteLayout lang="es">{children}</SiteLayout>;
}
