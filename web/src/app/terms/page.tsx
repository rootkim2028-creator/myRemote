import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Dropin 이용약관' };

export default function TermsPage() {
  return <LegalPage type="terms" />;
}
