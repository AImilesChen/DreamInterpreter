import {SitePage, siteMetadata} from '../../site-page.jsx';

export const generateMetadata = props => siteMetadata(props, 'pt');
export default function PortuguesePage(props) {
  return <SitePage {...props} locale="pt" />;
}
