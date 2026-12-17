import { notFound } from 'next/navigation';
import LoginForm from '../../../components/login-form';
import { isRoleSlug } from '../../../lib/roles';
export default async function RoleLogin({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!isRoleSlug(role)) notFound();
  return <LoginForm roleSlug={role}/>;
}
