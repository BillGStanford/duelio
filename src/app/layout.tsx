import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import SessionProvider from '@/components/Session';
import { Footer, Nav } from '@/components/Nav';
import { SITE_URL } from '@/lib/site';
import './globals.css';

const display = localFont({ src: '../assets/display.woff2', variable: '--display', weight: '200 800', display: 'swap' });
const body = localFont({ src: '../assets/body.woff2', variable: '--body', weight: '100 900', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Duelio: rate anything', template: '%s | Duelio' },
  description: 'Thumbs up or thumbs down on movies, music, food, sports, people and places. See where everyone lands, and settle the hourly duel.',
  openGraph: { siteName: 'Duelio', type: 'website' },
  twitter: { card: 'summary_large_image' },
  other: { 'google-adsense-account': 'ca-pub-5222388837833339' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fff8ee' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable}`}>
        <Script id="google-adsense" strategy="afterInteractive" crossOrigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5222388837833339" />
        <Script id="ga-init" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-5HEWDYYCEC');`}</Script>
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-5HEWDYYCEC" strategy="afterInteractive" />
        <SessionProvider>
          <a className="skip" href="#main">Skip to content</a>
          <Nav />
          <main id="main">{children}</main>
          <Footer />
        </SessionProvider>
      </body>
    </html>
  );
}
