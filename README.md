# ONBEAT 2.0 · Pink Rush

Koreya bozori uchun koreys tilidagi K-pop do‘koni. Xaridor albom yoki boshqa mahsulotni tanlaydi va ro‘yxatdan o‘tmasdan buyurtma qoldiradi. Operator uni admin panelida ko‘rib, mijoz bilan bog‘lanadi. Yetkazish narxi alohida kelishiladi. Sayt pul yechmaydi va karta rekvizitlarini so‘ramaydi.

## Ko‘rib chiqish

**Tezkor demo.** Alohida berilgan `ONBEAT.html` faylini brauzerda oching. Pastdagi **관리자** havolasi orqali kirish mumkin. Faqat demoda login `admin`, parol `onbeat-demo`. Buyurtma va tahrirlar shu brauzerda saqlanadi. Brauzer doimiy xotirani cheklasa, yangilashdan keyin ular yo‘qolishi mumkin. Faqat sinov ma’lumotlaridan foydalaning.

**Lokal server.** Node.js 24.12+ bilan tayyor ZIP ichidagi `krimoshina` papkasidan ishga tushiring. Arxivdagi `dist` mijoz qismi oldindan yig‘ilgan.

```sh
npm start
```

[Do‘kon](http://127.0.0.1:4173/) va [admin](http://127.0.0.1:4173/admin). Login odatda `admin`. `ADMIN_PASSWORD` berilmagan bo‘lsa, server ishga tushganida terminalga tasodifiy parol chiqaradi. Qayta ishga tushirilganda parol va sessiyalar yangilanadi. Parolni repozitoriyga yozmang. `ADMIN_USER`, `PORT` va `ONBEAT_DATA_DIR` ixtiyoriy. SQLite fayli sukut bo‘yicha `data/store.sqlite` manzilida yaratiladi. Shu bazada rasmlar, katalog va buyurtmalar saqlanadi. Unda shaxsiy ma’lumotlar bo‘lishi mumkin. Lokal server faqat shu kompyuterdagi ulanishlarni qabul qiladi.

## Kodni yig‘ish

Git nusxasida yoki kod o‘zgarganda loyiha ildizida quyidagilarni bajaring.

```sh
npm ci
npm run build
npm test
npm run demo
npm start
```

Frontendni tezkor yangilash uchun `npm run dev:api` va boshqa terminalda `npm run dev` ni ishga tushiring. Vite API so‘rovlari va rasmlarni 4173-portga uzatadi. `npm run build:client` faqat mijoz qismini yig‘adi. `npm run demo` mustaqil HTML faylini `preview/ONBEAT.html` manziliga yaratadi.

## Tahlil va o‘zgarishlar

2026-yil 16-dekabrda GitHub’dagi ProDevUZ/krimoshina repozitoriysida branch yo‘q edi. Loyiha manbasi sifatida oldingi ONBEAT-Sites.zip arxivi olindi. Uning asl testlaridan 4 tasi o‘tdi. Lokal Git tarixida `archive/onbeat-sites` manbani, `redesign/pink-rush` yangi versiyani saqlaydi. ZIP faqat yangi versiya va uning yig‘ilgan mijoz qismini o‘z ichiga oladi.

| Qism | Asl nusxa | Yangi versiya |
| --- | --- | --- |
| Interfeys | React, TypeScript va alohida yig‘ilgan brauzer JS fayllari | React 19, qat’iy TypeScript, Vite, talab bo‘yicha yuklanadigan admin paneli |
| Bosh sahifa | Uchta banner va to‘rt ustunli vitrina | Albom muqovasi uslubidagi to‘rtta banner, Pink Rush uchun alohida mobil surat, Web Audio bilan instrumental namuna, kategoriya filtri |
| Buyurtma | Cloudflare Worker, D1, R2 | Oldingi D1 yozuvlarini o‘qiydigan Worker hamda alohida Node.js va SQLite serveri |
| Ko‘rib chiqish | Statik ekranlar yoki server | Oflayn HTML ichida xaridor va admin bir xil mahalliy ma’lumot bilan ishlaydi |

Eski sakkizta mahsulotning ID, narx, variant, holat va dastlabki rasmlari saqlandi. Yangi rasmlar galereyaga qo‘shildi. Yangi bazada LUNÉA guruhining “Pink Rush” nomli namunaviy albomi 24 800 vonga qo‘shiladi. Uydirma relizlar, fotosuratlar va Web Audio orqali yaratiladigan qisqa musiqalar taqdimot uchun. Avvaldan mavjud D1 katalogining ustiga demo yozilmaydi. Katalogni boshlang‘ich to‘ldirish uchun `server/seed.json`, banner tarkibi uchun `src/Showcase.tsx` ishlatiladi.

## Buyurtmani sinash

1. **전체 상품** ichida Blue Hour 미니 3집 albomini tanlang. **구름 버전** variantini belgilang va sonini 2 ga oshiring.
2. **장바구니 담기** orqali savatchaga qo‘shing. Jami 45 600 von chiqishi kerak.
3. **주문서 작성** orqali ism, telefon va manzilni to‘ldiring. Izoh ixtiyoriy. **주문 접수하기** tasdiqdan so‘ng OB- bilan boshlanadigan raqam beradi.
4. **관리자** orqali **주문 관리** bo‘limiga kiring. Raqam, variant va summani solishtiring. Holatni o‘zgartirib saqlang.
5. **상품 관리** orqali mahsulotning narxi, variantlari, rasmlari yoki sotuv holatini yangilang. **카테고리** bo‘limida kategoriya qo‘shish va tartibni almashtirish mumkin.

## Hosting va tekshiruv chegarasi

`npm run build` mijoz qismini va `dist/server/index.js` Worker modulini yig‘adi. Avvalgi `.openai/hosting.json` identifikatori, `DB` D1, `BUCKET` R2 va `drizzle` sxemasi saqlandi. Hostingdagi admin ChatGPT foydalanuvchi identifikatori va alohida `ONBEAT_ADMIN_PASSWORD` maxfiy qiymatini talab qiladi. Parol 12–128 belgi. Oflayn demo paroli serverga kirish huquqini bermaydi.

Testsiz qolgan joylar mavjud. 24 ta avtomatik test lokal HTTP so‘rovlarini xotiradagi oqimlar orqali, SQLite, D1 va R2 sinov muhitlari, React komponentlari va oflayn buyurtmalarni tekshiradi. Yakuniy brauzer tasviri, ovoz sifati, haqiqiy ChatGPT kirishi va jonli hostingni alohida tekshirish kerak. Tashqi to‘lov va logistika xizmatlari ulanmagan.
