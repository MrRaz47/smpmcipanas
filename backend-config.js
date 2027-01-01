/**
 * Konfigurasi Koneksi Backend Supabase — SMP Muhammadiyah Cipanas
 *
 * Cara mengisi:
 * 1. Buka Dashboard Supabase proyek Anda.
 * 2. Masuk ke menu Project Settings (ikon gerigi) -> API.
 * 3. Salin "Project URL" ke url.
 * 4. Salin "anon public" (atau Publishable key) ke anonKey.
 *
 * PENTING:
 * - JANGAN PERNAH menaruh "service_role" / secret key di file ini.
 * - Anon key aman ditaruh di frontend selama RLS (supabase-schema.sql) sudah aktif.
 */
window.SMPM_SUPABASE_CONFIG = {
    url: 'https://qkznilisondgtgpkaigx.supabase.co',
    anonKey: 'sb_publishable_1u2zdwwx0K9_DScVodGEcg_kve_vIAi',
    bucket: 'smpm-media',
    enabled: true // Ubah menjadi true setelah url dan anonKey di atas diisi
};