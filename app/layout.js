import "./globals.css";

export const metadata = {
  title: "PISANTE — Seu closet, sua história",
  description:
    "Catalogue os tênis que você tem, quer e já teve. Busca em lojas brasileiras, estatísticas da coleção e compartilhamento.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
