import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Dropin 개인정보처리방침' };

export default function PrivacyPage() {
  return <LegalPage type="privacy" />;
}
