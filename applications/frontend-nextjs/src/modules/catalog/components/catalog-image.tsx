import Image from "next/image";
import { useState } from "react";

import { useCatalogText } from "../hooks/use-catalog";

export function CatalogImage({ src, alt, compact = false }: { src: string; alt: string; compact?: boolean }) {
  const { t } = useCatalogText();
  const [failed, setFailed] = useState(false);

  const frame = compact ? "catalog-image-frame catalog-image-frame--compact" : "catalog-image-frame";
  if (failed) return <div className={frame} role="img" aria-label={alt}>{t.imageUnavailable}</div>;
  return (
    <div className={frame}>
      <Image src={src} alt={alt} width={320} height={220} unoptimized onError={() => setFailed(true)} />
    </div>
  );
}
