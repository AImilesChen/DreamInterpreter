import {SitePage, siteMetadata} from '../site-page.jsx';

export const generateMetadata = props => siteMetadata(props);
export default function Page(props) {
  return <SitePage {...props} locale="en" />;
}
