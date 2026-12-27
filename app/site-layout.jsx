import './globals.css';
import './art-center.css';
import './art-collection.css';
import './dictionary.css';
import './dictionary-themes.css';
import './spaceship.css';
import './dream-scenarios.css';
import './dream-detail.css';
import './home.css';
import './deep-reading.css';
import './account.css';
import './journal.css';
import './locale.css';
import './local-forms.css';
import {origin} from '../lib/routes.mjs';
import design from '../generated/design.json';
import {indexingEnabled, productionBuild} from '../lib/config.mjs';

// Public Bing verification value for dreaminterpretation.online only.
const bingVerification = process.env.DREAM_BING_VERIFICATION ||
  (productionBuild ? '5B3F27784F92AB167C79A47A4BC185D0' : undefined);

export const metadata = {
  metadataBase: new URL(origin),
  verification: indexingEnabled ? {
    google: process.env.DREAM_GSC_VERIFICATION,
    other: bingVerification ? {'msvalidate.01':bingVerification} : {},
  } : undefined,
  icons: {
    icon: [
      {url: '/ui/assets/favicon-16.png', sizes: '16x16'},
      {url: '/ui/assets/favicon-32.png', sizes: '32x32'},
    ],
    apple: '/ui/assets/apple-touch-icon.png',
  },
};
export default function SiteLayout({children,lang='en'}) {
  return (
    <html lang={lang}>
      <head>
        <link rel="stylesheet" href={productionBuild ? design.assets.style : '/ui/system/site.css'} />
        {productionBuild && <>
          <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/ui/assets/fonts/dm-sans-latin-wght-normal.woff2" />
          {lang!=='zh-Hans' && <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/ui/assets/fonts/source-serif-4-latin-wght-normal.woff2" />}
          <link rel="modulepreload" href={design.assets.script} />
        </>}
      </head>
      <body>{children}</body>
    </html>
  );
}
