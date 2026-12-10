import mosirLogoUrl from '../assets/mosir-lublin.svg';

// Elementy marki wspólne z aplikacją mobilną (mobile/src/components/ui/BrandLogo.tsx, Header.tsx).
// Logo MOSiR Lublin pobrane z mosir.lublin.pl; wersja z szarym napisem na jasne tło
// (oryginał z białym napisem: assets/mosir-lublin-white.svg).

export function MosirLogo({ height = 32 }: { height?: number }) {
  return <img className="mosir-logo" src={mosirLogoUrl} height={height} width={Math.round((height * 274) / 77)} alt="MOSiR Lublin" />;
}

/** Zielony kafelek z dzwonkiem i czerwoną kropką — znak aplikacji „Sport po dzwonku”. */
export function BrandMark({ size = 72 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size, borderRadius: size * 0.28 }} aria-hidden="true">
      <svg width={size * 0.53} height={size * 0.53} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 17V11a6 6 0 0 1 12 0v6" />
        <path d="M4 17h16" />
        <path d="M10.5 20a1.5 1.5 0 0 0 3 0" />
        <path d="M12 3v2" />
      </svg>
      <i style={{ width: size * 0.25, height: size * 0.25, borderWidth: Math.max(2, size * 0.042) }} />
    </span>
  );
}

/** Kółko konta z inicjałami (jak w nagłówku aplikacji mobilnej). */
export function AccountBadge({ firstName, lastName }: { firstName: string; lastName: string }) {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  return (
    <span className="account-badge" aria-hidden="true">
      {initials}
    </span>
  );
}
