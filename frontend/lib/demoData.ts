import { adminDemo } from './adminDemo';
// Sample responses used ONLY in demo mode (NEXT_PUBLIC_DEMO_MODE=true), when the backend cannot be reached.
// Never active in normal or release builds: there, a failed request is shown to the user as an error.

import { db, save, id, plateKey } from './localDb';

export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export function demoFallback(error: any, API_BASE: string): Promise<any> | null {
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

    console.info(`[AutoFair Interceptor] Backend not connected or failed. Serving realistic dummy data for: ${method} ${url}`);

    // Normalize URL (strip baseURL and leading/trailing slashes/query parameters)
    let normUrl = url.replace(API_BASE, '');
    if (normUrl.startsWith('http')) {
      // Fallback check if full URL remains
      try {
        normUrl = new URL(normUrl).pathname;
      } catch (e) {}
    }
    normUrl = normUrl.split('?')[0]; // Remove query params

    // Command center: a full sample dataset (lib/adminDemo.ts)
    const admin = adminDemo(normUrl, method, error.config?.params || {}, requestData);
    if (admin) return admin;
    
    // Let's match routes
    // 1. Auth routes
    // auth/me: return 401 so the app shows login page (no more hardcoded Arjun)
    if (normUrl.includes('/auth/me')) {
      // Keep the demo session across reloads: answer with the user signed in earlier, if any
      try {
        const user = JSON.parse(localStorage.getItem('autofair-auth') || 'null')?.state?.user;
        if (user) return Promise.resolve({ data: { success: true, data: { user } } });
      } catch {}
      return Promise.reject({ message: 'Not authenticated', status: 401 });
    }
    
    // auth/login: return error so user sees a real message (backend is offline)
    if (normUrl.includes('/auth/login')) {
      return Promise.reject({ message: 'Server offline. Please ensure the backend is running on port 5001.', status: 503 });
    }
    
    // Things the passenger creates are kept on the phone (lib/localDb.ts)
    const ok = (data: any) => Promise.resolve({ data: { success: true, data } });
    if (method === 'POST' && (normUrl.endsWith('/complaints') || normUrl.includes('/plates/refusal'))) {
      const refusal = normUrl.includes('/plates/refusal');
      const cats = refusal ? ['refusal_to_go'] : (typeof requestData.categories === 'string' ? JSON.parse(requestData.categories) : requestData.categories || []);
      const exp = Number(requestData.expectedFare) || undefined, act = Number(requestData.actualFare) || undefined;
      const pct = exp && act ? Math.round(((act - exp) / exp) * 100) : undefined;
      const complaint = {
        _id: id(), type: refusal ? 'misconduct' : requestData.type || 'fare', categories: cats,
        autoPlate: plateKey(requestData.plate || requestData.autoPlate) || undefined,
        description: requestData.description || (refusal ? 'Driver refused to go.' : ''),
        expectedFare: exp, actualFare: act, differencePercent: pct,
        verdict: pct == null ? null : pct <= 10 ? 'fair' : pct <= 20 ? 'slightly_high' : pct <= 40 ? 'suspicious' : 'likely_overcharged',
        status: 'pending', priority: 'normal', createdAt: new Date().toISOString(),
      };
      const d = db(); d.complaints.unshift(complaint); save(d);
      return ok({ complaint });
    }
    if (normUrl.includes('/complaints/my')) {
      return ok({ complaints: db().complaints, pagination: { total: db().complaints.length, page: 1, pages: 1 } });
    }
    if (normUrl.includes('/users/history')) {
      const d = db();
      const fromComplaints = d.complaints.map((c) => ({ _id: c._id, complaintId: c._id, verdict: c.verdict, totalFare: c.actualFare, route: {}, createdAt: c.createdAt }));
      const history = [...d.rides, ...fromComplaints].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
      return ok({ history, pagination: { total: history.length, page: 1, pages: 1 } });
    }
    const reviewMatch = normUrl.match(/\/plates\/([^/]+)\/reviews/);
    if (reviewMatch) {
      const d = db(), plate = plateKey(decodeURIComponent(reviewMatch[1]));
      d.reviews = d.reviews.filter((r) => r.plate !== plate);
      d.reviews.unshift({ plate, stars: Number(requestData.stars), tags: requestData.tags || [], comment: requestData.comment, date: new Date().toISOString() });
      save(d);
      return ok({});
    }
    if (normUrl.includes('/plates/')) {
      const plate = plateKey(decodeURIComponent(normUrl.split('/plates/')[1]));
      const d = db();
      // A few known autos so the demo has history to show; any other plate starts empty
      const seeds: Record<string, { stars: number[]; complaints: string[] }> = {
        MH02AB1234: { stars: [5, 4, 2, 4, 3], complaints: ['overcharging', 'refusal_to_go'] },
        MH03CD5678: { stars: [1, 2, 1], complaints: ['overcharging', 'overcharging', 'refusal_to_go', 'rude_behavior'] },
        MH01EF9012: { stars: [5, 5, 4, 5], complaints: [] },
      };
      const seed = seeds[plate] || { stars: [], complaints: [] };
      const mine = d.reviews.filter((r) => r.plate === plate);
      const stars = [...seed.stars, ...mine.map((r) => r.stars)];
      const cats = [...seed.complaints, ...d.complaints.filter((c) => c.autoPlate === plate).flatMap((c) => c.categories?.length ? c.categories : ['overcharging'])];
      const avg = stars.length ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10 : null;
      const byCategory: Record<string, number> = {};
      cats.forEach((c) => { byCategory[c] = (byCategory[c] || 0) + 1; });
      const badge = cats.length >= 3 || (stars.length >= 3 && (avg ?? 5) < 2.5) ? 'avoid' : stars.length >= 3 && (avg ?? 0) >= 4 && !cats.length ? 'good' : stars.length < 3 && !cats.length ? 'new' : 'mixed';
      const sample = ['Used the meter without asking.', 'Went the long way round.', 'Polite, safe driving.', 'Asked for ₹50 extra at night.'];
      const reviews = [
        ...mine.map((r) => ({ _id: id(), stars: r.stars, tags: r.tags, comment: r.comment, by: 'You', date: r.date })),
        ...seed.stars.map((st, i) => ({ _id: `s${i}`, stars: st, tags: st >= 4 ? ['used_meter'] : ['long_route'], comment: sample[i % sample.length], by: ['Priya', 'Rohan', 'Sneha', 'Imran', 'Kavya'][i % 5], date: new Date(Date.now() - 864e5 * (i + 1) * 3).toISOString() })),
      ];
      return ok({ plate, rating: avg, reviewCount: stars.length, complaintCount: cats.length, recentComplaints: cats.length, refusals: byCategory.refusal_to_go || 0, byCategory, badge, reviews });
    }
    if (normUrl.includes('/trips')) {
      const trip = { _id: 'demo-trip', status: 'active', plate: requestData.plate, startedBy: requestData.startedBy || 'manual',
        sos: !!requestData.sos, createdAt: new Date().toISOString(), shareUrl: 'http://localhost:5001/t/demo' };
      if (normUrl.endsWith('/active')) return Promise.resolve({ data: { success: true, data: { trip: null } } });
      if (normUrl.endsWith('/points')) return Promise.resolve({ data: { success: true, data: { distanceKm: 0 } } });
      return Promise.resolve({ data: { success: true, data: { trip } } });
    }
    if (normUrl.includes('/insights/heatmap')) {
      const spots = [[19.0544, 72.8406, 9, 4], [19.1197, 72.8468, 6, 7], [19.0176, 72.8562, 5, 2], [19.0728, 72.8826, 3, 3], [18.9402, 72.8356, 2, 1]];
      const cells = spots.map(([lat, lng, o, r]) => ({ lat, lng, overcharge: o, refusal: r, sos: 0, other: 1, total: o + r + 1 }));
      const hours = [1, 0, 0, 0, 0, 0, 1, 2, 4, 6, 3, 2, 2, 2, 3, 3, 4, 5, 8, 9, 7, 4, 3, 2];
      return Promise.resolve({ data: { success: true, data: { cells, hours } } });
    }
    if (normUrl.includes('/auth/phone')) {
      const phone = /^dev:(\d{10}):/.exec(requestData.proof || '')?.[1] || '9876543210';
      return Promise.resolve({
        data: {
          success: true,
          data: {
            user: {
              _id: "mock-user-123",
              name: requestData.name || "Arjun Sharma",
              phone,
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
              baseFare: 27,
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
  return null;
}
