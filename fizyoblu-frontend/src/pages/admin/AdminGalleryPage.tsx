import React, { useEffect, useState, useRef } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { ImageUploader } from '../../components/ImageUploader';
import { api, getAssetUrl } from '../../services/api';
import { Upload, Link as LinkIcon, Trash2, Edit2, X, ImageOff } from 'lucide-react';
import type { MediaItem } from '../../types';

export const AdminGalleryPage: React.FC = () => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  // Add mode: File upload vs URL
  const [addMode, setAddMode] = useState<'upload' | 'url'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string>('');
  const [externalUrl, setExternalUrl] = useState('');
  const [urlPreviewError, setUrlPreviewError] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Stüdyo');

  // Edit modal state
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const loadMedia = async () => {
    try {
      const res = await api.getAllMedia();
      if (res.success) setItems(res.data);
    } catch (err: any) {
      setMessage({ text: err.message, error: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedia();
  }, []);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  useEffect(() => {
    setUrlPreviewError(false);
  }, [externalUrl]);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setMessage({ text: 'Dosya boyutu en fazla 10MB olabilir.', error: true });
      return;
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setMessage({ text: 'Yalnızca JPEG, PNG veya WebP görseli seçebilirsiniz.', error: true });
      return;
    }

    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(file);
    setFilePreviewUrl(URL.createObjectURL(file));
    setMessage(null);
  };

  const clearSelectedFile = () => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(null);
    setFilePreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (addMode === 'upload') {
      if (!selectedFile) {
        setMessage({ text: 'Lütfen bilgisayardan bir görsel seçin.', error: true });
        return;
      }

      setSubmitting(true);
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (title) formData.append('title', title);
      if (category) formData.append('category', category);
      formData.append('showInGallery', 'true');

      try {
        const res = await api.uploadMedia(formData);
        if (res.success) {
          setMessage({ text: 'Görsel bilgisayardan başarıyla yüklendi.' });
          setTitle('');
          clearSelectedFile();
          loadMedia();
        }
      } catch (err: any) {
        setMessage({ text: err.message, error: true });
      } finally {
        setSubmitting(false);
      }
    } else {
      const cleanUrl = externalUrl.trim();
      if (!cleanUrl) {
        setMessage({ text: 'Lütfen geçerli bir görsel URL’si girin.', error: true });
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.createMediaFromUrl({
          url: cleanUrl,
          title: title || undefined,
          category,
          showInGallery: true
        });
        if (res.success) {
          setMessage({ text: 'Görsel URL ile galeriye eklendi.' });
          setTitle('');
          setExternalUrl('');
          loadMedia();
        }
      } catch (err: any) {
        setMessage({ text: err.message, error: true });
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!editingItem.url?.trim()) {
      setMessage({ text: 'Görsel alanı boş bırakılamaz.', error: true });
      return;
    }

    setEditSaving(true);
    setMessage(null);

    try {
      const res = await api.updateMedia(editingItem.id, {
        title: editingItem.title || '',
        category: editingItem.category || 'Genel',
        order: editingItem.order,
        showInGallery: editingItem.showInGallery,
        url: editingItem.url
      });
      if (res.success) {
        setMessage({ text: 'Görsel bilgileri güncellendi.' });
        setEditingItem(null);
        loadMedia();
      }
    } catch (err: any) {
      setMessage({ text: err.message, error: true });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Bu görseli silmek istediğinizden emin misiniz?')) return;
    try {
      await api.deleteMedia(id);
      setMessage({ text: 'Görsel silindi.' });
      loadMedia();
    } catch (err: any) {
      setMessage({ text: err.message, error: true });
    }
  };

  return (
    <AdminLayout title="Galeri & Medya Yönetimi" subtitle="Stüdyo fotoğraflarının yüklenmesi, URL ile eklenmesi ve yönetimi">
      {message && (
        <div
          className={`p-3 text-xs mb-6 ${
            message.error
              ? 'bg-[#FBE9E7] text-[#C62828] border border-[#FFCCBC]'
              : 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Dual-Mode Add Box */}
      <div className="bg-white border border-[#E5E0D5] p-6 mb-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE5] pb-3">
          <h3 className="font-serif text-lg text-[#1B1E1C]">Yeni Görsel Ekle</h3>

          <div className="inline-flex border border-[#DDD8CE] bg-[#F6F3EB] p-0.5 rounded-xs">
            <button
              type="button"
              onClick={() => setAddMode('upload')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                addMode === 'upload'
                  ? 'bg-[#2B382D] text-[#FAF9F5]'
                  : 'text-[#5C574E] hover:text-[#1B1E1C]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Bilgisayardan Yükle</span>
            </button>
            <button
              type="button"
              onClick={() => setAddMode('url')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                addMode === 'url'
                  ? 'bg-[#2B382D] text-[#FAF9F5]'
                  : 'text-[#5C574E] hover:text-[#1B1E1C]'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>URL ile Ekle</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-start">
            <div className="sm:col-span-2 space-y-2">
              {addMode === 'upload' ? (
                <>
                  <label className="block uppercase tracking-wider text-[#6A655C] font-medium">
                    Dosya Seç (JPEG, PNG, WebP - Maks. 10MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileSelected}
                    className="hidden"
                  />

                  {filePreviewUrl ? (
                    <div className="border border-[#DDD8CE] bg-[#FAF9F5] p-2.5 flex items-center gap-3">
                      <img
                        src={filePreviewUrl}
                        alt="Seçilen görsel"
                        className="w-16 h-16 object-cover bg-[#EFECE5] border border-[#E0DCD3] shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <p className="text-[11px] font-medium text-[#1B1E1C] truncate">
                          {selectedFile?.name}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2 py-1 text-[11px] bg-[#ECE7DE] hover:bg-[#DDD6C8] text-[#22252A]"
                          >
                            Değiştir
                          </button>
                          <button
                            type="button"
                            onClick={clearSelectedFile}
                            className="px-2 py-1 text-[11px] text-[#C62828] hover:bg-red-50"
                          >
                            Kaldır
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border border-dashed border-[#CEC8BD] bg-[#FAF9F5] hover:border-[#2B382D] py-3 px-4 text-left flex items-center justify-between transition-colors"
                    >
                      <span className="text-[#5C574E]">Bilgisayardan fotoğraf seçmek için tıklayın...</span>
                      <Upload className="w-4 h-4 text-[#2B382D]" />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <label className="block uppercase tracking-wider text-[#6A655C] font-medium">
                    Görsel URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="https://images.unsplash.com/..."
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      className="flex-1 border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                    />
                    {externalUrl && (
                      <button
                        type="button"
                        onClick={() => setExternalUrl('')}
                        className="p-2 border border-[#DDD8CE] text-[#888] hover:text-[#C62828]"
                        title="Kaldır"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {externalUrl.trim() && (
                    <div className="border border-[#DDD8CE] bg-[#FAF9F5] p-2 flex items-center gap-3">
                      <div className="w-14 h-14 bg-[#EFECE5] border border-[#E0DCD3] overflow-hidden flex items-center justify-center shrink-0">
                        {urlPreviewError ? (
                          <ImageOff className="w-4 h-4 text-[#888]" />
                        ) : (
                          <img
                            src={getAssetUrl(externalUrl.trim())}
                            alt="URL Önizleme"
                            className="w-full h-full object-cover"
                            onError={() => setUrlPreviewError(true)}
                          />
                        )}
                      </div>
                      <span className="text-[11px] text-[#6A655C] truncate">
                        {urlPreviewError ? 'URL önizlemesi yüklenemedi' : 'URL Önizlemesi Hazır'}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Görsel Başlığı
              </label>
              <input
                type="text"
                placeholder="Örn: Reformer Odası"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              />
            </div>

            <div>
              <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
              >
                <option value="Stüdyo">Stüdyo</option>
                <option value="Reformer">Reformer</option>
                <option value="Egzersiz">Egzersiz</option>
                <option value="Ekip">Ekip</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center px-5 py-2.5 bg-[#2B382D] text-[#FAF9F5] text-xs font-medium uppercase tracking-wider hover:bg-[#1E261F] transition-all disabled:opacity-50"
            >
              {addMode === 'upload' ? (
                <Upload className="w-3.5 h-3.5 mr-1.5" />
              ) : (
                <LinkIcon className="w-3.5 h-3.5 mr-1.5" />
              )}
              <span>
                {submitting
                  ? 'Kaydediliyor...'
                  : addMode === 'upload'
                  ? 'Görseli Yükle'
                  : 'URL ile Galeriye Ekle'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Gallery Items Grid */}
      {loading ? (
        <p className="text-xs text-[#736E65]">Görseller yükleniyor...</p>
      ) : (
        <div>
          <div className="flex justify-between items-center mb-4">
            <p className="text-xs text-[#736E65]">Toplam {items.length} görsel kayıtlı.</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map((item) => (
              <div key={item.id} className="group bg-white border border-[#E5E0D5] p-2 flex flex-col justify-between">
                <div className="aspect-[4/3] bg-neutral-100 overflow-hidden mb-2 relative">
                  <img src={getAssetUrl(item.url)} alt={item.title || ''} className="w-full h-full object-cover" />
                  <span className="absolute bottom-1.5 left-1.5 bg-black/70 text-white text-[9px] px-1.5 py-0.5 uppercase tracking-wider">
                    {item.category || 'Genel'}
                  </span>
                  {!item.showInGallery && (
                    <span className="absolute top-1.5 right-1.5 bg-amber-900/80 text-white text-[9px] px-1.5 py-0.5 uppercase tracking-wider">
                      Sayfa Görseli
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#1B1E1C] truncate">{item.title || item.fileName}</p>
                  <p className="text-[10px] text-[#888]">
                    {new Date(item.createdAt).toLocaleDateString('tr-TR')}
                  </p>
                </div>

                <div className="pt-2 mt-2 border-t border-[#EFECE5] flex items-center justify-between">
                  <button
                    onClick={() => setEditingItem({ ...item })}
                    className="text-xs text-[#2B382D] hover:underline flex items-center"
                  >
                    <Edit2 className="w-3.5 h-3.5 mr-1" />
                    <span>Düzenle</span>
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="text-xs text-[#C56868] hover:text-red-700 flex items-center"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    <span>Sil</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 border border-[#DDD6C8] my-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#EFECE5] pb-4">
              <h3 className="font-serif text-xl text-[#1B1E1C]">Görseli Düzenle</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-[#888] hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="space-y-4 text-xs">
              <ImageUploader
                label="Görsel (Dosya Yükle veya URL Değiştir)"
                value={editingItem.url}
                onChange={(url) => setEditingItem({ ...editingItem, url })}
                category={editingItem.category || 'Stüdyo'}
              />

              <div>
                <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                  Görsel Başlığı
                </label>
                <input
                  type="text"
                  value={editingItem.title || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                    Kategori
                  </label>
                  <select
                    value={editingItem.category || 'Stüdyo'}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                    className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                  >
                    <option value="Stüdyo">Stüdyo</option>
                    <option value="Reformer">Reformer</option>
                    <option value="Egzersiz">Egzersiz</option>
                    <option value="Ekip">Ekip</option>
                    <option value="Genel">Genel</option>
                  </select>
                </div>

                <div>
                  <label className="block uppercase tracking-wider text-[#6A655C] mb-1 font-medium">
                    Sıra
                  </label>
                  <input
                    type="number"
                    value={editingItem.order ?? 0}
                    onChange={(e) => setEditingItem({ ...editingItem, order: parseInt(e.target.value) || 0 })}
                    className="w-full border border-[#DDD8CE] px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
                  />
                </div>
              </div>

              <label className="flex items-center space-x-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingItem.showInGallery}
                  onChange={(e) => setEditingItem({ ...editingItem, showInGallery: e.target.checked })}
                  className="accent-[#2B382D]"
                />
                <span className="text-[#4A463E]">Herkese açık Galeri sayfasında göster</span>
              </label>

              <div className="flex justify-end space-x-3 pt-4 border-t border-[#EFECE5]">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 border border-[#DDD8CE] text-xs uppercase tracking-wider text-[#666] hover:bg-neutral-50"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-5 py-2 bg-[#2B382D] text-[#FAF9F5] text-xs uppercase tracking-wider font-medium hover:bg-[#1E261F] disabled:opacity-50"
                >
                  {editSaving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
