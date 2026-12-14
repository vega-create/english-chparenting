import { ItemPage, itemMetadata, itemParams } from '@/components/downloads/pages';
export const dynamicParams = false;
/** 只產已上新的素材頁；未到 publishAt 的不產、不進 sitemap */
export function generateStaticParams() { return itemParams('teacher'); }
export async function generateMetadata({ params }: { params: Promise<{ island: string; item: string }> }) {
  const { island, item } = await params; return itemMetadata('teacher', island, item);
}
export default async function Page({ params }: { params: Promise<{ island: string; item: string }> }) {
  const { island, item } = await params; return <ItemPage role="teacher" slug={island} itemSlug={item} />;
}
