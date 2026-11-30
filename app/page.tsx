import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LooduGameApp } from '@/components/LooduGameApp';

export default function HomePage() {
  return (
    <ErrorBoundary>
      <LooduGameApp />
    </ErrorBoundary>
  );
}
