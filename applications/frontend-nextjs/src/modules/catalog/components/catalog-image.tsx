import Image from "next/image";
import { useState } from "react";

import { useCatalogText } from "../hooks/use-catalog";

export function CatalogImage({ src, alt }: { src: string; alt: string }) {
  const { t } = useCatalogText();
  const [failed, setFailed] = useState(false);

  if (failed) return <div className="catalog-image-frame" role="img" aria-label={alt}>{t.imageUnavailable}</div>;
  return (
    <div className="catalog-image-frame">
      <Image src={src} alt={alt} width={320} height={220} unoptimized onError={() => setFailed(true)} />
    </div>
  );
}
