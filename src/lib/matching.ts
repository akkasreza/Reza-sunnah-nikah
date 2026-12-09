import { jsPDF } from 'jspdf';
import type { BiodataPrivateDetails, BiodataProfile } from '../types';
import { MARITAL_STATUS_LABELS } from '../constants/bangladesh';

export interface MatchBreakdown {
  score: number;
  factors: {
    label: string;
    matched: boolean;
    points: number;
    maxPoints: number;
  }[];
}

/**
 * Calculates an informational preference match percentage between the viewer's biodata
 * and a candidate profile across 6 transparent criteria.
 */
export function calculatePreferenceMatch(
  viewerProfile: BiodataProfile | null,
  candidate: BiodataProfile
): MatchBreakdown | null {
  if (!viewerProfile || viewerProfile.id === candidate.id) return null;

  const factors: MatchBreakdown['factors'] = [];

  // 1. Age Preference (25 pts)
  const minAge = viewerProfile.expectations?.expectedAgeMin || 18;
  const maxAge = viewerProfile.expectations?.expectedAgeMax || 50;
  const ageMatched = candidate.age >= minAge && candidate.age <= maxAge;
  factors.push({
    label: 'বয়সের সামঞ্জস্য',
    matched: ageMatched,
    points: ageMatched ? 25 : Math.abs(candidate.age - minAge) <= 2 || Math.abs(candidate.age - maxAge) <= 2 ? 12 : 4,
    maxPoints: 25,
  });

  // 2. District Preference (15 pts)
  const prefDist = (viewerProfile.expectations?.preferredDistrict || '').trim();
  const distMatched =
    !prefDist ||
    prefDist === 'যেকোনো জেলা' ||
    candidate.district.includes(prefDist) ||
    candidate.permanentDistrict.includes(prefDist) ||
    candidate.division === viewerProfile.division;
  factors.push({
    label: 'জেলা ও অবস্থান',
    matched: distMatched,
    points: distMatched ? 15 : 6,
    maxPoints: 15,
  });

  // 3. Education Preference (15 pts)
  const prefEdu = (viewerProfile.expectations?.preferredEducation || '').toLowerCase();
  const candEduText = `${candidate.education?.highestQualification || ''} ${candidate.education?.madrasaDegree || ''} ${candidate.education?.generalEducation || ''}`.toLowerCase();
  const eduMatched =
    !prefEdu ||
    prefEdu.includes('যেকোনো') ||
    candEduText.includes(prefEdu) ||
    viewerProfile.education?.medium === candidate.education?.medium;
  factors.push({
    label: 'শিক্ষাগত যোগ্যতা',
    matched: eduMatched,
    points: eduMatched ? 15 : 8,
    maxPoints: 15,
  });

  // 4. Marital Status Preference (15 pts)
  const prefStatuses = viewerProfile.expectations?.preferredMaritalStatus || [];
  const maritalMatched =
    prefStatuses.length === 0 || prefStatuses.includes(candidate.maritalStatus);
  factors.push({
    label: 'বৈবাহিক অবস্থা',
    matched: maritalMatched,
    points: maritalMatched ? 15 : 4,
    maxPoints: 15,
  });

  // 5. Religious Preferences (20 pts)
  const samePrayer =
    candidate.religiousInfo?.fiveDailyPrayers === viewerProfile.religiousInfo?.fiveDailyPrayers ||
    (candidate.religiousInfo?.fiveDailyPrayers || '').includes('পাঁচ ওয়াক্ত');
  factors.push({
    label: 'দ্বীনি চর্চা ও আমল',
    matched: samePrayer,
    points: samePrayer ? 20 : 10,
    maxPoints: 20,
  });

  // 6. Family Background (10 pts)
  const familyMatched =
    !viewerProfile.familyInfo?.familyBackground ||
    candidate.familyInfo?.familyBackground === viewerProfile.familyInfo?.familyBackground ||
    (candidate.familyInfo?.familyReligiousEnvironment || '').includes('দ্বীনি');
  factors.push({
    label: 'পারিবারিক পরিবেশ',
    matched: familyMatched,
    points: familyMatched ? 10 : 5,
    maxPoints: 10,
  });

  const total = factors.reduce((sum, f) => sum + f.points, 0);
  return {
    score: Math.min(99, Math.max(35, Math.round(total))),
    factors,
  };
}

export function buildWhatsappContactUrl(
  profileCode: string,
  officialAdminNumber: string,
  privateDetails?: BiodataPrivateDetails | null
): { url: string; isDirect: boolean } {
  const cleanNumber = (raw: string) => raw.replace(/[^0-9]/g, '');
  const useDirect =
    Boolean(privateDetails?.allowDirectWhatsapp) &&
    Boolean(privateDetails?.whatsappNumber) &&
    cleanNumber(privateDetails?.whatsappNumber || '').length >= 10;

  const targetPhone = useDirect
    ? cleanNumber(privateDetails!.whatsappNumber)
    : cleanNumber(officialAdminNumber || '8801700000000');

  const message = [
    'Assalamu Alaikum.',
    '',
    'I viewed your profile on Reza Sunnah Nikah.',
    '',
    `Profile ID: ${profileCode}`,
    '',
    'I am interested in knowing more about this biodata.',
    '',
    'JazakAllahu Khairan.',
  ].join('\n');

  return {
    url: `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`,
    isDirect: useDirect,
  };
}

export function calculateAgeFromDob(dob: string): number {
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age--;
  }
  return age;
}

export function exportBiodataToPdf(
  profile: BiodataProfile,
  privateDetails: BiodataPrivateDetails | null
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  // Header Band
  doc.setFillColor(16, 43, 89);
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(255, 201, 40);
  doc.setFontSize(20);
  doc.text('REZA SUNNAH NIKAH', 40, 38);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text('Official Verified Matrimonial Biodata Record', 40, 56);
  doc.text(`Profile Code: ${profile.profileCode}  |  Generated: ${new Date().toLocaleDateString('en-GB')}`, 40, 72);

  y = 114;
  doc.setTextColor(16, 43, 89);

  const addSection = (heading: string, rows: [string, string][]) => {
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setFillColor(244, 246, 250);
    doc.rect(40, y - 14, 515, 22, 'F');
    doc.setFontSize(11);
    doc.setTextColor(23, 77, 170);
    doc.text(heading, 48, y + 1);
    y += 22;

    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    for (const [label, val] of rows) {
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      const cleanVal = (val || 'Not specified').replace(/[^\x20-\x7E\u0980-\u09FF,.\-:/() ]/g, '');
      doc.text(`${label}:`, 48, y);
      const wrapped = doc.splitTextToSize(cleanVal, 340);
      doc.text(wrapped, 205, y);
      y += Math.max(18, wrapped.length * 14);
    }
    y += 10;
  };

  addSection('A. PERSONAL INFORMATION', [
    ['Profile ID', profile.profileCode],
    ['Display Name', profile.displayName],
    ['Gender', profile.gender === 'male' ? 'Groom (Male)' : 'Bride (Female)'],
    ['Age / DOB', `${profile.age} years (${profile.dateOfBirth})`],
    ['Height', profile.height],
    ['Marital Status', MARITAL_STATUS_LABELS[profile.maritalStatus] || profile.maritalStatus],
    ['Division / District', `${profile.division} / ${profile.district}`],
    ['Permanent District', profile.permanentDistrict],
    ['Profession', profile.profession],
    ['Verified Status', profile.isVerified ? 'Admin Verified' : 'Approved'],
  ]);

  addSection('B. EDUCATIONAL BACKGROUND', [
    ['Highest Qualification', profile.education?.highestQualification || '-'],
    ['General Education', profile.education?.generalEducation || '-'],
    ['Madrasa Education', profile.education?.madrasaDegree || '-'],
    ['Institution', profile.education?.institutionName || '-'],
  ]);

  addSection('C. RELIGIOUS & FAMILY DETAILS', [
    ['Five Daily Prayers', profile.religiousInfo?.fiveDailyPrayers || '-'],
    ['Quran Recitation', profile.religiousInfo?.quranRecitation || '-'],
    ['Sunnah Practice', profile.religiousInfo?.sunnahPractice || '-'],
    ['Father Occupation', profile.familyInfo?.fatherOccupation || '-'],
    ['Mother Information', profile.familyInfo?.motherInfo || '-'],
    ['Siblings', `${profile.familyInfo?.brothersCount || 0} Brothers, ${profile.familyInfo?.sistersCount || 0} Sisters`],
    ['Family Background', profile.familyInfo?.familyBackground || '-'],
  ]);

  addSection('D. EXPECTATIONS & PREFERENCES', [
    ['Expected Age', `${profile.expectations?.expectedAgeMin || 18} - ${profile.expectations?.expectedAgeMax || 40} years`],
    ['Preferred District', profile.expectations?.preferredDistrict || '-'],
    ['Preferred Education', profile.expectations?.preferredEducation || '-'],
    ['Favourite Scholars', profile.preferences?.favouriteScholars || '-'],
    ['Favourite Books', profile.preferences?.favouriteBooks || '-'],
  ]);

  if (privateDetails) {
    addSection('E. UNLOCKED GUARDIAN & CONTACT DETAILS (CONFIDENTIAL)', [
      ['Full Name', privateDetails.fullLegalName],
      ['Guardian Name', `${privateDetails.guardianName} (${privateDetails.guardianRelation})`],
      ['Guardian Phone', privateDetails.guardianPhone],
      ['WhatsApp', privateDetails.allowDirectWhatsapp ? privateDetails.whatsappNumber || 'Via Central Admin' : 'Via Central Admin'],
      ['Current Address', privateDetails.currentFullAddress],
      ['Permanent Address', privateDetails.permanentFullAddress],
    ]);
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Confidential matrimonial document from Reza Sunnah Nikah. Unauthorized public redistribution is strictly prohibited.',
    40,
    812
  );

  doc.save(`Reza-Sunnah-Nikah-${profile.profileCode}.pdf`);
}
