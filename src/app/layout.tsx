import "./globals.css";

export const metadata = {
  title: "For My Cousin",
  description: "A special gift made just for you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
