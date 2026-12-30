import type {
  Service,
  Branch,
  TeamMember,
  Category,
  BlogPost,
  MediaItem,
  ContactMessage,
  User,
  SiteSettings
} from '../types';

const envApiUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : '';
const API_BASE = envApiUrl ? `${envApiUrl}/api` : '/api';

export function getAssetUrl(path?: string | null): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const isBackendAsset =
    cleanPath.startsWith('/api/') || cleanPath.startsWith('/uploads/');
  if (envApiUrl && isBackendAsset) {
    return `${envApiUrl}${cleanPath}`;
  }
  return cleanPath;
}

function getStoredToken(): string | null {
  return localStorage.getItem('fizyoblu_token');
}

const SETTINGS_CACHE_KEY = 'fizyoblu_cache_settings_v1';
const BRANCHES_CACHE_KEY = 'fizyoblu_cache_branches_v1';

export function getCachedSettings(): SiteSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.keys(parsed).length === 0) {
      return null;
    }
    return parsed as SiteSettings;
  } catch {
    return null;
  }
}

export function setCachedSettings(settings: SiteSettings): void {
  try {
    if (settings && Object.keys(settings).length > 0) {
      localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function getCachedBranches(): Branch[] | null {
  try {
    const raw = localStorage.getItem(BRANCHES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return null;
    }
    return parsed as Branch[];
  } catch {
    return null;
  }
}

export function setCachedBranches(branches: Branch[]): void {
  try {
    if (Array.isArray(branches) && branches.length > 0) {
      localStorage.setItem(BRANCHES_CACHE_KEY, JSON.stringify(branches));
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearCachedBranches(): void {
  try {
    localStorage.removeItem(BRANCHES_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem('fizyoblu_token', token);
  } else {
    localStorage.removeItem('fizyoblu_token');
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Include credentials for HttpOnly cookie support
  const config: RequestInit = {
    ...options,
    headers,
    credentials: 'include'
  };

  const response = await fetch(`${API_BASE}${endpoint}`, config);

  if (response.status === 401 && !endpoint.includes('/auth/login')) {
    setStoredToken(null);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `İşlem gerçekleştirilemedi (${response.status})`);
  }

  return data;
}

export const api = {
  // Public
  getServices: () => request<{ success: boolean; data: Service[] }>('/services'),
  getServiceBySlug: (slug: string) => request<{ success: boolean; data: Service }>(`/services/${slug}`),

  getBranches: () => request<{ success: boolean; data: Branch[] }>('/branches'),

  getTeam: () => request<{ success: boolean; data: TeamMember[] }>('/teamMembers'),

  getCategories: () => request<{ success: boolean; data: Category[] }>('/categories'),

  getBlogPosts: (category?: string, query?: string) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (query) params.set('q', query);
    const qs = params.toString();
    return request<{ success: boolean; data: BlogPost[] }>(`/blogPosts${qs ? `?${qs}` : ''}`);
  },
  getBlogPostBySlug: (slug: string) => request<{ success: boolean; data: BlogPost }>(`/blogPosts/${slug}`),

  getGallery: (category?: string) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return request<{ success: boolean; data: MediaItem[] }>(`/media/gallery${qs}`);
  },

  getSettings: () => request<{ success: boolean; data: SiteSettings }>('/siteSettings'),

  sendContactMessage: (payload: {
    fullName: string;
    email: string;
    phone: string;
    interestedService?: string;
    preferredBranch?: string;
    message: string;
    turnstileToken?: string;
  }) =>
    request<{ success: boolean; message: string }>('/contactMessages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  // Auth
  login: (credentials: { email: string; password: string; turnstileToken?: string }) =>
    request<{ success: boolean; data: { token: string; user: User } }>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    }),

  logout: () =>
    request<{ success: boolean }>('/auth/logout', {
      method: 'POST'
    }),

  getMe: () => request<{ success: boolean; data: User }>('/auth/me'),

  // Admin CRUD: Services
  getAdminServices: () => request<{ success: boolean; data: Service[] }>('/services/admin/all'),
  createService: (service: Partial<Service>) =>
    request<{ success: boolean; data: Service }>('/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(service)
    }),
  updateService: (id: number, service: Partial<Service>) =>
    request<{ success: boolean; data: Service }>(`/services/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(service)
    }),
  deleteService: (id: number) =>
    request<{ success: boolean }>(`/services/${id}`, {
      method: 'DELETE'
    }),

  // Admin CRUD: Branches
  getAdminBranches: () => request<{ success: boolean; data: Branch[] }>('/branches/admin/all'),
  createBranch: (branch: Partial<Branch>) =>
    request<{ success: boolean; data: Branch }>('/branches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(branch)
    }).then((res) => {
      if (res.success) clearCachedBranches();
      return res;
    }),
  updateBranch: (id: number, branch: Partial<Branch>) =>
    request<{ success: boolean; data: Branch }>(`/branches/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(branch)
    }).then((res) => {
      if (res.success) clearCachedBranches();
      return res;
    }),
  deleteBranch: (id: number) =>
    request<{ success: boolean }>(`/branches/${id}`, {
      method: 'DELETE'
    }).then((res) => {
      if (res.success) clearCachedBranches();
      return res;
    }),

  // Admin CRUD: Team Members
  getAdminTeam: () => request<{ success: boolean; data: TeamMember[] }>('/teamMembers/admin/all'),
  createTeamMember: (member: Partial<TeamMember>) =>
    request<{ success: boolean; data: TeamMember }>('/teamMembers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member)
    }),
  updateTeamMember: (id: number, member: Partial<TeamMember>) =>
    request<{ success: boolean; data: TeamMember }>(`/teamMembers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member)
    }),
  deleteTeamMember: (id: number) =>
    request<{ success: boolean }>(`/teamMembers/${id}`, {
      method: 'DELETE'
    }),

  // Admin CRUD: Blog
  getAdminBlogPosts: () => request<{ success: boolean; data: BlogPost[] }>('/blogPosts/admin/all'),
  createBlogPost: (post: Partial<BlogPost>) =>
    request<{ success: boolean; data: BlogPost }>('/blogPosts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(post)
    }),
  updateBlogPost: (id: number, post: Partial<BlogPost>) =>
    request<{ success: boolean; data: BlogPost }>(`/blogPosts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(post)
    }),
  deleteBlogPost: (id: number) =>
    request<{ success: boolean }>(`/blogPosts/${id}`, {
      method: 'DELETE'
    }),

  // Admin Categories
  createCategory: (cat: { name: string; slug?: string; description?: string }) =>
    request<{ success: boolean; data: Category }>('/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cat)
    }),
  deleteCategory: (id: number) =>
    request<{ success: boolean }>(`/categories/${id}`, {
      method: 'DELETE'
    }),

  // Admin Media
  getAllMedia: () => request<{ success: boolean; data: MediaItem[] }>('/media'),
  uploadMedia: (formData: FormData, onProgress?: (percent: number) => void) => {
    if (!onProgress) {
      return request<{ success: boolean; data: MediaItem }>('/media/upload', {
        method: 'POST',
        body: formData
      });
    }

    return new Promise<{ success: boolean; data: MediaItem }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/media/upload`);
      xhr.withCredentials = true;

      const token = getStoredToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onload = () => {
        if (xhr.status === 401) {
          setStoredToken(null);
        }
        let parsed: any = {};
        try {
          parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          parsed = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(new Error(parsed.message || `İşlem gerçekleştirilemedi (${xhr.status})`));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Görsel yüklenirken ağ bağlantısı hatası oluştu.'));
      };

      xhr.send(formData);
    });
  },
  createMediaFromUrl: (payload: { url: string; title?: string; category?: string; showInGallery?: boolean }) =>
    request<{ success: boolean; data: MediaItem }>('/media/from-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),
  updateMedia: (
    id: number,
    payload: { title?: string; category?: string; order: number; showInGallery: boolean; url?: string }
  ) =>
    request<{ success: boolean; data: MediaItem }>(`/media/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),
  deleteMedia: (id: number) =>
    request<{ success: boolean }>(`/media/${id}`, {
      method: 'DELETE'
    }),

  // Admin Messages
  getMessages: (unreadOnly?: boolean) => {
    const qs = unreadOnly ? '?unreadOnly=true' : '';
    return request<{ success: boolean; data: ContactMessage[] }>(`/contactMessages${qs}`);
  },
  updateMessageStatus: (id: number, isRead: boolean, adminNotes?: string) =>
    request<{ success: boolean; data: ContactMessage }>(`/contactMessages/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRead, adminNotes })
    }),
  deleteMessage: (id: number) =>
    request<{ success: boolean }>(`/contactMessages/${id}`, {
      method: 'DELETE'
    }),

  // Admin Settings
  updateSettings: (settings: Record<string, string>) =>
    request<{ success: boolean; data: SiteSettings }>('/siteSettings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings })
    }).then((res) => {
      if (res.success && res.data) {
        setCachedSettings(res.data);
      }
      return res;
    })
};
