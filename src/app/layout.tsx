import type { Metadata, Viewport } from 'next';
import { NativeNavigation } from '@/components/native-navigation';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { AppSettingsProvider } from '@/components/app-settings-provider';
import { getServerAppSettings } from '@/lib/app-settings-server';
import { origin } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getServerAppSettings();
  return {
    metadataBase: new URL(origin),
    title: settings.siteName,
    applicationName: settings.siteName,
    description: settings.siteDescription,
    robots: { index: false, follow: false },
    verification: process.env.GOOGLE_SITE_VERIFICATION
      ? { google: process.env.GOOGLE_SITE_VERIFICATION }
      : undefined,
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#00795d',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getServerAppSettings();
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="font-body antialiased">
        <NativeNavigation />
        <FirebaseClientProvider>
          <AppSettingsProvider initialSettings={settings}>{children}</AppSettingsProvider>
        </FirebaseClientProvider>
        <Toaster />
      </body>
    </html>
  );
}
