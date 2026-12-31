import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Phone, ArrowUpRight, Clock, MapPin } from 'lucide-react';
import { SEO } from '../components/SEO';
import { api, getAssetUrl } from '../services/api';
import { getWhatsAppUrl } from '../utils/whatsapp';
import type { Branch } from '../types';

export const BranchesPage: React.FC = () => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    api.getBranches()
      .then((res) => {
        if (res.success) setBranches(res.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!loading && location.hash) {
      const targetId = location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [loading, location.hash]);

  return (
    <>
      <SEO
        title="Şubelerimiz"
        description="FizyoBlu stüdyolarımız: İletişim, adres, çalışma saatleri ve harita konumları."
      />

      <section className="pt-36 pb-20 bg-[#FAF9F5] border-b border-[#E8E4DC]">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 text-center space-y-4">
          <span className="text-[11px] font-semibold tracking-[0.25em] uppercase text-[#6B7566] block">
            LOKASYONLARIMIZ
          </span>
          <h1 className="type-heading-main text-[#1B1E1C]">
            FizyoBlu Stüdyoları
          </h1>
          <p className="type-body text-[#5A564E] max-w-2xl mx-auto">
            Merkezi ve kolay ulaşılabilir lokasyonlarımızda, sakin ve hijyenik stüdyo atmosferinde seanslarımıza katılabilirsiniz.
          </p>
        </div>
      </section>

      <section className="py-24 bg-[#FAF9F5]">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          {loading ? (
            <div className="text-center py-12 text-sm text-[#7A756B]">Şubeler yükleniyor...</div>
          ) : (
            <div className="space-y-16">
              {branches.map((b) => (
                <div
                  key={b.id}
                  id={`sube-${b.id}`}
                  className="scroll-mt-28 bg-[#F6F3EB] border border-[#DDD6C8] grid grid-cols-1 lg:grid-cols-12 overflow-hidden"
                >
                  {/* Left / Info */}
                  <div className="p-8 sm:p-12 lg:col-span-7 flex flex-col justify-between space-y-8">
                    <div className="space-y-6">
                      <div>
                        <span className="text-[10px] tracking-[0.2em] uppercase text-[#6A7065] font-semibold block mb-1">
                          {b.district} • {b.city}
                        </span>
                        <h2 className="type-heading-section text-[#1B1E1C]">{b.name}</h2>
                      </div>

                      <div className="space-y-4 font-sans text-[15px] text-[#555148]">
                        <div className="flex items-start space-x-3">
                          <MapPin className="w-4 h-4 text-[#4A5D4E] shrink-0 mt-0.5" />
                          <span>{b.address}</span>
                        </div>

                        <div className="flex items-center space-x-3">
                          <Phone className="w-4 h-4 text-[#4A5D4E] shrink-0" />
                          <a href={`tel:${b.phone.replace(/[^0-9+]/g, '')}`} className="hover:underline">
                            {b.phone}
                          </a>
                        </div>

                        <div className="flex items-center space-x-3">
                          <Clock className="w-4 h-4 text-[#4A5D4E] shrink-0" />
                          <span>{b.workingHours}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-[#E4DECFA0] flex flex-wrap items-center gap-4 text-xs font-medium tracking-wider uppercase">
                      <a
                        href={getWhatsAppUrl(b.whatsApp)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-5 py-2.5 bg-[#2B382D] text-[#FAF9F5] hover:bg-[#1E261F] transition-colors"
                      >
                        <span>WhatsApp İletişim</span>
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                      </a>

                      <a
                        href={b.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-5 py-2.5 border border-[#4A5D4E] text-[#2B382D] hover:bg-[#FAF9F5] transition-colors"
                      >
                        <span>Google Haritalarda Aç</span>
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                      </a>
                    </div>
                  </div>

                  {/* Right / Map or Image */}
                  <div className="lg:col-span-5 bg-[#EAE5DA] min-h-[300px]">
                    {b.imageUrl ? (
                      <img
                        src={getAssetUrl(b.imageUrl)}
                        alt={b.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover min-h-[320px]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#7A756B]">
                        Stüdyo Görseli
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
};
