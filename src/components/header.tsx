"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { InstagramLogo, PawPrint, ShoppingBag } from "@phosphor-icons/react";
import { useCart } from "./cart-provider";
import type { StoreSettings } from "@/lib/store-settings";

export function Header({ settings, christmas = false }: { settings: StoreSettings; christmas?: boolean }) {
  const { count, setIsOpen } = useCart();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <>
    <div className="announcement">{christmas ? "🎄 ¡Felices fiestas! Encuentra el regalo perfecto para tu regalón · " : null}{settings.shipping_notice} · Paga seguro con Mercado Pago</div>
    <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <Link href="/" className="brand" aria-label="MascotasShop, inicio">
        <span className="brand-mark"><PawPrint weight="fill" /></span>
        <span>Mascotas<span>Shop</span></span>
      </Link>
      <nav aria-label="Navegación principal">
        <Link href="/#catalogo">Productos</Link>
        <Link href="/#nosotros">Nosotros</Link>
        <a href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram"><InstagramLogo /></a>
        <button className="cart-trigger" onClick={() => setIsOpen(true)} aria-label={`Abrir carrito con ${count} productos`}>
          <ShoppingBag />
          {count > 0 ? <span key={count} className="cart-count">{count}</span> : null}
        </button>
      </nav>
    </header>
  </>;
}
