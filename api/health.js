export default function handler(_req, res) {
  res.status(200).json({ ok: true, service: 'reza-sunnah-nikah-api', backend: 'vercel-functions', database: 'firebase-firestore' });
}
