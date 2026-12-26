import {SitePage, siteMetadata} from '../../site-page.jsx';

export const generateMetadata = props => siteMetadata(props, 'es');
export default function SpanishPage(props) {
  return <SitePage {...props} locale="es" />;
}
