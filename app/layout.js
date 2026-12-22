import "./globals.css";

export const metadata = {
  title: "PISANTE — Seu closet, sua história",
  description:
    "Catalogue os tênis que você tem, quer e já teve. Busca em lojas brasileiras, estatísticas da coleção e compartilhamento.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
