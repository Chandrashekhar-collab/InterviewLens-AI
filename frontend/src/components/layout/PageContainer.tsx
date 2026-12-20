import React from 'react';
import { Container } from '../common/Container';

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function PageContainer({ children, className = '' }: PageContainerProps) {
  return (
    <main id="main-content" className={`relative z-10 flex-1 py-6 sm:py-10 bg-canvas ${className}`}>
      <Container>{children}</Container>
    </main>
  );
}
