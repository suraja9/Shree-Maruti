import './globals.css';

export const metadata = {
  title: 'Shree Maruti — Web Frontend',
  description: 'Next.js web frontend connected to the shared Shree Maruti Node.js backend',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-[#E8EEF6] text-slate-900" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
