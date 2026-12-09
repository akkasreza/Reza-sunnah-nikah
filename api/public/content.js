import { adminDb } from '../_lib/firebase-admin.js';

const send = (res, s, b) => res.status(s).json(b);

function evaluateMaintenance(raw) {
  if (!raw) return { enabled: false };
  const now = Date.now();
  const startMs = raw.scheduledStartAt ? new Date(raw.scheduledStartAt).getTime() : NaN;
  const endMs = raw.scheduledEndAt ? new Date(raw.scheduledEndAt).getTime() : NaN;
  const scheduledActive = Number.isFinite(startMs) && now >= startMs && (!Number.isFinite(endMs) || now <= endMs);
  return { ...raw, enabled: raw.enabled === true || scheduledActive, scheduledActive };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    const [bannerSnap, sectionSnap, faqSnap, guidanceSnap, maintenanceSnap] = await Promise.all([
      adminDb.collection('homepage_banners').where('isActive', '==', true).limit(12).get(),
      adminDb.collection('homepage_sections').where('isPublished', '==', true).limit(20).get(),
      adminDb.collection('faqs').where('isActive', '==', true).limit(50).get(),
      adminDb.collection('islamic_guidance').where('isPublished', '==', true).limit(50).get(),
      adminDb.collection('website_settings').doc('maintenance').get(),
    ]);
    const sorted = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    return send(res, 200, {
      banners: sorted(bannerSnap),
      sections: sorted(sectionSnap),
      faqs: sorted(faqSnap),
      guidance: sorted(guidanceSnap),
      maintenance: evaluateMaintenance(maintenanceSnap.exists ? maintenanceSnap.data() : null),
    });
  } catch (e) {
    console.error('Public content:', e);
    return send(res, 200, { banners: [], sections: [], faqs: [], guidance: [], maintenance: { enabled: false } });
  }
}
