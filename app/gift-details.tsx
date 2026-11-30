import type { ReactNode } from "react";
import { GiftImage, GiftLink, GiftPrice, type GiftData } from "./gift-form";

export function GiftDetails({
  gift,
  children,
}: {
  gift: GiftData;
  children?: ReactNode;
}) {
  return (
    <div className="gift-details-row">
      <GiftImage url={gift.image_url} />
      <div className="gift-details-info">
        <strong>{gift.description}</strong>
        <GiftPrice gift={gift} />
        <GiftLink url={gift.url} />
        {children}
      </div>
    </div>
  );
}
