import { CategoryPage } from "@/modules/catalog";

export const instant = false;

export default async function Page({ params }: PageProps<"/categories/[id]">) {
  const { id } = await params;
  return <CategoryPage key={id} id={id} />;
}
