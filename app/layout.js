import "./globals.css";

export const metadata = {
  title: "Mi Despensa Inteligente",
  description: "Control de fechas de caducidad y congelador",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#0f172a",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className="antialiased selection:bg-slate-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
