import { PricingSection } from '../components/PricingSection';

interface PricingPageProps {
  onAdd: (initialName?: string) => void;
}

export function PricingPage({ onAdd }: PricingPageProps) {
  return <PricingSection onStart={() => onAdd('')} />;
}
