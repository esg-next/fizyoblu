import React from 'react';
import { SEO } from '../components/SEO';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { getAssetUrl } from '../services/api';
import type { SiteSettings } from '../types';

interface AboutPageProps {
  settings?: SiteSettings;
  settingsReady?: boolean;
}

export const AboutPage: React.FC<AboutPageProps> = ({ settings, settingsReady = true }) => {
  const whatsapp = settings?.contact_whatsapp || '+90 (532) 123 45 67';
  const cleanWhatsapp = whatsapp.replace(/[^0-9]/g, '');

  const title = settings?.about_title || '“Dün Olduğundan Daha İyi Ol”';
  const subtitle =
    settings?.about_subtitle ||
    'FizyoBlu Sağlıklı Yaşam Merkezi, 2018 yılında Çukurambar, Ankara’da Fizyoterapist Selçuk Atakan Şener tarafından kurulmuştur.';
  const storyTitle =
    settings?.about_story_title || 'Bedeninize Değer Veren Uzman Fizyoterapi Yaklaşımı';
  const storyP1 =
    settings?.about_story_p1 ||
    'FizyoBlu Sağlıklı Yaşam Merkezi, Fizyoterapist Selçuk Atakan Şener tarafından “Dün olduğundan daha iyi ol” sloganıyla 2018 yılında Çukurambar, Ankara’da kurulmuştur.';
  const storyP2 =
    settings?.about_story_p2 ||
    'Merkezimizde; klinik pilates, reformer pilates, hamile pilatesi, manuel terapi, postür analizi, kinezyolojik bantlama, sporcu sağlığı ile MS, Parkinson ve diğer nörolojik hastalıkların rehabilitasyonu hizmetleri sunulmaktadır.';
  const aboutImage =
    settings?.about_image ||
    'https://images.unsplash.com/photo-1717500252297-b09508db7ceb?auto=format&fit=crop&w=1200&q=80';
  const approachTitle = settings?.about_approach_title || 'Önce Bireysel Postür Analizi';
  const approachDesc =
    settings?.about_approach_desc ||
    'FizyoBlu Sağlıklı Yaşam Merkezinde deneyimli ve konusunda uzman fizyoterapistlerimiz; öncelikle kişisel postür analizi ile danışanlarımızın yaşam koşullarını ve rahatsızlıklarını göz önüne alarak vücut yapılarına en uygun programı belirlemektedirler.';
  const quoteText =
    settings?.about_quote ||
    '“10 derste farkı hissedecek,\n20 derste farkı görecek ve\n30 derste farklı bir bedene sahip olacaksınız.”';
  const quoteAuthor = settings?.about_quote_author || 'Joseph Pilates';

  return (
    <>
      <SEO
        title="Hakkımızda | FizyoBlu Sağlıklı Yaşam Merkezi"
        description="FizyoBlu Sağlıklı Yaşam Merkezi, Fzt. Selçuk Atakan Şener tarafından 2018 yılında Ankara Çukurambar'da kurulmuştur. Kişiye özel klinik pilates ve postür analizi felsefemiz."
      />

      {/* Page Header */}
      <section className="pt-36 pb-20 bg-[#FAF9F5] border-b border-[#E8E4DC]">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 text-center space-y-4">
          <span className="text-[11px] font-medium tracking-[0.25em] uppercase text-[#6B7566] block font-sans">
            KURULUŞ HİKÂYEMİZ & YAKLAŞIMIMIZ
          </span>
          {!settingsReady ? (
            <div className="space-y-4 py-2 animate-pulse">
              <div className="h-11 w-3/4 max-w-lg mx-auto bg-[#EAE5DA] rounded-xs" />
              <div className="h-4 w-2/3 max-w-xl mx-auto bg-[#EFECE5] rounded-xs" />
            </div>
          ) : (
            <>
              <h1 className="type-heading-main text-[#1B1E1C]">
                {title}
              </h1>
              <p className="type-body text-[#5A564E] max-w-2xl mx-auto">
                {subtitle}
              </p>
            </>
          )}
        </div>
      </section>

      {/* Narrative Section */}
      <section className="py-24 bg-[#FAF9F5]">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 space-y-20">
          {/* Story & Image */}
          {!settingsReady ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center animate-pulse">
              <div className="aspect-[4/5] bg-[#EAE5DA] border border-[#E0DCD3]" />
              <div className="space-y-4">
                <div className="h-3 w-48 bg-[#EAE5DA] rounded-xs" />
                <div className="h-9 w-full bg-[#EAE5DA] rounded-xs" />
                <div className="h-4 w-full bg-[#EFECE5] rounded-xs" />
                <div className="h-4 w-5/6 bg-[#EFECE5] rounded-xs" />
                <div className="h-4 w-4/5 bg-[#EFECE5] rounded-xs" />
              </div>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="aspect-[4/5] bg-[#ECE8E0] overflow-hidden border border-[#E0DCD3]">
              <img
                src={getAssetUrl(aboutImage)}
                alt="FizyoBlu Reformer & Klinik Pilates Stüdyosu"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
            <div className="space-y-5">
              <span className="text-[11px] tracking-[0.2em] uppercase font-medium text-[#6B7566] font-sans">
                2018’DEN BUGÜNE ANKARA ÇUKURAMBAR
              </span>
              <h2 className="type-heading-section text-[#1B1E1C]">
                {storyTitle}
              </h2>
              <p className="type-body text-[#5C574E]">
                {storyP1}
              </p>
              <p className="type-body text-[#5C574E]">
                {storyP2}
              </p>
            </div>
          </div>
          )}

          {/* Working Approach */}
          <div className="space-y-6 bg-[#F5F2EB] p-8 md:p-12 border border-[#E3DDD1]">
            <span className="text-[11px] font-medium tracking-[0.25em] uppercase text-[#6B7566] block font-sans">
              ÇALIŞMA YAKLAŞIMIMIZ
            </span>
            <h2 className="type-heading-section text-[#1B1E1C]">
              {approachTitle}
            </h2>
            <p className="type-body text-[#555147]">
              {approachDesc}
            </p>
            <p className="type-body text-[#555147]">
              Belirlenen bu kişiye özel program ile kişiler, hedeflerine daha kısa sürede ve bilinçli bir şekilde ulaşarak dün olduklarından her anlamda daha iyi bir beden sağlığına kavuşurlar.
            </p>

            <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-[#3B4C3E] shrink-0 mt-0.5" />
                <span className="font-sans text-[15px] text-[#4E4A42]">
                  Kişisel omurga ve postüral dizilim değerlendirmesi
                </span>
              </div>
              <div className="flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-[#3B4C3E] shrink-0 mt-0.5" />
                <span className="font-sans text-[15px] text-[#4E4A42]">
                  Günlük yaşam koşulları ve kas dengesizliklerinin analizi
                </span>
              </div>
              <div className="flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-[#3B4C3E] shrink-0 mt-0.5" />
                <span className="font-sans text-[15px] text-[#4E4A42]">
                  Fizyoterapist gözetiminde 1:1 medikal pilates ve reformer
                </span>
              </div>
              <div className="flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-[#3B4C3E] shrink-0 mt-0.5" />
                <span className="font-sans text-[15px] text-[#4E4A42]">
                  Bilinçli, güvenli ve sürdürülebilir gelişim takibi
                </span>
              </div>
            </div>
          </div>

          {/* Joseph Pilates Quote Box */}
          <div className="border-l-2 border-[#2B382D] pl-8 sm:pl-10 py-4 space-y-4 bg-[#FAF9F5]">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#6B7566] font-medium block font-sans">
              JOSEPH PILATES FELSEFESİ
            </span>
            <p className="type-quote text-[#1B1E1C] whitespace-pre-line">
              {quoteText}
            </p>
            <p className="font-sans text-xs tracking-wider text-[#7A756C] uppercase font-medium">
              — {quoteAuthor}
            </p>
          </div>

          {/* Founder Snippet */}
          <div className="pt-12 border-t border-[#E8E4DC] grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <span className="font-serif text-2xl text-[#3B4C3E] block">2018</span>
              <h3 className="font-serif text-xl text-[#1B1E1C]">Kuruluş Yılı</h3>
              <p className="font-sans text-[15px] text-[#6A655C] leading-relaxed">
                Çukurambar, Ankara’da kaliteli ve bilimsel fizyoterapi hizmeti sunma vizyonuyla kapılarını açtı.
              </p>
            </div>

            <div className="space-y-2">
              <span className="font-serif text-2xl text-[#3B4C3E] block">Fzt. Selçuk Atakan Şener</span>
              <h3 className="font-serif text-xl text-[#1B1E1C]">Kurucu & Fizyoterapist</h3>
              <p className="font-sans text-[15px] text-[#6A655C] leading-relaxed">
                Kişiye özel postür analizi, klinik reformer pilates ve nörolojik rehabilitasyonda uzman rehberlik.
              </p>
            </div>

            <div className="space-y-2">
              <span className="font-serif text-2xl text-[#3B4C3E] block">Bütüncül Yaklaşım</span>
              <h3 className="font-serif text-xl text-[#1B1E1C]">Fizyoterapi Güvencesi</h3>
              <p className="font-sans text-[15px] text-[#6A655C] leading-relaxed">
                Klasik egzersiz kalıplarının ötesinde, her bireyin anatomik yapısına saygılı klinik programlama.
              </p>
            </div>
          </div>

          {/* Contact Banner */}
          <div className="bg-[#FAF9F5] p-8 md:p-12 border border-[#DFD9CE] space-y-4">
            <h2 className="type-heading-section text-[#1B1E1C]">
              Fizyoterapistlerimizle Görüşün
            </h2>
            <p className="type-body text-[#5C574E] max-w-2xl">
              Mevcut bel, boyun ve eklem şikayetleriniz veya postür analizi randevunuz için Ankara Çukurambar merkezimizle iletişime geçebilirsiniz.
            </p>
            <div className="pt-2">
              <a
                href={`https://wa.me/${cleanWhatsapp}?text=Merhaba,%20FizyoBlu%20Çukurambar%20merkezinizde%20postür%20analizi%20ve%20klinik%20pilates%20hakkında%20bilgi%20almak%20istiyorum.`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-6 py-3 bg-[#2B382D] text-[#FAF9F5] text-xs font-medium tracking-wider uppercase hover:bg-[#1E261F] transition-all"
              >
                <span>WhatsApp İle İletişime Geçin</span>
                <ArrowUpRight className="w-4 h-4 ml-1.5" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
