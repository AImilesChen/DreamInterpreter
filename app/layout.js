import './globals.css';
import {origin} from '../lib/routes.mjs';

export const metadata = {
  metadataBase: new URL(origin),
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
