import { BookOpenText, ChevronDown, Menu, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { primaryNavLinks } from "../config/site";
import { useAuth } from "../features/auth/auth-context";
import { preloadRoute } from "../route-preload";
import "./site-layout.css";

function accountInitials(email: string | null | undefined, metadata: Record<string, unknown> | undefined) {
  const name = [metadata?.full_name, metadata?.name].find((value): value is string => typeof value === "string" && value.trim().length > 0);
  if (name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? parts.at(-1)?.[0] ?? "" : parts[0]?.[1] ?? ""}`.toUpperCase();
  }
  const local = (email ?? "A").split("@")[0];
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length > 1) return `${parts[0][0] ?? ""}${parts.at(-1)?.[0] ?? ""}`.toUpperCase();
  return local.slice(0, 2).toUpperCase() || "A";
}

function preloadProps(href: string) {
  return {
    onPointerEnter: () => preloadRoute(href),
    onFocus: () => preloadRoute(href),
  };
}

export function SiteLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const profileMenu = useRef<HTMLDetailsElement>(null);
  const closeProfile = () => { if (profileMenu.current) profileMenu.current.open = false; };
  const initials = user ? accountInitials(user.email, user.user_metadata) : null;

  return <>
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="wordmark" to="/" {...preloadProps("/")} onClick={() => setOpen(false)}><span>Α · A</span><strong>Greek &amp; Latin Study</strong></Link>
        <button type="button" className="mobile-menu-button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => { closeProfile(); setOpen((value) => !value); }}>{open ? <X /> : <Menu />}</button>
        <nav className={`main-nav ${open ? "is-open" : ""}`}>
          {primaryNavLinks.map(({ label, href }) => <NavLink key={href} to={href} end={href === "/"} {...preloadProps(href)} onClick={() => setOpen(false)}>{label}</NavLink>)}
        </nav>
        <details className="profile-menu" ref={profileMenu}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) closeProfile(); }}
          onKeyDown={(event) => { if (event.key === "Escape") { closeProfile(); profileMenu.current?.querySelector("summary")?.focus(); } }}>
          <summary className="profile-trigger" onClick={() => setOpen(false)} aria-label="Profile">
            {user && <span className="identity-avatar" aria-hidden="true">{initials}</span>}
            <span>Profile</span><ChevronDown aria-hidden="true" size={14} />
          </summary>
          <nav className="profile-links" aria-label="Profile navigation">
            <NavLink to="/account" {...preloadProps("/account")} onClick={closeProfile}>{user ? "Account" : "Sign in"}</NavLink>
            <NavLink to="/stats" {...preloadProps("/stats")} onClick={closeProfile}>Stats</NavLink>
          </nav>
        </details>
      </div>
    </header>
    <Outlet />
    <footer className="site-footer">
      <Link className="footer-mark" to="/" {...preloadProps("/")}><BookOpenText /> Greek &amp; Latin Study</Link>
      <div className="site-footer-copy">
        <nav className="footer-links" aria-label="Legal"><a href={`${import.meta.env.BASE_URL}privacy/`}>Privacy</a><a href={`${import.meta.env.BASE_URL}terms/`}>Terms</a></nav>
      </div>
    </footer>
  </>;
}
