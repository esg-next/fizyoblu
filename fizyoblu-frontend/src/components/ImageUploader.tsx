import React, { useState, useRef, useEffect } from 'react';
import { Upload, X, Loader2, Link as LinkIcon, Check, ImageOff } from 'lucide-react';
import { api, getAssetUrl } from '../services/api';

interface ImageUploaderProps {
  label?: string;
  value?: string;
  onChange: (url: string) => void;
  category?: string;
  placeholder?: string;
  className?: string;
  previewContain?: boolean;
  previewDark?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label = 'Görsel',
  value = '',
  onChange,
  category = 'Genel',
  placeholder = 'https://... veya /logo/...',
  className = '',
  previewContain = false,
  previewDark = false
}) => {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setImgError(false);
  }, [value]);

  const handleFile = async (file: File) => {
    setUploadError(null);

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Dosya boyutu 10MB’dan küçük olmalıdır.');
      return;
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Yalnızca JPEG, PNG veya WebP görseli yükleyebilirsiniz.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', file.name);
      formData.append('category', category);
      formData.append('showInGallery', 'false');

      const res = await api.uploadMedia(formData, (percent) => setUploadProgress(percent));
      if (res.success && res.data) {
        onChange(res.data.url);
      } else {
        setUploadError('Görsel yüklenemedi.');
      }
    } catch (err: any) {
      setUploadError(err.message || 'Görsel yüklenirken bir hata oluştu.');
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleClear = () => {
    onChange('');
    setUploadError(null);
    setImgError(false);
  };

  const handleSwitchToUrl = () => {
    setMode('url');
    setTimeout(() => urlInputRef.current?.focus(), 0);
  };

  const displayUrl = value ? getAssetUrl(value) : '';
  const isUploadedFile = value.startsWith('/api/media/files/') || value.startsWith('/uploads/');

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Label & Equal-footing Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block uppercase tracking-wider text-[#6A655C] text-xs font-medium">
          {label}
        </label>

        <div className="inline-flex border border-[#DDD8CE] bg-[#F6F3EB] p-0.5 rounded-xs">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-medium transition-colors ${
              mode === 'upload'
                ? 'bg-[#2B382D] text-[#FAF9F5]'
                : 'text-[#5C574E] hover:text-[#1B1E1C]'
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>Bilgisayardan Yükle</span>
          </button>
          <button
            type="button"
            onClick={handleSwitchToUrl}
            className={`inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-medium transition-colors ${
              mode === 'url'
                ? 'bg-[#2B382D] text-[#FAF9F5]'
                : 'text-[#5C574E] hover:text-[#1B1E1C]'
            }`}
          >
            <LinkIcon className="w-3 h-3" />
            <span>URL ile Ekle</span>
          </button>
        </div>
      </div>

      {/* Hidden File Input accessible from both preview card and dropzone */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {uploadError && (
        <div className="text-[11px] text-[#C62828] bg-[#FBE9E7] border border-[#FFCCBC] p-2">
          {uploadError}
        </div>
      )}

      {/* Unified Live Preview Card (always visible when a value exists in either mode) */}
      {value && (
        <div className="relative border border-[#DDD8CE] bg-[#FAF9F5] p-3 flex items-start gap-4">
          <div
            className={`w-24 h-24 shrink-0 border border-[#E0DCD3] overflow-hidden flex items-center justify-center ${
              previewDark ? 'bg-[#1C1F1D]' : 'bg-[#EFECE5]'
            } ${previewContain ? 'p-2' : ''}`}
          >
            {imgError ? (
              <div className="flex flex-col items-center justify-center text-center p-1 text-[#888]">
                <ImageOff className="w-5 h-5 mb-1 opacity-70" />
                <span className="text-[9px] leading-tight">Önizleme yüklenemedi</span>
              </div>
            ) : (
              <img
                src={displayUrl}
                alt="Önizleme"
                className={`w-full h-full ${previewContain ? 'object-contain' : 'object-cover'}`}
                onError={() => setImgError(true)}
              />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center text-xs font-medium text-[#2B382D]">
                <Check className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                <span>Görsel Hazır</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.5 bg-[#EFECE5] text-[#5C574E] border border-[#E0DCD3]">
                {isUploadedFile ? 'Yüklenen Dosya' : 'Görsel URL'}
              </span>
            </div>
            <p className="text-[11px] text-[#7A756C] truncate" title={value}>
              {value}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center px-2.5 py-1 text-[11px] font-medium bg-[#ECE7DE] hover:bg-[#DDD6C8] text-[#22252A] transition-colors disabled:opacity-50"
              >
                {isUploading ? (
                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3 mr-1" />
                )}
                <span>{isUploading ? `Yükleniyor${uploadProgress !== null ? ` (%${uploadProgress})` : '...'}` : 'Dosya ile Değiştir'}</span>
              </button>
              <button
                type="button"
                onClick={handleSwitchToUrl}
                className="inline-flex items-center px-2.5 py-1 text-[11px] font-medium bg-[#ECE7DE] hover:bg-[#DDD6C8] text-[#22252A] transition-colors"
              >
                <LinkIcon className="w-3 h-3 mr-1" />
                <span>URL ile Değiştir</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center px-2.5 py-1 text-[11px] font-medium text-[#C62828] hover:bg-red-50 transition-colors"
              >
                <X className="w-3 h-3 mr-1" />
                <span>Kaldır</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mode 1: File Upload Dropzone */}
      {mode === 'upload' && !value && (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-[#2B382D] bg-[#EFECE5]'
              : 'border-[#DDD8CE] bg-white hover:border-[#2B382D] hover:bg-[#FAF9F5]'
          }`}
        >
          {isUploading ? (
            <div className="flex flex-col items-center justify-center space-y-2 py-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#2B382D]" />
              <span className="text-xs text-[#555]">
                Görsel yükleniyor ve optimize ediliyor{uploadProgress !== null ? ` (%${uploadProgress})` : '...'}
              </span>
              {uploadProgress !== null && (
                <div className="w-48 h-1.5 bg-[#E6E0D4] overflow-hidden rounded-full">
                  <div
                    className="h-full bg-[#2B382D] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-[#F4F1EA] flex items-center justify-center text-[#5C574E]">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-medium text-[#1B1E1C] underline">
                  Bilgisayardan fotoğraf seçin
                </span>{' '}
                <span className="text-xs text-[#7A756C]">veya buraya sürükleyip bırakın</span>
              </div>
              <p className="text-[10px] text-[#9A958C]">
                Desteklenen formatlar: JPEG, PNG, WebP (Maks. 10MB)
              </p>
            </div>
          )}
        </div>
      )}

      {/* Mode 2: URL Input */}
      {mode === 'url' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              ref={urlInputRef}
              type="text"
              placeholder={placeholder}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="flex-1 border border-[#DDD8CE] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#2B382D]"
            />
            {value && (
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-2 border border-[#DDD8CE] text-[#888] hover:text-[#C62828] hover:bg-red-50 transition-colors"
                title="Görseli Kaldır"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-[10px] text-[#8A8478]">
            Harici bir HTTPS görsel bağlantısı veya stüdyo yolu (/logo/...) girebilirsiniz; önizleme anında güncellenir.
          </p>
        </div>
      )}
    </div>
  );
};
