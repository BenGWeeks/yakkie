import "./style.css";
export const metadata = {
  title: "Yakkie · Any language. Still you.",
  description:
    "Follow conversations, hear replies and learn words with your own private AI gateway. No Yakkie account required.",
  icons: { icon: "/icon.svg" },
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
