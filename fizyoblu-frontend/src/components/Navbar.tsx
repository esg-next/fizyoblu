import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Phone, ChevronDown, MapPin } from 'lucide-react';
import { getAssetUrl } from '../services/api';
import type { SiteSettings, Branch } from '../types';

interface NavbarProps {
  settings?: SiteSettings;
  branches?: Branch[];
}

export const Navbar: React.FC<NavbarProps> = ({ settings, branches }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [branchesHovered, setBranchesHovered] = useState(false);
  const [mobileBranchesOpen, setMobileBranchesOpen] = useState(false);
  const location = useLocation();
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setBranchesHovered(false);
    setMobileBranchesOpen(false);
  }, [location.pathname, location.hash]);

  const displayBranches = branches ?? [];

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setBranchesHovered(true);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setBranchesHovered(false);
    }, 180);
  };

  const navLinks = [
    { name: 'Ana Sayfa', href: '/' },
    { name: 'Hakkımızda', href: '/hakkimizda' },
    { name: 'Hizmetler', href: '/hizmetler' },
    { name: 'Şubeler', href: '/subeler', isDropdown: true },
    { name: 'Ekibimiz', href: '/ekibimiz' },
    { name: 'Blog', href: '/blog' },
    { name: 'Galeri', href: '/galeri' },
    { name: 'İletişim', href: '/iletisim' },
  ];

  const phone = settings?.contact_phone || '+90 (312) 284 89 20';
  const whatsapp = settings?.contact_whatsapp || '+90 (532) 123 45 67';
  const cleanWhatsapp = whatsapp.replace(/[^0-9]/g, '');
  const logoSrc =
    settings?.site_logo && settings.site_logo !== '/logo/fizyoblu-logo-complete.svg'
      ? getAssetUrl(settings.site_logo)
      : '/logo/fizyoblu-logo-horizontal.svg';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E8E4DC] py-3.5 shadow-xs'
          : 'bg-[#FAF9F5] border-b border-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 flex items-center justify-between">
        {/* Brand / Logo */}
        <Link to="/" className="group flex items-center py-1">
          <img
            src={logoSrc}
            alt="FizyoBlu - By Fizyoterapist Sağlıklı Yaşam Merkezi"
            decoding="async"
            className="h-12 sm:h-14 w-auto object-contain transition-transform group-hover:scale-[1.02]"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center space-x-7">
          {navLinks.map((link) => {
            const isActive = location.pathname === link.href;

            if (link.isDropdown) {
              return (
                <div
                  key={link.name}
                  className="relative group py-2"
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onFocus={handleMouseEnter}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setBranchesHovered(false);
                    }
                  }}
                >
                  <Link
                    to={link.href}
                    className={`type-menu transition-colors inline-flex items-center space-x-1 py-1 ${
                      isActive || branchesHovered
                        ? 'text-[#1C2024]'
                        : 'text-[#5C574E] hover:text-[#1C2024]'
                    }`}
                  >
                    <span>{link.name}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        branchesHovered ? 'rotate-180 text-[#3B4C3E]' : 'opacity-70'
                      }`}
                    />
                  </Link>
                  {isActive && (
                    <span className="absolute bottom-1 left-0 right-0 h-[1.5px] bg-[#3B4C3E]" />
                  )}

                  {/* Dropdown Menu with Hover Safety Cushion */}
                  {branchesHovered && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 w-[600px] z-50 animate-in fade-in slide-in-from-top-1 duration-200">
                      <div className="bg-[#FAF9F5] border border-[#DDD6C8] shadow-xl p-6 relative">
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#FAF9F5] border-t border-l border-[#DDD6C8] rotate-45" />

                        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#ECE7DE]">
                          <div>
                            <span className="text-[10px] tracking-[0.2em] uppercase font-semibold text-[#6B7566] block">
                              {displayBranches.length > 0
                                ? `${displayBranches.length} STÜDYO LOKASYONU`
                                : 'STÜDYOLARIMIZ'}
                            </span>
                            <span className="font-serif text-lg text-[#1B1E1C]">
                              FizyoBlu Stüdyoları
                            </span>
                          </div>
                          <Link
                            to="/subeler"
                            onClick={() => setBranchesHovered(false)}
                            className="text-xs font-medium text-[#3B4C3E] hover:underline inline-flex items-center"
                          >
                            Tümünü Gör
                            <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
                          </Link>
                        </div>

                        {/* Dynamic Branches Grid */}
                        {displayBranches.length > 0 ? (
                          <div className="grid grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
                            {displayBranches.map((b, index) => (
                              <Link
                                key={b.id}
                                to={`/subeler#sube-${b.id}`}
                                onClick={() => setBranchesHovered(false)}
                                className="group/item p-3 border border-transparent hover:border-[#DDD6C8] hover:bg-[#F3EFE6] transition-all flex items-start space-x-3"
                              >
                                <div className="w-7 h-7 rounded-full bg-[#EAE5DA] group-hover/item:bg-[#3B4C3E] group-hover/item:text-[#FAF9F5] flex items-center justify-center shrink-0 transition-colors text-[#5C574E] mt-0.5">
                                  <MapPin className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="font-serif text-[16px] font-medium text-[#1B1E1C] group-hover/item:text-[#2B382D] truncate">
                                    {index + 1} - {b.name}
                                  </h4>
                                  <p className="text-[12px] text-[#7A756B] truncate">
                                    {[b.district, b.city].filter(Boolean).join(' • ')}
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#7A756B] py-4 text-center">
                            Şubelerimiz yükleniyor...
                          </p>
                        )}

                        {/* Bottom Action Footer */}
                        <div className="mt-4 pt-3 border-t border-[#ECE7DE] flex items-center justify-between text-xs text-[#6A655C]">
                          <span className="italic font-serif text-[14px]">
                            Uzman fizyoterapist eşliğinde kişiye özel reformer pilates
                          </span>
                          <Link
                            to="/iletisim"
                            onClick={() => setBranchesHovered(false)}
                            className="font-medium text-[#2B382D] hover:underline"
                          >
                            Randevu Oluştur →
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={link.name}
                to={link.href}
                className={`type-menu transition-colors relative py-1 ${
                  isActive ? 'text-[#1C2024]' : 'text-[#5C574E] hover:text-[#1C2024]'
                }`}
              >
                {link.name}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#3B4C3E]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Direct Action Contacts */}
        <div className="hidden lg:flex items-center space-x-5">
          <a
            href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
            className="flex items-center font-sans font-medium text-[13px] tracking-wider text-[#5C574E] hover:text-[#1C2024] transition-colors"
          >
            <Phone className="w-3.5 h-3.5 mr-1.5 opacity-70" />
            <span>{phone}</span>
          </a>

          <a
            href={`https://wa.me/${cleanWhatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center px-4 py-2 border border-[#3B4C3E] text-xs font-medium tracking-wider text-[#3B4C3E] hover:bg-[#3B4C3E] hover:text-[#FAF9F5] transition-all"
          >
            <span>WHATSAPP</span>
            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
          </a>
        </div>

        {/* Mobile Toggle Button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="lg:hidden p-2 text-[#22252A] hover:text-black focus:outline-none"
          aria-label="Menüyü Aç"
        >
          {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {isOpen && (
        <div className="lg:hidden bg-[#FAF9F5] border-b border-[#E8E4DC] px-6 py-6 max-h-[85vh] overflow-y-auto">
          <nav className="flex flex-col space-y-3">
            {navLinks.map((link) => {
              if (link.isDropdown) {
                return (
                  <div key={link.name} className="border-b border-[#ECE7DE]/60 pb-2">
                    <button
                      type="button"
                      onClick={() => setMobileBranchesOpen(!mobileBranchesOpen)}
                      className="w-full flex items-center justify-between type-menu text-[#22252A] hover:text-[#3B4C3E] py-2"
                    >
                      <span>
                        {link.name}
                        {displayBranches.length > 0 && (
                          <span className="text-xs text-[#6B7566] ml-1.5">
                            ({displayBranches.length})
                          </span>
                        )}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          mobileBranchesOpen ? 'rotate-180 text-[#3B4C3E]' : ''
                        }`}
                      />
                    </button>

                    {mobileBranchesOpen && (
                      <div className="pl-3 pr-1 py-2 space-y-2 bg-[#F3EFE6]/60 rounded-xs mt-1">
                        {displayBranches.length > 0 ? (
                          displayBranches.map((b, index) => (
                            <Link
                              key={b.id}
                              to={`/subeler#sube-${b.id}`}
                              onClick={() => setIsOpen(false)}
                              className="block py-1.5 text-xs text-[#444] hover:text-[#3B4C3E]"
                            >
                              <span className="font-medium text-[#1B1E1C] block">
                                {index + 1} - {b.name}
                              </span>
                              <span className="text-[11px] text-[#777]">
                                {[b.district, b.city].filter(Boolean).join(' • ')}
                              </span>
                            </Link>
                          ))
                        ) : (
                          <p className="text-xs text-[#777] py-1">Şubelerimiz yükleniyor...</p>
                        )}
                        <div className="pt-1">
                          <Link
                            to="/subeler"
                            onClick={() => setIsOpen(false)}
                            className="text-xs font-semibold text-[#3B4C3E] inline-flex items-center"
                          >
                            Tüm Şubeleri Haritada Gör →
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={link.name}
                  to={link.href}
                  className="type-menu text-[#22252A] hover:text-[#3B4C3E] py-2 border-b border-[#ECE7DE]/60"
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 pt-4 border-t border-[#E8E4DC] flex flex-col space-y-3">
            <a
              href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
              className="text-sm text-[#5C574E] flex items-center font-medium"
            >
              <Phone className="w-4 h-4 mr-2" />
              {phone}
            </a>
            <a
              href={`https://wa.me/${cleanWhatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center py-2.5 px-4 bg-[#3B4C3E] text-[#FAF9F5] text-xs tracking-wider uppercase font-medium"
            >
              <span>WhatsApp İle İletişim</span>
              <ArrowUpRight className="w-4 h-4 ml-1.5" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
