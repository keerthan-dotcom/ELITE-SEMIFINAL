import { ReactNode } from 'react';
import { Header } from './Header';
import { SlidingCart } from '@/components/cart/SlidingCart';

interface LayoutProps {
  children: ReactNode;
  showCart?: boolean;
}

export function Layout({ children, showCart = true }: LayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>{children}</main>
      {showCart && <SlidingCart />}
    </div>
  );
}
