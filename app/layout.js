import "./globals.css";

export const metadata = {
  title: "ระบบติดตามงานถนนรายวัน",
  description: "Road construction daily tracking web app"
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
