import { IslandPage, islandMetadata, islandParams } from '@/components/downloads/pages';
export const dynamicParams = false;
export function generateStaticParams() { return islandParams(); }
export async function generateMetadata({ params }: { params: Promise<{ island: string }> }) {
  const { island } = await params; return islandMetadata('teacher', island);
}
export default async function Page({ params }: { params: Promise<{ island: string }> }) {
  const { island } = await params; return <IslandPage role="teacher" slug={island} />;
}
