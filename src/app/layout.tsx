import type {Metadata, Viewport} from 'next';
import { NativeNavigation } from '@/components/native-navigation';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { origin } from '@/lib/seo';


export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: 'FinKeep',
  applicationName: 'FinKeep',
  robots: { index: false, follow: false },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#00795d',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="font-body antialiased">
        <NativeNavigation />
        <FirebaseClientProvider>
          {children}
        </FirebaseClientProvider>
        <Toaster />
      </body>
    </html>
  );
}
