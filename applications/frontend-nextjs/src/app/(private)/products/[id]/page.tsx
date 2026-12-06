import { ProductPage } from "@/modules/catalog";

export const instant = false;

export default async function Page({ params }: PageProps<"/products/[id]">) {
  const { id } = await params;
  return <ProductPage key={id} id={id} />;
}
