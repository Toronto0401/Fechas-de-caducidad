import "./globals.css";

export const metadata = {
  title: "Mi Despensa Inteligente",
  description: "Control de fechas de caducidad y congelador",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#0f172a",
};

// Pone la clase 'dark' antes de pintar para no parpadear: respeta lo
// guardado en localStorage ('despensa-tema') y, si no hay nada, la
// preferencia del sistema. El botón de la app la mantiene sincronizada.
const temaScript = `(function(){try{var t=localStorage.getItem('despensa-tema');if(t==='oscuro'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaScript }} />
      </head>
      <body className="antialiased selection:bg-slate-900 selection:text-white dark:selection:bg-slate-600 dark:selection:text-slate-100">
        {children}
      </body>
    </html>
  );
}
