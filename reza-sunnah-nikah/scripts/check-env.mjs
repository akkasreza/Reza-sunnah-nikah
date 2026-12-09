const required=['NEXT_PUBLIC_SITE_URL','NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY'];
const missing=required.filter(k=>!process.env[k]||process.env[k].includes('YOUR_'));
if(missing.length){console.error(`Missing or placeholder environment variables: ${missing.join(', ')}`);process.exit(1)}
try{new URL(process.env.NEXT_PUBLIC_SITE_URL);new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)}catch{console.error('SITE_URL and SUPABASE_URL must be valid absolute URLs');process.exit(1)}
if(process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith('http://')&&!/localhost|127\.0\.0\.1/.test(process.env.NEXT_PUBLIC_SUPABASE_URL)){console.error('Supabase production URL must use HTTPS');process.exit(1)}
console.log('Required public environment variables are present. This does not verify remote credentials or integrations.');
