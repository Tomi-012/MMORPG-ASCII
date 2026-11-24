# Rencana Implementasi: KAGE & IRON (Full-ASCII Action MMORPG Web)

Dokumen ini merancang arsitektur dan tahapan implementasi game **MMORPG Full-ASCII berbasis web** yang menggabungkan atmosfer dark-fantasy dari ketiga referensi visual (air terjun berkabut, pantulan air real-time dengan riak konsentris, dan halaman kuil gotik-feudal berlentera hangat) dengan mekanik MMORPG penuh: **pergantian karakter Samurai & Kesatria**, **equipment armor/senjata lepas-pasang secara visual**, **kuda pendamping yang bisa dinaiki dan diturunkan**, **backpack & loot**, serta **equipment skill loadout**.

---

## 1. Analisis Referensi Visual & Arah Desain

````carousel
![Referensi 1: Air terjun ASCII berlapis kabut, batu basah, lumut hijau, dan kuda berpelana merah di kolam dangkal](C:/Users/ibust/.gemini/antigravity/brain/3444fe62-4110-4ffe-8d1a-1430b1f5e675/.user_uploaded/media_1795508956264_cd9b9c42.jpg)
<!-- slide -->
![Referensi 2: Karakter berdiri di tepi air gelap dengan pantulan terbalik real-time, riak konsentris, rumput bergoyang, dan nameplate](C:/Users/ibust/.gemini/antigravity/brain/3444fe62-4110-4ffe-8d1a-1430b1f5e675/.user_uploaded/media_1795508975147_2dd188d0.jpg)
<!-- slide -->
![Referensi 3: Kamera oblik/isometrik 3D ke ASCII, aula batu gelap dengan jendela amber menyala, pagar besi, pohon sage, dan ronin bertopi kasa](C:/Users/ibust/.gemini/antigravity/brain/3444fe62-4110-4ffe-8d1a-1430b1f5e675/.user_uploaded/media_1795508996519_d3653596.jpg)
````

### Mengapa Visual Referensi Terlihat Hidup & Volumetrik?
Ketiga referensi **bukan** sekadar grid teks 2D statis (`<pre>`), melainkan **dunia 3D real-time dengan pencahayaan dinamis, partikel, dan pantulan planar yang dikonversi setiap frame menjadi karakter ASCII berwarna melalui GPU Post-Processing Shader**.

### Arah Desain & Identitas Visual
- **Design Read**: Aplikasi game web MMORPG Full-ASCII layar penuh untuk pemain RPG dan penggemar estetika retro-modern, bergaya dark-fantasy terminal gotik-feudal, dial **ENERGY 3 / RHYTHM 2 / MOTION 3**.
- **Palet Warna Inti (diambil langsung dari 3 referensi)**:
  - **Obsidian Void (Latar utama)**: `#05070b` dan `#0b1018` (alasan: memberi kontras maksimal agar karakter ASCII bercahaya dan pantulan air gelap terbaca tajam).
  - **Mist Slate & Silver (Batu, baja, teks UI)**: `#8fa3b8` hingga `#e4ecf5` (kontras WCAG AA > 10:1 untuk keterbacaan HUD).
  - **Deep Moss & Sage (Rumput, lumut air terjun, tajuk pohon)**: `#264a2b`, `#4b8048`, `#7fb8a8`.
  - **Lantern Amber (Aksen tunggal utama UI & jendela kuil)**: `#e8a84a` / `#ffd27d` (hanya dipakai pada fokus aktif, slot terpilih, lentera, dan highlight penting).
  - **Lacquer Crimson (Semantik HP, armor samurai, pelana kuda, ancaman musuh)**: `#c94a4a`.
- **Tipografi**: `IBM Plex Mono` / monospace sistem (alasan fungsional: seluruh dunia dan frame HUD `┌──┐` membutuhkan metrik lebar karakter tetap agar kolom stat dan bingkai ASCII sejajar sempurna).

---

## 2. Arsitektur Teknis & Rendering Pipeline Full-ASCII (60 FPS)

### Tech Stack
- **Build & Bahasa**: Vite + TypeScript (ketat, modular, build cepat).
- **3D & Shader Engine**: Three.js (WebGL2) + Custom GLSL Shaders.
- **UI / HUD Overlay**: React 19 + CSS modular bertema bingkai ASCII box-drawing (untuk Backpack, Paperdoll, Skill Loadout, Combat Log, Tooltip, dan Modal Pengaturan yang aksesibel via keyboard).
- **Audio**: Web Audio API Prosedural (tanpa file eksternal berat: deru air terjun berbasis spatial distance, derap tapak kuda, langkah di air/rumput, tebasan katana/pedang, dan efek skill).

### Diagram Pipeline Rendering (5-Pass GPU)

```mermaid
flowchart TD
    A["3D World State (Karakter + Armor Modular, Kuda, Air Terjun, Rumput, Kuil, Musuh, Skill VFX)"] --> B["Pass 1: Planar Water Reflection FBO (Kamera Cermin Y=0 + Oblique Clip)"]
    A --> C["Pass 2: Main 3D Scene FBO (Air membaca Reflection FBO + Distorsi Gelombang + Buffer Riak Konsentris)"]
    B --> C
    C --> D["Pass 3: Subtle Bloom FBO (Ekstrak kilau kabut air terjun, jendela amber, api & petir skill)"]
    C --> E["Pass 4: Full-Screen GLSL Edge-Aware ASCII Shader (Mapping Luminansi + Gradien Sobel ke Glyph Atlas)"]
    D --> E
    E --> F["Pass 5: Crisp Screen-Space Overlay (Nameplate 'Senje', Enemy HP Bar, Floating Damage, ASCII HUD)"]
```

### Cara Kerja Shader Full-ASCII (Rahasia Tampilan Referensi)
1. **Procedural High-DPI Glyph Atlas**: Saat startup, aplikasi membangkitkan tekstur atlas karakter monospace tajam berisi:
   - Ramp luminansi padat: `` .',:-~=+*^;icovxzrsnuwqpbdm0OQ8#%@ `` (menghasilkan tekstur huruf organik `o`, `c`, `p`, `q`, `d`, `b`, `e` pada tebing batu seperti Referensi 1 & 2).
   - Glyph arah tepi (Edge-Oriented): `|`, `/`, `\`, `-`, `(`, `)`.
2. **Deteksi Arah Tepi (Sobel Gradient) per Sel Karakter**:
   - Garis vertikal kuat (aliran air terjun & hujan) otomatis memilih `|`, `:`, `!`, `i`.
   - Garis diagonal (atap genteng Referensi 3, helai rumput miring Referensi 2, tebasan pedang) otomatis memilih `/` dan `\`.
   - Gelombang dan riak air horizontal otomatis memilih `-`, `=`, `~`, `_`, `(`, `)`.
3. **Real-Time Water Reflection & Ripple Ring Buffer**:
   - Permukaan danau menggunakan RenderTarget cermin vertikal yang didistorsi gelombang sinus `sin(z * freq + time)` dan diredam gelap seiring jarak.
   - Uniform array hingga **24 riak aktif** `(posX, posZ, startTime, intensity)` yang dipicu tiap langkah kaki pemain, tapak kuda, tetesan air terjun, dan ledakan skill. Shader air menggambar cincin riak melingkar yang mengembang di sekitar kaki karakter persis seperti Referensi 2.
4. **Instanced Interactive Grass**:
   - Ribuan helai rumput 3D (`InstancedMesh`) dengan vertex shader tiupan angin dan **interaksi fisik** (rumput melengkung menjauh saat karakter atau kuda melintas di atasnya).

---

## 3. Peta Dunia Open-World Terpadu (4 Zona Seamless)

Keempat zona menyatu dalam satu peta terbuka tanpa layar loading:

| Zona | Lokasi | Elemen Visual & Gameplay |
|---|---|---|
| **1. Waterfall Gorge & Plunge Pool** *(Referensi 1)* | Barat Laut | Tebing batu basah bertingkat, lumut hijau menggantung, air terjun multi-lapis berpartikel jatuh, kabut putih berkilau di kolam dangkal tempat kuda bisa melangkah dengan cipratan air, serta kolam riak bercahaya. |
| **2. Moonlit Mirror Lake & Reed Meadow** *(Referensi 2)* | Tengah & Selatan | Danau cermin obsidian luas dengan pantulan real-time karakter, kuda, pohon, lentera, dan efek skill; padang rumput hijau bergoyang di tepi pantai; batu sungai terendam; jembatan kayu rendah. |
| **3. Obsidian Sanctuary Courtyard** *(Referensi 3)* | Timur Laut | Halaman berbatu teras tinggi, aula batu beratap miring dengan jendela lengkung amber menyala hangat, pagar besi tempa berlentera, pohon sage-turquoise besar, **Shrine Pergantian Kelas**, dan **Dummy Latihan**. |
| **4. Cursed Pine Grounds** | Timur & Tenggara | Area berburu MMORPG berisi musuh dengan AI patroli & aggro: *Cursed Ashigaru*, *Shadow Ronin*, *Hollow Knight*, dan mini-boss *Waterfall Oni* yang menjatuhkan equipment langka & skill scroll ke tanah. |

---

## 4. Sistem Dual-Class (Samurai & Kesatria) + Armor Modular Lepas-Pasang

Pemain dapat **berganti karakter antara Samurai dan Kesatria kapan saja** melalui tombol HUD `[C]` (atau di Sanctuary Shrine). Setiap karakter memiliki rig 3D modular ber-sendi (pelvis, torso, kepala, lengan, tungkai, punggung, tangan kanan/kiri) sehingga **melepas atau memasang item langsung mengubah bentuk 3D dan siluet ASCII secara real-time**.

### 9 Slot Equipment (Lepas-Pasang Visual + Stat)

| Slot | Contoh Gear **Samurai** | Contoh Gear **Kesatria (Knight)** | Efek Visual 3D-ASCII |
|---|---|---|---|
| **1. Head** | *Kuwa-gata Kabuto* (helm bertanduk emas), *Ronin Kasa* (topi lebar seperti Ref 3), *Hachimaki* | *Gothic Great Helm* (berjambul), *Visored Sallet*, *Iron Circlet* | Mengubah siluet kepala & kilau helm secara langsung |
| **2. Chest** | *Crimson O-Yoroi* (zirah merah lak), *Shadow Kosode* | *Gothic Plate Cuirass* (baja perak), *Chainmail Hauberk* | Mengubah ketebalan torso, tekstur pelat, dan warna utama |
| **3. Shoulders** | *Layered Sode* (pelat bahu persegi berlapis) | *Fluted Steel Pauldrons* (bahu baja lengkung lebar) | Menambah lebar bahu dan siluet tempur |
| **4. Hands** | *Iron Kote* (pelindung lengan samurai) | *Steel Gauntlets* | Warna dan ketebalan lengan bawah |
| **5. Legs** | *Suneate & Hakama* | *Plate Greaves & Sabatons* | Pelindung kaki dan siluet langkah |
| **6. Back / Cloak** | *Sashimono War Banner* (panji punggung berkibar) / *Jinbaori* | *Heraldic Crimson/Indigo Cape* (jubah berkibar dinamis) | Berkibar mengikuti kecepatan gerak dan saat berkuda |
| **7. Main Hand** | *Muramasa Katana*, *Moonlit Odachi* (pedang panjang) | *Sunsteel Longsword*, *Vanguard Claymore* | Panjang bilah, posisi genggaman, dan warna jejak tebasan |
| **8. Off Hand** | *Wakizashi* (bilah pendek di pinggang/tangan) | *Heraldic Kite Shield* / *Obsidian Tower Shield* | Perisai tampak terpasang di lengan kiri & dipakai menangkis |
| **9. Mount Gear** | *Crimson Kura & Bamen* (zirah wajah & pelana kuda samurai) | *Knight Steel Barding & Caparison* (kain & baja kuda kesatria) | Mengubah tampilan kuda pendamping secara langsung |

> Jika semua slot armor dilepas, karakter tampil mengenakan pakaian dasar (*under-tunic*) tanpa helm/perisai/jubah, membuktikan sistem lepas-pasang bekerja menyeluruh.

---

## 5. Sistem Kuda Pendamping (Naik-Turun & AI Pendamping)

- **Dua Kuda Unik Sesuai Kelas**:
  - **Samurai**: *Shirokaze* (kuda perang putih-perak dengan pelana lak merah & rumbai sutra, terinspirasi Referensi 1).
  - **Kesatria**: *Valiant Destrier* (kuda perang besar bertubuh kokoh dengan *chamfron* baja kepala & jubah kuda heraldik).
- **Mekanik Interaksi**:
  - **Selalu Hadir di Dunia**: Saat turun (`F`), kuda tidak lenyap. Kuda menjadi entitas pendamping hidup di sekitar pemain (mengikuti dalam jarak aman, berhenti minum/berdiri di dekat air terjun, menggerakkan kepala & ekor, serta memunculkan pantulan air dan riak tapak kaki sendiri).
  - **Naik / Turun Kuda (`F`)**: Jika dekat kuda, tekan `F` untuk naik ke pelana (kecepatan gerak meningkat ~1.85x, animasi trotting & galloping penuh dengan partikel percikan air/debu). Tekan `F` lagi untuk turun di samping kuda.
  - **Panggil Kuda (`H` - Whistle)**: Jika kuda tertinggal jauh, tekan `H` untuk memanggil kuda berlari kencang menghampiri pemain.
  - **Mounted Combat**: Saat menunggang kuda, serangan dasar dan skill tertentu beradaptasi menjadi tebasan berkuda / *cavalry charge*.

---

## 6. Sistem Backpack, Loot & Equipment Skill Loadout

### A. Backpack & Loot (`B` / `I`)
- **Grid Backpack (32 Slot)** dengan filter kategori: `All`, `Weapon`, `Armor`, `Mount`, `Skill Tome`, `Consumable`.
- **Perbandingan Stat (Tooltip)**: Menampilkan preview ikon ASCII, tingkat kelangkaan (*Common, Uncommon, Rare, Epic, Legendary*), selisih stat vs item yang sedang terpasang (`+18 ATK`, `+12 DEF`, `+40 HP`), serta tombol `Equip`, `Unequip`, atau `Use`.
- **Real Loot Drop (`E`)**: Mengalahkan musuh menjatuhkan peti/orb loot berkilau di dunia 3D-ASCII yang dapat diambil ke Backpack untuk mendapatkan armor baru, pedang/katana, barding kuda, ramuan HP/Ki, dan Skill Tome.

### B. Equipment Skill Loadout (`K` + Hotbar `1`–`5`)
Pemain dapat membuka **Skill Book (`K`)** untuk memasang, menukar, atau melepas skill ke **5 Slot Skill Aktif (`1`–`5`)** sesuai gaya bertarung:

**Pool Skill Samurai (6 Skill, pasang 5 ke Hotbar):**
1. **Iaido Flash**: Dash kilat ke depan meninggalkan bayangan ASCII putih-emas & menebas musuh di jalur.
2. **Blossom Tempest**: Putaran katana 360 derajat memicu badai kelopak ASCII merah muda + knockback.
3. **Dragon Ember Wave**: Gelombang api katana menyusur tanah (menerangi permukaan sekitar & terpantul di air).
4. **Thunder Piercer**: Petir vertikal ASCII cyan-putih menyambar area target dengan stun singkat.
5. **Water Mirror Parry**: Kuda-kuda defensif dilingkupi cincin riak air biru-perak; menahan serangan & membalas critical.
6. **Crescent Cavalry**: Tebasan sabit lebar dengan bonus damage besar saat berkuda.

**Pool Skill Kesatria / Knight (6 Skill, pasang 5 ke Hotbar):**
1. **Vanguard Cleave**: Tebasan pedang berat melengkung dengan gelombang kejut baja.
2. **Aegis Shield Charge**: Terjang perisai (atau serbuan kuda perang) menghantam musuh dengan efek stun & riak kejut.
3. **Consecrated Ground**: Menancapkan pedang membentuk lingkaran rune emas di tanah yang memulihkan HP & membakar musuh.
4. **Judgement Pillar**: Pilar cahaya amber-emas jatuh dari langit ke posisi target.
5. **Whirlwind Bulwark**: Pusaran tebasan baja berkelanjutan di sekitar Kesatria.
6. **Oath of Iron**: Buff pertahanan & serangan sementara dengan aura glyph emas di sekeliling karakter dan kuda.

---

## 7. Struktur Proyek & Tahapan Implementasi

```text
MMORPG ASCII/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles/
    │   └── ascii-hud.css          # Bingkai box-drawing ASCII, kontras WCAG AA, responsif
    ├── engine/
    │   ├── GameEngine.ts          # Loop 60 FPS, manajemen kamera, input, sinkronisasi state
    │   ├── AsciiGlyphAtlas.ts     # Generator tekstur atlas glyph monospace + edge glyphs
    │   ├── AsciiPostShader.ts     # GLSL Full-Screen Edge-Aware ASCII + Bloom composite
    │   ├── WaterReflection.ts     # Planar reflection FBO + shader gelombang + 24 ripple buffer
    │   └── SoundEngine.ts         # Web Audio procedural SFX (waterfall, hooves, sword, skills)
    ├── world/
    │   ├── WorldBuilder.ts        # Peta terpadu 4 zona + heightmap + collision
    │   ├── WaterfallSystem.ts     # Tebing basah, lumut, tirai air terjun, partikel kabut & busa
    │   ├── GrassField.ts          # Instanced grass blades + wind + player/horse bend shader
    │   └── SanctuaryZone.ts       # Aula batu gelap, jendela amber, pagar lentera, pohon sage
    ├── entities/
    │   ├── CharacterRig.ts        # Rig 3D artikulasi modular (Samurai & Knight) + 9 slot mesh
    │   ├── HorseRig.ts            # Rig 3D kuda artikulasi + barding modular + AI follow/mount
    │   ├── EnemyManager.ts        # AI musuh, patroli, aggro, telegraphed attacks, boss Oni
    │   ├── SkillVfxSystem.ts      # Efek visual 3D-ASCII + dynamic PointLight tiap skill
    │   └── LootSystem.ts          # Drop loot di dunia + interaksi pickup
    ├── data/
    │   ├── items.ts               # Katalog lengkap armor, senjata, barding, potion, skill tome
    │   ├── skills.ts              # Definisi 12 skill (6 Samurai, 6 Knight) + cooldown & efek
    │   └── classes.ts             # Base stats & loadout awal Samurai & Kesatria
    ├── state/
    │   └── gameStore.ts           # Store state reaktif (kelas, equipment, backpack, skill bar, log)
    └── ui/
        ├── HudOverlay.tsx         # Status bar HP/MP/XP, target frame, hotbar 1-5, minimap ASCII
        ├── BackpackModal.tsx      # Paperdoll 9 slot lepas-pasang + Grid Backpack + Tooltip
        ├── SkillBookModal.tsx     # Panel Equipment Skill (assign/swap ke slot 1-5)
        ├── WorldLabels.tsx        # Proyeksi nameplate karakter, musuh, & floating damage
        └── SettingsModal.tsx      # Pengaturan densitas ASCII, palet, audio, & panduan kontrol
```

### Tahapan Eksekusi
1. **Tahap 1 (Pondasi Engine & ASCII Shader)**: Setup Vite + React + TypeScript + Three.js, bangun `AsciiGlyphAtlas` dan `AsciiPostShader` (edge-aware + bloom), pastikan WebGL2 fallback & loading screen berjalan rapi.
2. **Tahap 2 (Dunia 3D Referensi: Air Terjun, Danau Refleksi, Rumput, & Kuil)**: Implementasi `WorldBuilder`, `WaterReflection` (planar reflection + 24 ripple ring buffer), `WaterfallSystem`, `GrassField` (interaktif), dan `SanctuaryZone`.
3. **Tahap 3 (Rig Karakter Modular Samurai/Kesatria & Sistem Kuda)**: Bangun `CharacterRig` dengan 9 slot mesh lepas-pasang visual untuk kedua kelas, `HorseRig` dengan animasi jalan/lari/idle, AI mengikuti, panggilan `H`, dan naik-turun `F`.
4. **Tahap 4 (Sistem MMORPG: Backpack, Equipment, Skill Loadout, & Pertarungan)**: Integrasikan katalog item, equip/unequip real-time, 12 skill aktif yang bisa di-slot ke `1`–`5`, musuh AI + mini-boss, sistem loot drop, XP/leveling, dan audio prosedural.
5. **Tahap 5 (HUD Full-ASCII & Polish)**: Bangun antarmuka bingkai ASCII (Status, Hotbar, Minimap, Paperdoll + Backpack, Skill Book, Combat Log, Settings) dengan dukungan keyboard penuh (`WASD`, `1-5`, `F`, `H`, `C`, `B`, `K`, `Tab`, `Esc`) serta layout responsif untuk layar kecil/mobile.
6. **Tahap 6 (Verifikasi End-to-End)**: Build produksi, jalankan dev server, dan uji seluruh fitur visual serta interaksi.

---

## 8. Rencana Verifikasi

Setelah seluruh kode selesai dibangun, verifikasi berikut akan dijalankan:
1. **Build & Type Check**: `npm run build` dan `tsc --noEmit` harus lulus tanpa error.
2. **Verifikasi Visual & Rendering**:
   - Memastikan tampilan 100% Full-ASCII dengan densitas & estetika sesuai 3 referensi (air terjun berkabut + batu basah, pantulan air terbalik + riak melingkar saat karakter/kuda bergerak, halaman kuil berlentera amber + rumput bergoyang).
3. **Verifikasi Fungsionalitas MMORPG (Uji Tiap Kontrol)**:
   - Pergantian kelas **Samurai <-> Kesatria** mengubah model karakter, equipment aktif, skill bar, dan kuda pendamping.
   - **Lepas-pasang seluruh 9 slot equipment** di Paperdoll/Backpack langsung mengubah tampilan 3D-ASCII karakter & kuda serta memperbarui stat (`ATK/DEF/HP/SPD`).
   - **Naik (`F`), tunggangi, lari, bertarung di atas kuda, turun (`F`), dan panggil kuda (`H`)** bekerja mulus.
   - **Swap Skill di Skill Book (`K`)** memperbarui slot `1`–`5` dan eksekusi tiap skill menampilkan VFX, cooldown, damage ke musuh, serta pantulannya di air.
   - **Loot drop (`E`)** masuk ke Backpack dan bisa langsung dipakai.
   - **Aksesibilitas & Responsivitas**: Navigasi keyboard (`Tab`, `Enter`, `Escape`), kontras warna WCAG AA, tanpa tombol mati, dan tanpa horizontal overflow pada ukuran layar mobile.
