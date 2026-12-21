import './globals.css';
import './art-center.css';
import './art-collection.css';
import './dictionary.css';
import './spaceship.css';
import './dream-detail.css';
import './home.css';
import './deep-reading.css';
import './account.css';
import './journal.css';
import {origin} from '../lib/routes.mjs';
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
export default function RootLayout({children}) {
  return (
    <html lang="en">
      <head><link rel="stylesheet" href="/ui/system/site.css" /></head>
      <body>{children}</body>
    </html>
  );
}
