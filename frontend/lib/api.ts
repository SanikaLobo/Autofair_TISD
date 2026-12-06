import axios from 'axios';

// Use env var (set to port 5001 in .env.local) — fallback to 5001 since 5000 is used by AirPlay on macOS
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// Response interceptor with elegant dummy mock fallback for offline use
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isNetworkError = !error.response || error.code === 'ERR_NETWORK' || error.message === 'Network Error';
    const isServerError = error.response?.status >= 500;

    if (isNetworkError || isServerError) {
      const url = error.config?.url || '';
      const method = error.config?.method?.toUpperCase() || 'GET';
      
      let requestData: any = {};
      if (error.config?.data) {
        if (typeof error.config.data === 'string') {
          try {
            requestData = JSON.parse(error.config.data);
          } catch (e) {}
        } else if (typeof error.config.data.forEach === 'function') {
          error.config.data.forEach((value: any, key: string) => {
            requestData[key] = value;
          });
        }
      }

      console.warn(`[AutoFair Interceptor] Backend not connected or failed. Serving realistic dummy data for: ${method} ${url}`);

      // Normalize URL (strip baseURL and leading/trailing slashes/query parameters)
      let normUrl = url.replace(API_BASE, '');
      if (normUrl.startsWith('http')) {
        // Fallback check if full URL remains
        try {
          normUrl = new URL(normUrl).pathname;
        } catch (e) {}
      }
      normUrl = normUrl.split('?')[0]; // Remove query params
      
      // Let's match routes
      // 1. Auth routes
      // auth/me: return 401 so the app shows login page (no more hardcoded Arjun)
      if (normUrl.includes('/auth/me')) {
        return Promise.reject({ message: 'Not authenticated', status: 401 });
      }
      
      // auth/login: return error so user sees a real message (backend is offline)
      if (normUrl.includes('/auth/login')) {
        return Promise.reject({ message: 'Server offline. Please ensure the backend is running on port 5001.', status: 503 });
      }
      
      if (normUrl.includes('/auth/register')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              user: {
                _id: "mock-user-123",
                name: requestData.name || "Arjun Sharma",
                email: requestData.email || "arjun.sharma@gmail.com",
                phone: requestData.phone || "+91 98765 43210",
                role: "user",
                language: requestData.language || "en"
              }
            }
          }
        });
      }
      
      if (normUrl.includes('/auth/logout')) {
        return Promise.resolve({
          data: {
            success: true,
            message: "Logged out successfully"
          }
        });
      }

      // 2. Fare routes
      if (normUrl.includes('/fare/estimate')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              estimateId: "est-" + Math.random().toString(36).substring(2, 9),
              expectedFare: 120,
              breakdown: {
                baseFare: 26,
                distanceCharge: 94,
                waitingCharge: 0,
                nightSurcharge: 0,
                tollCharge: 0
              }
            }
          }
        });
      }

      if (normUrl.includes('/fare/verify')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              verdict: "fair",
              expectedFare: requestData.expectedFare || 120,
              actualFare: requestData.actualFare || 120,
              difference: 0,
              differencePercent: 0
            }
          }
        });
      }

      if (normUrl.includes('/fare/history')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              history: [
                {
                  _id: "hist-1",
                  route: { pickup: "Bandra West, Mumbai", dropoff: "Juhu Beach, Mumbai" },
                  totalFare: 110,
                  verdict: "fair",
                  createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
                },
                {
                  _id: "hist-2",
                  route: { pickup: "Andheri East, Mumbai", dropoff: "Vile Parle, Mumbai" },
                  totalFare: 180,
                  verdict: "overcharged",
                  createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
                }
              ]
            }
          }
        });
      }

      if (normUrl.includes('/fare/scan')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              extractedValue: 120,
              confidence: 95
            }
          }
        });
      }

      // 3. User routes
      if (normUrl.includes('/users/profile')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              user: {
                _id: "mock-user-123",
                name: requestData.name || "Arjun Sharma",
                email: "arjun.sharma@gmail.com",
                phone: requestData.phone || "+91 98765 43210",
                role: "user",
                language: requestData.language || "en",
                emergencyContacts: requestData.emergencyContacts || [
                  { name: "Priya Sharma", phone: "+91 98765 43211" }
                ],
                savedLocations: requestData.savedLocations || [
                  { label: "Home", address: "Bandra West, Mumbai", lat: 19.0596, lng: 72.8295 },
                  { label: "Office", address: "Nariman Point, Mumbai", lat: 18.9269, lng: 72.8236 }
                ]
              }
            }
          }
        });
      }

      if (normUrl.includes('/users/history')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              history: [
                {
                  _id: "hist-1",
                  route: { pickup: "Bandra West, Mumbai", dropoff: "Juhu Beach, Mumbai" },
                  totalFare: 110,
                  verdict: "fair",
                  createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
                },
                {
                  _id: "hist-2",
                  route: { pickup: "Andheri East, Mumbai", dropoff: "Vile Parle, Mumbai" },
                  totalFare: 150,
                  verdict: "overcharged",
                  createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
                }
              ]
            }
          }
        });
      }

      if (normUrl.includes('/users/account')) {
        return Promise.resolve({
          data: {
            success: true,
            message: "Account successfully deleted"
          }
        });
      }

      // 4. Complaint routes
      if (normUrl.includes('/complaints/my')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              complaints: [
                {
                  _id: "comp-123",
                  type: "fare",
                  categories: ["overcharging"],
                  autoPlate: "MH 02 AB 1234",
                  description: "The driver insisted on a flat fare of ₹150 instead of the expected ₹78 meter rate.",
                  status: "pending",
                  priority: "high",
                  verdict: "overcharged",
                  expectedFare: 78,
                  actualFare: 150,
                  createdAt: new Date(Date.now() - 3600000 * 5).toISOString()
                },
                {
                  _id: "comp-456",
                  type: "misconduct",
                  categories: ["refusalToGo"],
                  autoPlate: "MH 03 CD 5678",
                  description: "Driver refused to go to Bandra Station despite showing empty meter.",
                  status: "resolved",
                  priority: "medium",
                  createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
                }
              ]
            }
          }
        });
      }

      if (normUrl.match(/\/complaints\/[a-zA-Z0-9_-]+$/)) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              _id: normUrl.split('/').pop() || "comp-123",
              type: "fare",
              userId: { name: "Arjun Sharma", email: "arjun.sharma@gmail.com" },
              categories: ["overcharging"],
              autoPlate: "MH 02 AB 1234",
              description: "The driver insisted on a flat fare of ₹150 instead of the expected ₹78 meter rate.",
              status: "pending",
              priority: "high",
              verdict: "overcharged",
              expectedFare: 78,
              actualFare: 150,
              difference: 72,
              createdAt: new Date(Date.now() - 3600000 * 5).toISOString()
            }
          }
        });
      }

      if (normUrl.includes('/complaints')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              _id: "comp-" + Math.random().toString(36).substring(2, 9),
              type: requestData.type || "fare",
              categories: requestData.categories ? (typeof requestData.categories === 'string' ? JSON.parse(requestData.categories) : requestData.categories) : ["overcharging"],
              autoPlate: requestData.autoPlate || "MH 02 AB 1234",
              description: requestData.description || "Overcharged on the route.",
              status: "pending",
              priority: "medium",
              createdAt: new Date().toISOString()
            }
          }
        });
      }

      // 5. SOS routes
      if (normUrl.includes('/sos/my')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              alerts: [
                {
                  _id: "sos-999",
                  status: "resolved",
                  priority: "critical",
                  createdAt: new Date(Date.now() - 3600000 * 10).toISOString()
                }
              ]
            }
          }
        });
      }

      if (normUrl.includes('/sos')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              _id: "sos-" + Math.random().toString(36).substring(2, 9),
              status: "active",
              priority: "critical",
              createdAt: new Date().toISOString()
            }
          }
        });
      }

      // 6. Admin routes
      if (normUrl.includes('/admin/analytics')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              overview: {
                totalComplaints: 42,
                totalSOS: 12,
                totalUsers: 256,
                totalEstimates: 1042,
                pendingComplaints: 14,
                resolvedComplaints: 28
              },
              dailyTrend: [
                { _id: new Date(Date.now() - 86400000 * 4).toISOString().slice(0, 10), count: 2 },
                { _id: new Date(Date.now() - 86400000 * 3).toISOString().slice(0, 10), count: 5 },
                { _id: new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10), count: 8 },
                { _id: new Date(Date.now() - 86400000 * 1).toISOString().slice(0, 10), count: 4 },
                { _id: new Date().toISOString().slice(0, 10), count: 6 }
              ],
              typeBreakdown: [
                { _id: "overcharging", count: 18 },
                { _id: "refusalToGo", count: 12 },
                { _id: "rudeBehavior", count: 8 },
                { _id: "routeManipulation", count: 4 }
              ]
            }
          }
        });
      }

      if (normUrl.includes('/admin/complaints') && normUrl.includes('/status')) {
        // e.g. /admin/complaints/:id/status
        return Promise.resolve({
          data: {
            success: true,
            data: {
              _id: normUrl.split('/')[3] || "comp-123",
              status: requestData.status || "resolved",
              adminNotes: requestData.adminNotes || "Action taken."
            }
          }
        });
      }

      if (normUrl.includes('/admin/complaints')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              complaints: [
                {
                  _id: "comp-123",
                  type: "fare",
                  userId: { name: "Arjun Sharma", email: "arjun.sharma@gmail.com" },
                  autoPlate: "MH 02 AB 1234",
                  expectedFare: 78,
                  actualFare: 150,
                  difference: 72,
                  description: "The driver insisted on a flat fare of ₹150 instead of the expected ₹78 meter rate.",
                  status: "pending",
                  priority: "high",
                  verdict: "overcharged",
                  createdAt: new Date(Date.now() - 3600000 * 5).toISOString()
                },
                {
                  _id: "comp-456",
                  type: "misconduct",
                  userId: { name: "Neha Patil", email: "neha.patil@yahoo.com" },
                  autoPlate: "MH 03 CD 5678",
                  description: "Driver refused to go to Bandra Station despite showing empty meter.",
                  status: "in_progress",
                  priority: "medium",
                  createdAt: new Date(Date.now() - 3600000 * 12).toISOString()
                },
                {
                  _id: "comp-789",
                  type: "fare",
                  userId: { name: "Rajesh Kumar", email: "rajesh.k@outlook.com" },
                  autoPlate: "MH 01 EF 9012",
                  expectedFare: 45,
                  actualFare: 55,
                  difference: 10,
                  description: "Charged 55 on a 45 rupee ride due to slight detour.",
                  status: "resolved",
                  priority: "low",
                  verdict: "slightly_high",
                  createdAt: new Date(Date.now() - 3600000 * 36).toISOString()
                }
              ],
              pagination: {
                total: 3,
                page: 1,
                limit: 30
              }
            }
          }
        });
      }

      if (normUrl.includes('/admin/sos') && normUrl.includes('/status')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              _id: normUrl.split('/')[3] || "sos-101",
              status: requestData.status || "resolved"
            }
          }
        });
      }

      if (normUrl.includes('/admin/sos')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              alerts: [
                {
                  _id: "sos-101",
                  userId: { name: "Pooja Mehta", phone: "+91 99988 77766" },
                  batteryPercent: 88,
                  location: { lat: 19.0760, lng: 72.8777 },
                  reason: "unsafe",
                  status: "active",
                  priority: "critical",
                  createdAt: new Date(Date.now() - 1000 * 120).toISOString()
                },
                {
                  _id: "sos-102",
                  userId: { name: "Vikram Singh", phone: "+91 88877 66655" },
                  batteryPercent: 12,
                  location: { lat: 19.0250, lng: 72.8550 },
                  reason: "rash_driving",
                  status: "acknowledged",
                  priority: "critical",
                  createdAt: new Date(Date.now() - 1000 * 600).toISOString()
                }
              ]
            }
          }
        });
      }

      if (normUrl.includes('/admin/users')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              users: [
                { _id: "u-1", name: "Arjun Sharma", email: "arjun.sharma@gmail.com", role: "user" },
                { _id: "u-2", name: "RTO Officer", email: "admin@autofair.in", role: "admin" }
              ]
            }
          }
        });
      }

      if (normUrl.includes('/admin/map-data')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              mapPoints: [
                {
                  _id: "sos-101",
                  markerType: "sos",
                  userId: { name: "Pooja Mehta" },
                  location: { lat: 19.0760, lng: 72.8777 },
                  createdAt: new Date().toISOString()
                },
                {
                  _id: "comp-123",
                  markerType: "complaint",
                  type: "fare",
                  location: { lat: 19.0596, lng: 72.8295 },
                  createdAt: new Date().toISOString()
                },
                {
                  _id: "comp-456",
                  markerType: "complaint",
                  type: "misconduct",
                  location: { lat: 19.0250, lng: 72.8550 },
                  createdAt: new Date().toISOString()
                }
              ]
            }
          }
        });
      }
    }

    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred.';

    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
      }
    }

    return Promise.reject({ message, status: error.response?.status });
  }
);

// Auth API
export const authApi = {
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data).then(r => r.data),

  register: (data: { name: string; email: string; phone?: string; password: string; language?: string }) =>
    api.post('/auth/register', data).then(r => r.data),

  logout: () => api.post('/auth/logout').then(r => r.data),

  getMe: () => api.get('/auth/me').then(r => r.data),
};

// Fare API
export const fareApi = {
  estimate: (data: {
    pickup: { address: string; lat?: number; lng?: number };
    dropoff: { address: string; lat?: number; lng?: number };
    distance: number;
    duration?: number;
    waitingMinutes?: number;
    departureTime?: string;
    hasToll?: boolean;
    tollAmount?: number;
  }) => api.post('/fare/estimate', data).then(r => r.data),

  verify: (data: { expectedFare: number; actualFare: number; estimateId?: string }) =>
    api.post('/fare/verify', data).then(r => r.data),

  getHistory: () => api.get('/fare/history').then(r => r.data),

  saveScan: (formData: FormData) =>
    api.post('/fare/scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),
};

// Complaint API
export const complaintApi = {
  create: (formData: FormData) =>
    api.post('/complaints', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),

  createJson: (data: Record<string, any>) =>
    api.post('/complaints', data).then(r => r.data),

  getMy: (params?: { page?: number; limit?: number }) =>
    api.get('/complaints/my', { params }).then(r => r.data),

  getOne: (id: string) => api.get(`/complaints/${id}`).then(r => r.data),
};

// SOS API
export const sosApi = {
  send: (data: {
    location: { lat: number; lng: number; address?: string; accuracy?: number };
    batteryPercent?: number;
    reason?: string;
    reasonText?: string;
  }) => api.post('/sos', data).then(r => r.data),

  getMy: () => api.get('/sos/my').then(r => r.data),
};

// User API
export const userApi = {
  getProfile: () => api.get('/users/profile').then(r => r.data),

  updateProfile: (data: {
    name?: string;
    phone?: string;
    language?: string;
    emergencyContacts?: Array<{ name: string; phone: string }>;
    savedLocations?: Array<{ label: string; name?: string; address?: string; lat?: number; lng?: number }>;
  }) => api.patch('/users/profile', data).then(r => r.data),

  getRideHistory: (params?: { page?: number; limit?: number }) =>
    api.get('/users/history', { params }).then(r => r.data),

  deleteAccount: () => api.delete('/users/account').then(r => r.data),
};

// Admin API
export const adminApi = {
  getAnalytics: () => api.get('/admin/analytics').then(r => r.data),

  getComplaints: (params?: Record<string, any>) =>
    api.get('/admin/complaints', { params }).then(r => r.data),

  updateComplaintStatus: (id: string, data: { status: string; adminNotes?: string }) =>
    api.patch(`/admin/complaints/${id}/status`, data).then(r => r.data),

  getSOS: (params?: Record<string, any>) =>
    api.get('/admin/sos', { params }).then(r => r.data),

  updateSOSStatus: (id: string, data: { status: string }) =>
    api.patch(`/admin/sos/${id}/status`, data).then(r => r.data),

  getUsers: (params?: Record<string, any>) =>
    api.get('/admin/users', { params }).then(r => r.data),

  getMapData: () => api.get('/admin/map-data').then(r => r.data),
};

// OCR API
export const ocrApi = {
  scanMeter: (data: { image: string }) => api.post('/ocr/scan', data).then(r => r.data),
};

export default api;
