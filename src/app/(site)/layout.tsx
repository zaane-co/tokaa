import { SiteFooter, SiteHeader } from "../_landing/site";
import "../_landing/landing.css";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lp min-h-screen">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
