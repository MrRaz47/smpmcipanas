/**
 * Modul Klien Backend Supabase — SMP Muhammadiyah Cipanas
 * Menghubungkan index.html dan admin.html ke Supabase (Auth, Database, Storage)
 * dengan fallback aman ke localStorage bila backend belum diaktifkan.
 */
(function () {
    var SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    var sdkPromise = null;
    var clientInstance = null;

    function getConfig() {
        var cfg = window.SMPM_SUPABASE_CONFIG || {};
        var cleanUrl = typeof cfg.url === 'string' ? cfg.url.trim().replace(/\/+$/, '') : '';
        var cleanKey = typeof cfg.anonKey === 'string' ? cfg.anonKey.trim() : '';
        var cleanBucket = typeof cfg.bucket === 'string' && cfg.bucket.trim() ? cfg.bucket.trim() : 'smpm-media';
        var hasUrl = cleanUrl.indexOf('https://') === 0 && cleanUrl.indexOf('GANTI-') === -1;
        var hasKey = cleanKey.length > 20 && cleanKey.indexOf('GANTI-') === -1;
        return {
            url: cleanUrl,
            anonKey: cleanKey,
            bucket: cleanBucket,
            enabled: Boolean(cfg.enabled && hasUrl && hasKey)
        };
    }

    function loadSdk() {
        if (window.supabase && typeof window.supabase.createClient === 'function') {
            return Promise.resolve(window.supabase);
        }
        if (sdkPromise) return sdkPromise;
        sdkPromise = new Promise(function (resolve, reject) {
            var script = document.createElement('script');
            script.src = SDK_URL;
            script.async = true;
            script.onload = function () {
                if (window.supabase && typeof window.supabase.createClient === 'function') {
                    resolve(window.supabase);
                } else {
                    reject(new Error('SDK Supabase gagal dimuat.'));
                }
            };
            script.onerror = function () {
                reject(new Error('Tidak dapat mengunduh SDK Supabase.'));
            };
            document.head.appendChild(script);
        });
        return sdkPromise;
    }

    async function getClient() {
        var cfg = getConfig();
        if (!cfg.enabled) return null;
        if (clientInstance) return clientInstance;
        var sb = await loadSdk();
        clientInstance = sb.createClient(cfg.url, cfg.anonKey);
        return clientInstance;
    }

    async function fetchPublicSite() {
        var client = await getClient();
        if (!client) return null;
        var res = await client
            .from('site_settings')
            .select('setting_value')
            .eq('setting_key', 'public_site')
            .maybeSingle();
        if (res.error) throw res.error;
        return res.data ? res.data.setting_value : null;
    }

    async function savePublicSite(sitePayload) {
        var client = await getClient();
        if (!client) throw new Error('Supabase belum aktif.');
        var res = await client
            .from('site_settings')
            .upsert({
                setting_key: 'public_site',
                setting_value: sitePayload,
                updated_at: new Date().toISOString()
            }, { onConflict: 'setting_key' });
        if (res.error) throw res.error;
        return true;
    }

    async function submitPpdb(payload) {
        var client = await getClient();
        if (!client) return null;
        var isKolektif = payload.jalur === 'Kolektif';
        var res = await client.rpc('submit_ppdb_applicant', {
            p_nama: payload.nama,
            p_nisn: payload.nisn,
            p_asal: payload.asal,
            p_pilihan: payload.pilihan,
            p_jalur: payload.jalur,
            p_nama_ayah: payload.namaAyah,
            p_nama_ibu: payload.namaIbu,
            p_nama_wali: payload.namaWali || null,
            p_hp: payload.hp,
            p_nama_koordinator: isKolektif ? (payload.namaKoordinator || null) : null,
            p_hp_koordinator: isKolektif ? (payload.hpKoordinator || null) : null
        });
        if (res.error) throw res.error;
        var out = Array.isArray(res.data) ? res.data[0] : res.data;
        if (!out || !out.out_reg_no) {
            throw new Error('Nomor pendaftaran gagal dibuat oleh server.');
        }
        return {
            id: out.out_id || out.out_reg_no,
            regNo: out.out_reg_no,
            nama: payload.nama,
            nisn: payload.nisn,
            asal: payload.asal,
            pilihan: payload.pilihan,
            jalur: payload.jalur,
            namaAyah: payload.namaAyah,
            namaIbu: payload.namaIbu,
            namaWali: payload.namaWali || '',
            hp: payload.hp,
            namaKoordinator: isKolektif ? (payload.namaKoordinator || '') : '',
            hpKoordinator: isKolektif ? (payload.hpKoordinator || '') : '',
            status: 'Menunggu',
            date: (out.out_created_at ? new Date(out.out_created_at) : new Date()).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            })
        };
    }

    async function listPpdbApplicants() {
        var client = await getClient();
        if (!client) return null;
        var res = await client
            .from('ppdb_applicants')
            .select('*')
            .order('id', { ascending: false });
        if (res.error) throw res.error;
        return (res.data || []).map(function (r) {
            return {
                id: r.id,
                regNo: r.reg_no,
                nama: r.nama,
                nisn: r.nisn,
                asal: r.asal,
                pilihan: r.pilihan || '',
                jalur: r.jalur,
                namaAyah: r.nama_ayah || '',
                namaIbu: r.nama_ibu || '',
                namaWali: r.nama_wali || '',
                hp: r.hp,
                namaKoordinator: r.nama_koordinator || '',
                hpKoordinator: r.hp_koordinator || '',
                status: r.status,
                date: r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                }) : ''
            };
        });
    }

    async function updatePpdbStatus(id, status) {
        var client = await getClient();
        if (!client) throw new Error('Supabase belum aktif.');
        var res = await client.from('ppdb_applicants').update({ status: status }).eq('id', id);
        if (res.error) throw res.error;
        return true;
    }

    async function deletePpdbApplicant(id) {
        var client = await getClient();
        if (!client) throw new Error('Supabase belum aktif.');
        var res = await client.from('ppdb_applicants').delete().eq('id', id);
        if (res.error) throw res.error;
        return true;
    }

    async function submitMessage(payload) {
        var client = await getClient();
        if (!client) return null;
        var res = await client.from('contact_messages').insert({
            nama: payload.nama,
            email: payload.email,
            subjek: payload.subjek || 'Pesan Website',
            pesan: payload.pesan
        });
        if (res.error) throw res.error;
        return true;
    }

    async function listMessages() {
        var client = await getClient();
        if (!client) return null;
        var res = await client.from('contact_messages').select('*').order('id', { ascending: false });
        if (res.error) throw res.error;
        return (res.data || []).map(function (m) {
            return {
                id: m.id,
                nama: m.nama,
                email: m.email,
                subjek: m.subjek,
                pesan: m.pesan,
                date: m.created_at ? new Date(m.created_at).toLocaleDateString('id-ID') : ''
            };
        });
    }

    async function deleteMessage(id) {
        var client = await getClient();
        if (!client) throw new Error('Supabase belum aktif.');
        var res = await client.from('contact_messages').delete().eq('id', id);
        if (res.error) throw res.error;
        return true;
    }

    async function uploadImage(file, folder) {
        var client = await getClient();
        if (!client) return null;
        var cfg = getConfig();
        var maxBytes = 2 * 1024 * 1024;
        if (file && file.size > maxBytes) {
            throw new Error('Ukuran gambar melebihi batas maksimal 2 MB.');
        }
        var mime = (file && file.type) ? String(file.type).toLowerCase() : 'image/jpeg';
        var mimeToExt = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp'
        };
        var ext = mimeToExt[mime] || '';
        if (!ext && file && file.name && file.name.indexOf('.') >= 0) {
            ext = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '');
        }
        if (ext !== 'png' && ext !== 'webp' && ext !== 'jpg') {
            ext = 'jpg';
            mime = 'image/jpeg';
        }
        var safeFolder = (folder || 'umum').replace(/[^a-z0-9_-]/gi, '');
        var filePath = safeFolder + '/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext;

        var up = await client.storage.from(cfg.bucket).upload(filePath, file, {
            cacheControl: '3600',
            contentType: mime,
            upsert: false
        });
        if (up.error) throw up.error;
        var pub = client.storage.from(cfg.bucket).getPublicUrl(filePath);
        return pub && pub.data ? pub.data.publicUrl : '';
    }

    async function signInAdmin(email, password) {
        var client = await getClient();
        if (!client) throw new Error('Supabase belum aktif.');
        var res = await client.auth.signInWithPassword({
            email: String(email || '').trim(),
            password: String(password || '')
        });
        if (res.error) throw res.error;
        return res.data.user;
    }

    async function signOutAdmin() {
        var client = await getClient();
        if (!client) return;
        await client.auth.signOut();
    }

    async function getSessionUser() {
        var client = await getClient();
        if (!client) return null;
        var res = await client.auth.getSession();
        if (res.error || !res.data || !res.data.session) return null;
        return res.data.session.user;
    }

    async function updateAdminPassword(newPassword) {
        var client = await getClient();
        if (!client) throw new Error('Supabase belum aktif.');
        var res = await client.auth.updateUser({ password: newPassword });
        if (res.error) throw res.error;
        return res.data && res.data.user ? res.data.user : true;
    }

    window.SMPMBackend = {
        isEnabled: function () { return getConfig().enabled; },
        getClient: getClient,
        fetchPublicSite: fetchPublicSite,
        savePublicSite: savePublicSite,
        submitPpdb: submitPpdb,
        listPpdbApplicants: listPpdbApplicants,
        updatePpdbStatus: updatePpdbStatus,
        deletePpdbApplicant: deletePpdbApplicant,
        submitMessage: submitMessage,
        listMessages: listMessages,
        deleteMessage: deleteMessage,
        uploadImage: uploadImage,
        signInAdmin: signInAdmin,
        signOutAdmin: signOutAdmin,
        getSessionUser: getSessionUser,
        updateAdminPassword: updateAdminPassword
    };
})();