import "./globals.css";

export const metadata = {
  title: "Cousin Wrapped",
  description: "A custom year-in-review made just for you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
