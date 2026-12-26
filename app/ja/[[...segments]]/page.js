import {SitePage, siteMetadata} from '../../site-page.jsx';

export const generateMetadata = props => siteMetadata(props, 'ja');
export default function JapanesePage(props) {
  return <SitePage {...props} locale="ja" />;
}
