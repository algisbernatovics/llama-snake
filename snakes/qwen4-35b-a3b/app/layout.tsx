import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Snake',
  description:
    'A modern snake game built with Next.js — arrow keys, WASD, touch controls, rising speed and a hand-rolled game loop.',
};

export const viewport: Viewport = {
  themeColor: '#0a0f0b',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}