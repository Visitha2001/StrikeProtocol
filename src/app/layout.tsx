import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'STRIKE PROTOCOL — CS2-Inspired Web Tactical Shooter',
  description:
    '3D multiplayer browser tactical shooter built with Next.js, Three.js, PeerJS WebRTC, Tailwind CSS, and Zustand. Ready for Vercel.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0f18] text-slate-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
