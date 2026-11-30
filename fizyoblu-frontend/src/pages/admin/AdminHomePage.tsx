import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { ImageUploader } from '../../components/ImageUploader';
import { api } from '../../services/api';
import { Save, CheckCircle, Home } from 'lucide-react';
import type { SiteSettings } from '../../types';

export const AdminHomePage: React.FC = () => {
  const [settings, setSettings] = useState<SiteSettings>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    api.getSettings()
      .then((res) => {
        if (res.success) {
          setSettings(res.data);
        }
      })
      .catch((err) => setMessage({ text: err.message, error: true }))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await api.updateSettings(settings);
      if (res.success) {
        setMessage({ text: 'Ana sayfa içerikleri başarıyla kaydedildi ve yayına yansıtıldı.' });
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Kayıt sırasında bir hata oluştu.', error: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Ana Sayfa Yönetimi"
      subtitle="Hero alanı, istatistikler, kurumsal felsefe, bölüm başlıkları ve iletişim banner’ını düzenleyin"
    >
      {message && (
        <div
          className={`p-3 text-xs mb-6 flex items-center space-x-2 ${
            message.error
              ? 'bg-[#FBE9E7] text-[#C62828] border border-[#FFCCBC]'
              : 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]'
          }`}
        >
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#736E65]">Ana sayfa içerikleri yükleniyor...</p>
      ) : (
        <form onSubmit={handleSave} className="space-y-8 text-xs max-w-4xl">
          {/* 1. Hero Alanı & Güven Göstergeleri */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2 flex items-center space-x-2">
              <Home className="w-4 h-4 text-[#3B4C3E]" />
              <span>Hero Alanı & İstatistikler</span>
            </h3>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Hero Üst Başlık (Eyebrow)
              </label>
              <input
                type="text"
                value={settings.hero_eyebrow ?? 'BİLİMSEL YAKLAŞIM & KLİNİK DENEYİM'}
                onChange={(e) => handleChange('hero_eyebrow', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Hero Ana Başlık *
              </label>
              <input
                type="text"
                required
                value={settings.hero_title ?? 'Hareketin İyileştirici Gücüyle Bedeninizi Keşfedin'}
                onChange={(e) => handleChange('hero_title', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Hero Alt Açıklama
              </label>
              <textarea
                rows={3}
                value={
                  settings.hero_subtitle ??
                  'Uzman fizyoterapistler rehberliğinde kişiselleştirilmiş klinik pilates, manuel terapi ve postür rehabilitasyonu.'
                }
                onChange={(e) => handleChange('hero_subtitle', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <ImageUploader
              label="Hero Görseli (Ana Sayfa)"
              value={
                settings.hero_image ??
                'https://images.unsplash.com/photo-1783841193384-4269c68aa050?auto=format&fit=crop&w=1800&q=80'
              }
              onChange={(url) => handleChange('hero_image', url)}
              category="Hero"
            />

            <div className="pt-2 border-t border-[#EFECE5]">
              <p className="uppercase tracking-wider text-[#6A655C] mb-3 font-medium">
                Hero Altı 3 Güven Göstergesi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2 bg-[#FAF9F5] p-3 border border-[#E5E0D5]">
                  <input
                    type="text"
                    placeholder="Değer (Örn: 2018)"
                    value={settings.home_stat1_value ?? '2018'}
                    onChange={(e) => handleChange('home_stat1_value', e.target.value)}
                    className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                  <input
                    type="text"
                    placeholder="Etiket"
                    value={settings.home_stat1_label ?? 'Kuruluş Yılı (Ankara)'}
                    onChange={(e) => handleChange('home_stat1_label', e.target.value)}
                    className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>

                <div className="space-y-2 bg-[#FAF9F5] p-3 border border-[#E5E0D5]">
                  <input
                    type="text"
                    placeholder="Değer (Örn: 1:1)"
                    value={settings.home_stat2_value ?? '1:1'}
                    onChange={(e) => handleChange('home_stat2_value', e.target.value)}
                    className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                  <input
                    type="text"
                    placeholder="Etiket"
                    value={settings.home_stat2_label ?? 'Kişisel Postür Analizi'}
                    onChange={(e) => handleChange('home_stat2_label', e.target.value)}
                    className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>

                <div className="space-y-2 bg-[#FAF9F5] p-3 border border-[#E5E0D5]">
                  <input
                    type="text"
                    placeholder="Değer (Örn: %100)"
                    value={settings.home_stat3_value ?? '%100'}
                    onChange={(e) => handleChange('home_stat3_value', e.target.value)}
                    className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                  <input
                    type="text"
                    placeholder="Etiket"
                    value={settings.home_stat3_label ?? 'Fizyoterapist Kadro'}
                    onChange={(e) => handleChange('home_stat3_label', e.target.value)}
                    className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Kurumsal Felsefe, Alıntı & 3 Yaklaşım Kartı */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2">
              Kurumsal Felsefemiz, Alıntı ve Yaklaşım Maddeleri
            </h3>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Felsefe Bölümü Başlığı
              </label>
              <input
                type="text"
                value={settings.about_preview_title ?? '“Dün Olduğundan Daha İyi Ol”'}
                onChange={(e) => handleChange('about_preview_title', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Felsefe Açıklama Metni
              </label>
              <textarea
                rows={4}
                value={
                  settings.about_preview_text ??
                  'FizyoBlu Sağlıklı Yaşam Merkezi, Fizyoterapist Selçuk Atakan Şener tarafından “dün olduğundan daha iyi ol” sloganıyla 2018 yılında Çukurambar, Ankara’da kurulmuştur. Deneyimli ve konusunda uzman fizyoterapistlerimiz; öncelikle kişisel postür analizi ile danışanlarımızın yaşam koşullarını ve rahatsızlıklarını göz önüne alarak vücut yapılarına en uygun programı belirlemektedir.'
                }
                onChange={(e) => handleChange('about_preview_text', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Alıntı Metni (Quote)
                </label>
                <input
                  type="text"
                  value={
                    settings.home_quote ??
                    '“10 derste farkı hissedecek, 20 derste farkı görecek ve 30 derste farklı bir bedene sahip olacaksınız.”'
                  }
                  onChange={(e) => handleChange('home_quote', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Alıntı Sahibi
                </label>
                <input
                  type="text"
                  value={settings.home_quote_author ?? 'Joseph Pilates'}
                  onChange={(e) => handleChange('home_quote_author', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#EFECE5] grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2 bg-[#FAF9F5] p-3 border border-[#E5E0D5]">
                <span className="text-[10px] uppercase tracking-wider text-[#6B7566] font-semibold block">
                  1. Madde
                </span>
                <input
                  type="text"
                  value={settings.home_pillar1_title ?? 'Kişisel Postür Analizi'}
                  onChange={(e) => handleChange('home_pillar1_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                />
                <textarea
                  rows={3}
                  value={
                    settings.home_pillar1_desc ??
                    'Her seans öncesinde vücut diziliş ve düzeni kontrol edilir; danışanın yaşam koşulları ve mevcut postüral deviasyonları haritalandırılır.'
                  }
                  onChange={(e) => handleChange('home_pillar1_desc', e.target.value)}
                  className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div className="space-y-2 bg-[#FAF9F5] p-3 border border-[#E5E0D5]">
                <span className="text-[10px] uppercase tracking-wider text-[#6B7566] font-semibold block">
                  2. Madde
                </span>
                <input
                  type="text"
                  value={settings.home_pillar2_title ?? 'Kişiye Özel Klinik Program'}
                  onChange={(e) => handleChange('home_pillar2_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                />
                <textarea
                  rows={3}
                  value={
                    settings.home_pillar2_desc ??
                    'Klinik pilates, reformer, manuel terapi ve kinezyolojik bantlama ile bedeninize en uygun, hedefe odaklı medikal planlama yapılır.'
                  }
                  onChange={(e) => handleChange('home_pillar2_desc', e.target.value)}
                  className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div className="space-y-2 bg-[#FAF9F5] p-3 border border-[#E5E0D5]">
                <span className="text-[10px] uppercase tracking-wider text-[#6B7566] font-semibold block">
                  3. Madde
                </span>
                <input
                  type="text"
                  value={settings.home_pillar3_title ?? 'Uzman Fizyoterapist Kadro'}
                  onChange={(e) => handleChange('home_pillar3_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                />
                <textarea
                  rows={3}
                  value={
                    settings.home_pillar3_desc ??
                    'Kurucumuz Fzt. Selçuk Atakan Şener öncülüğünde, tüm uygulamalar bilimsel altyapıya sahip lisanslı fizyoterapistler tarafından yürütülür.'
                  }
                  onChange={(e) => handleChange('home_pillar3_desc', e.target.value)}
                  className="w-full border border-[#DDD8CE] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>
            </div>
          </div>

          {/* 3. Bölüm Başlıkları */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2">
              Ana Sayfa Bölüm Başlıkları
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Hizmetler Bölümü Başlığı
                </label>
                <input
                  type="text"
                  value={settings.home_services_title ?? 'Klinik Egzersiz & Fizyoterapi Çözümleri'}
                  onChange={(e) => handleChange('home_services_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Şubeler Bölümü Başlığı
                </label>
                <input
                  type="text"
                  value={settings.home_branches_title ?? 'FizyoBlu Şubeleri'}
                  onChange={(e) => handleChange('home_branches_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Şubeler Bölümü Açıklaması
              </label>
              <input
                type="text"
                value={
                  settings.home_branches_desc ??
                  'Merkezi konumları, aydınlık stüdyo atmosferi ve tam donanımlı reformer ekipmanları ile hizmetinizdeyiz.'
                }
                onChange={(e) => handleChange('home_branches_desc', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Ekibimiz Başlığı
                </label>
                <input
                  type="text"
                  value={settings.home_team_title ?? 'Fizyoterapistlerimiz'}
                  onChange={(e) => handleChange('home_team_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Blog Bölümü Başlığı
                </label>
                <input
                  type="text"
                  value={settings.home_blog_title ?? 'Omurga Sağlığı ve Egzersiz Yazıları'}
                  onChange={(e) => handleChange('home_blog_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Galeri Bölümü Başlığı
                </label>
                <input
                  type="text"
                  value={settings.home_gallery_title ?? 'Sakin ve Ferah Çalışma Alanları'}
                  onChange={(e) => handleChange('home_gallery_title', e.target.value)}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>
            </div>
          </div>

          {/* 4. Alt İletişim Banner'ı (CTA) */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2">
              Alt İletişim Banner’ı (Koyu Alan)
            </h3>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Üst Etiket (Eyebrow)
              </label>
              <input
                type="text"
                value={settings.home_cta_eyebrow ?? 'DANIŞMANLIK & İLETİŞİM'}
                onChange={(e) => handleChange('home_cta_eyebrow', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Banner Başlığı
              </label>
              <input
                type="text"
                value={settings.home_cta_title ?? 'Bedeninizi Dinleyin, Uzman Rehberliğinde Yeniden Başlayın'}
                onChange={(e) => handleChange('home_cta_title', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Banner Açıklaması
              </label>
              <textarea
                rows={2}
                value={
                  settings.home_cta_desc ??
                  'Şubelerimizi ziyaret edebilir, detaylı klinik değerlendirme ve pilates programlarımız hakkında WhatsApp veya telefon hattımız üzerinden bilgi alabilirsiniz.'
                }
                onChange={(e) => handleChange('home_cta_desc', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>
          </div>

          {/* Kaydet Butonu */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center px-6 py-3 bg-[#2B382D] text-[#FAF9F5] text-xs font-medium uppercase tracking-wider hover:bg-[#1E261F] transition-all disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" />
              <span>{saving ? 'Kaydediliyor...' : 'Ana Sayfa Değişikliklerini Kaydet'}</span>
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
};
