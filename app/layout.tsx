import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
});

const ibmMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
});

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Sample Label Data Entry System',
  description:
    'Offline-first industrial sample label data entry, bulk generation, and A4 label printing workstation.',
  openGraph: {
    title: 'Sample Label Data Entry System',
    description:
      'Offline-first industrial sample label data entry, bulk generation, and A4 label printing workstation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sample Label Data Entry System',
    description:
      'Offline-first industrial sample label data entry, bulk generation, and A4 label printing workstation.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SampleLabels',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${dmSans.variable} ${ibmMono.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
