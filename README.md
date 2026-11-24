# KAGE & IRON : Full-ASCII Action MMORPG

Game web MMORPG bergaya **Full-ASCII Real-Time 3D-to-ASCII Shader** dengan atmosfer dark-fantasy (air terjun kembar berkabut, refleksi air planar real-time dengan riak konsentris, rumput interaktif, kuil gotik-feudal berlentera amber, desa Pagoda Torii, reruntuhan kastil, dan altar boss).

## Fitur Utama
- **Full-ASCII GPU Post-Processing Pipeline (WebGL2 + GLSL)**: Mengonversi dunia 3D secara real-time ke karakter ASCII berwarna dengan deteksi kontur Sobel, tekstur prosedural, dan bloom kabut lembut.
- **Refleksi Air Planar & 32 Riak Konsentris**: Karakter, kuda, air terjun, pohon, lentera, dan VFX skill terpantul terbalik secara real-time di permukaan danau gelap.
- **3 Kelas Dapat Diganti Kapan Saja (`[C]`)**:
  - **Samurai** bersama kuda *Shirokaze*
  - **Kesatria (Knight)** bersama kuda *Valiant Destrier*
  - **Valkyrie (Kesatria Wanita)** bersama kuda *Aurelia*
- **9 Slot Equipment Lepas-Pasang Visual + Backpack + Paperdoll ASCII Hidup (`[B]`)**: Head, Chest, Shoulders, Hands, Legs, Back, Main Hand, Off Hand, dan Mount Gear.
- **Kuda Pendamping Hidup (`[F]` Naik/Turun, `[H]` Panggil)**: Mengikuti otomatis, membuat riak air, dan mendukung pertempuran berkuda.
- **21 Skill MMORPG Equippable (`[K]`, Hotbar `1`-`5`)**: 7 skill per kelas termasuk skill rahasia dari Skill Tome di Backpack.
- **6 Wilayah Open-World (`168x168m`)**: Twin Waterfall Gorge, Moonlit Mirror Lake & Cypress Isle, Obsidian Sanctuary Complex, Crimson Torii Village, Ruined Castle Grounds, dan Shogun's Basalt Sanctum.

## Menjalankan Proyek
```bash
npm install
npm run dev
```

Build produksi:
```bash
npm run build
```

## Lisensi
Proyek ini dilisensikan di bawah [MIT License](./LICENSE).
