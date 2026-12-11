import { SiteChrome } from "@/components/blog/site-chrome";
import "../blog/blog.css";

/** mixstro.com/about, /contact and /download wear the same site chrome as the blog. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteChrome>{children}</SiteChrome>;
}
