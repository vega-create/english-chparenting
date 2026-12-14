import { HolidayPage, holidayMetadata, holidayParams } from '@/components/downloads/topicPages';
export const dynamicParams = false;
export function generateStaticParams() { return holidayParams(); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; return holidayMetadata(slug);
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; return <HolidayPage slug={slug} />;
}
