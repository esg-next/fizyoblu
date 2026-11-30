import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { ImageUploader } from '../../components/ImageUploader';
import { api } from '../../services/api';
import { Save, CheckCircle, Info } from 'lucide-react';
import type { SiteSettings } from '../../types';

export const AdminAboutPage: React.FC = () => {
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
        setMessage({ text: 'Hakkımızda sayfası içerikleri başarıyla kaydedildi ve yayına yansıtıldı.' });
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Kayıt sırasında bir hata oluştu.', error: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Hakkımızda Sayfası Yönetimi"
      subtitle="Kuruluş hikayesi, stüdyo görselleri, çalışma yaklaşımı ve alıntı içeriklerini düzenleyin"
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
        <p className="text-xs text-[#736E65]">İçerik yükleniyor...</p>
      ) : (
        <form onSubmit={handleSave} className="space-y-8 text-xs max-w-4xl">
          {/* Header Bölümü */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2 flex items-center space-x-2">
              <Info className="w-4 h-4 text-[#3B4C3E]" />
              <span>Sayfa Başlığı & Üst Alan</span>
            </h3>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Ana Başlık *
              </label>
              <input
                type="text"
                required
                value={settings.about_title ?? '“Dün Olduğundan Daha İyi Ol”'}
                onChange={(e) => handleChange('about_title', e.target.value)}
                placeholder="Örn: “Dün Olduğundan Daha İyi Ol”"
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Alt Başlık / Giriş Açıklaması
              </label>
              <textarea
                rows={2}
                value={
                  settings.about_subtitle ??
                  'FizyoBlu Sağlıklı Yaşam Merkezi, 2018 yılında Çukurambar, Ankara’da Fizyoterapist Selçuk Atakan Şener tarafından kurulmuştur.'
                }
                onChange={(e) => handleChange('about_subtitle', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>
          </div>

          {/* Hikaye & Görsel Bölümü */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2">
              Hikâye ve Stüdyo Görseli
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                    Hikaye Bölümü Üst Başlığı
                  </label>
                  <input
                    type="text"
                    value={settings.about_story_title ?? 'Bedeninize Değer Veren Uzman Fizyoterapi Yaklaşımı'}
                    onChange={(e) => handleChange('about_story_title', e.target.value)}
                    className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>

                <div>
                  <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                    Açıklama / Hikaye - 1. Paragraf
                  </label>
                  <textarea
                    rows={4}
                    value={
                      settings.about_story_p1 ??
                      'FizyoBlu Sağlıklı Yaşam Merkezi, Fizyoterapist Selçuk Atakan Şener tarafından “Dün olduğundan daha iyi ol” sloganıyla 2018 yılında Çukurambar, Ankara’da kurulmuştur.'
                    }
                    onChange={(e) => handleChange('about_story_p1', e.target.value)}
                    className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>

                <div>
                  <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                    Açıklama / Hikaye - 2. Paragraf
                  </label>
                  <textarea
                    rows={4}
                    value={
                      settings.about_story_p2 ??
                      'Merkezimizde; klinik pilates, reformer pilates, hamile pilatesi, manuel terapi, postür analizi, kinezyolojik bantlama, sporcu sağlığı ile nörolojik hastalıkların rehabilitasyonu hizmetleri sunulmaktadır.'
                    }
                    onChange={(e) => handleChange('about_story_p2', e.target.value)}
                    className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>
              </div>

              <div>
                <ImageUploader
                  label="Hakkımızda Stüdyo / Reformer Görseli"
                  value={settings.about_image ?? 'https://images.unsplash.com/photo-1717500252297-b09508db7ceb?auto=format&fit=crop&w=1200&q=80'}
                  onChange={(url) => handleChange('about_image', url)}
                  category="Hakkımızda"
                />
              </div>
            </div>
          </div>

          {/* Çalışma Yaklaşımı */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2">
              Çalışma Yaklaşımımız
            </h3>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Yaklaşım Başlığı
              </label>
              <input
                type="text"
                value={settings.about_approach_title ?? 'Önce Bireysel Postür Analizi'}
                onChange={(e) => handleChange('about_approach_title', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Yaklaşım Açıklaması
              </label>
              <textarea
                rows={3}
                value={
                  settings.about_approach_desc ??
                  'FizyoBlu Sağlıklı Yaşam Merkezinde deneyimli ve konusunda uzman fizyoterapistlerimiz; öncelikle kişisel postür analizi ile danışanlarımızın yaşam koşullarını ve rahatsızlıklarını göz önüne alarak vücut yapılarına en uygun programı belirlemektedirler.'
                }
                onChange={(e) => handleChange('about_approach_desc', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>
          </div>

          {/* Alıntı / Quote */}
          <div className="bg-white border border-[#E5E0D5] p-6 space-y-4">
            <h3 className="font-serif text-lg text-[#1B1E1C] border-b border-[#EFECE5] pb-2">
              Alıntı / Felsefe Kutusu
            </h3>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Alıntı Metni (Quote)
              </label>
              <textarea
                rows={3}
                value={
                  settings.about_quote ??
                  '“10 derste farkı hissedecek, 20 derste farkı görecek ve 30 derste farklı bir bedene sahip olacaksınız.”'
                }
                onChange={(e) => handleChange('about_quote', e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Alıntı Sahibi
              </label>
              <input
                type="text"
                value={settings.about_quote_author ?? 'Joseph Pilates'}
                onChange={(e) => handleChange('about_quote_author', e.target.value)}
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
              <span>{saving ? 'Kaydediliyor...' : 'Hakkımızda Değişikliklerini Kaydet'}</span>
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
};
