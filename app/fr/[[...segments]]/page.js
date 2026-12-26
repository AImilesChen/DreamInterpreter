import {SitePage, siteMetadata} from '../../site-page.jsx';

export const generateMetadata = props => siteMetadata(props, 'fr');
export default function FrenchPage(props) {
  return <SitePage {...props} locale="fr" />;
}
