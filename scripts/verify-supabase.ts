import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const TABLES_TO_CHECK = [
  'departments',
  'municipalities',
  'brands',
  'fuel_types',
  'data_sources',
  'stations',
  'official_prices',
  'station_prices',
  'price_reports',
  'import_jobs',
  'profiles',
  'user_roles',
  'audit_logs',
];

async function main() {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    console.error('❌ Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en .env');
    console.error('   Copia .env.example a .env y completa los valores de Project Settings -> API.');
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log(`Conectando a Supabase: ${url}`);
  let missing = 0;

  for (const table of TABLES_TO_CHECK) {
    const { count, error } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true });

    if (error) {
      missing++;
      console.error(`  ❌ ${table}: ${error.message}`);
    } else {
      console.log(`  ✅ ${table}: ${count ?? 0} registros`);
    }
  }

  const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
  if (bucketError) {
    console.warn(`  ⚠️ Storage buckets: ${bucketError.message}`);
  } else {
    const hasEvidence = buckets?.some((b) => b.id === 'report-evidence');
    console.log(
      hasEvidence
        ? '  ✅ Storage bucket "report-evidence" listo'
        : '  ⚠️ Falta bucket "report-evidence" (ejecuta supabase/setup_all.sql)'
    );
  }

  if (missing > 0) {
    console.error('\nEjecuta supabase/setup_all.sql en el SQL Editor de Supabase y vuelve a intentar.');
    process.exit(1);
  }

  console.log('\n🎉 Supabase está configurado y listo para FuelGT.');
}

main().catch((err) => {
  console.error('❌ Error verificando Supabase:', err);
  process.exit(1);
});
