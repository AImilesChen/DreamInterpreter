import {SitePage, siteMetadata} from '../../site-page.jsx';

export const generateMetadata = props => siteMetadata(props, 'zh');
export default function ChinesePage(props) {
  return <SitePage {...props} locale="zh" />;
}
