import React from 'react';
import { Container } from '../common/Container';

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function PageContainer({ children, className = '' }: PageContainerProps) {
  return (
    <main id="main-content" className={`flex-1 py-8 ${className}`}>
      <Container>{children}</Container>
    </main>
  );
}
