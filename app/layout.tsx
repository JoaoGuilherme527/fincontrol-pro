import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/contexts/ToastContext";
import { ToastContainer } from "@/components/ToastContainer";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FinControl Pro - Controle Financeiro Pessoal",
  description: "Gerencie suas finanças, despesas e investimentos em um só lugar. Acesse de qualquer dispositivo com sua conta Google.",
  applicationName: "FinControl Pro",
  appleWebApp: {
    capable: true,
    title: "FinControl",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  // Declaring `icons` replaces the automatic app/icon.svg link, so the favicon is listed here too.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: { "mobile-web-app-capable": "yes" },
};

// theme-color is set by THEME_SCRIPT (and hooks/useTheme.ts) so the browser/status bar follows the chosen theme.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Keep the storage key, theme colors and the lite-glass class (app/globals.css) (--canvas in app/globals.css) in sync with hooks/useTheme.ts.
const THEME_SCRIPT = `(() => {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    let pref = null;
    try { pref = localStorage.getItem('fincontrol-theme'); } catch {}
    const dark = pref === 'dark' || (pref !== 'light' && media.matches);
    document.documentElement.classList.toggle('dark', dark);
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = dark ? '#0b0d11' : '#f6f6f3';
  };
  apply();
  media.addEventListener('change', apply);
  // Android Chrome re-blurs backdrop-filter on every scrolled frame; there (and on low-memory
  // devices) the glass becomes a near-opaque surface. iPhone and desktop keep the real blur.
  const memory = navigator.deviceMemory;
  if (/Android/i.test(navigator.userAgent) || (memory && memory <= 4)) document.documentElement.classList.add('lite-glass');
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Applies the system theme before first paint so dark-mode users never see a light flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ToastProvider>
          {children}
          <ToastContainer />
        </ToastProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
