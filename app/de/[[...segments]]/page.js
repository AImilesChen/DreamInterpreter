import {SitePage, siteMetadata} from '../../site-page.jsx';

export const generateMetadata = props => siteMetadata(props, 'de');
export default function GermanPage(props) {
  return <SitePage {...props} locale="de" />;
}
