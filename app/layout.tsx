import type { Metadata, Viewport } from 'next';
import { Cinzel, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#1A120E',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Loodu Royale — Royal Heritage Multiplayer Ludo',
  description:
    'Mobile-first real-time multiplayer Ludo crafted in Royal Heritage walnut, ivory, and brass with Classic and Quick Rush modes, global leaderboards, daily challenges, unlockable themes, and offline sync.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'LooduRoyale',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Loodu Royale — Royal Heritage Multiplayer Ludo',
    description:
      'Play Classic 4-Token & Quick 2-Token Rush Ludo online with friends or offline against tactical bots with cross-device syncing.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Loodu Royale — Royal Heritage Multiplayer Ludo',
    description:
      'Play Classic 4-Token & Quick 2-Token Rush Ludo online with friends or offline against tactical bots with cross-device syncing.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[#1A120E] text-[#F7F0E3] selection:bg-[#C89B3C]/30 selection:text-[#F7F0E3]"
      >
        {children}
      </body>
    </html>
  );
}
