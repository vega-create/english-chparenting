import { RoleOverview, roleMetadata } from '@/components/downloads/pages';
export const metadata = roleMetadata('teacher');
export default function Page() { return <RoleOverview role="teacher" />; }
