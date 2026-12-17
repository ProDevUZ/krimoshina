# ONBEAT 2.0 · Pink Rush

Koreya bozori uchun koreys tilidagi K-pop do‘koni. Xaridor albom yoki boshqa mahsulotni tanlaydi va ro‘yxatdan o‘tmasdan buyurtma qoldiradi. Operator uni admin panelida ko‘rib, mijoz bilan bog‘lanadi. Yetkazish narxi alohida kelishiladi. Sayt pul yechmaydi va karta rekvizitlarini so‘ramaydi.

## Ko‘rib chiqish

**Tezkor demo.** Alohida berilgan `ONBEAT.html` faylini brauzerda oching. Pastdagi **관리자** havolasi orqali kirish mumkin. Faqat demoda login `admin`, parol `onbeat-demo`. Buyurtma va tahrirlar shu brauzerda saqlanadi. Brauzer doimiy xotirani cheklasa, yangilashdan keyin ular yo‘qolishi mumkin. Faqat sinov ma’lumotlaridan foydalaning.

**Lokal server.** Node.js 24.12+ bilan tayyor ZIP ichidagi `krimoshina` papkasidan ishga tushiring. Arxivdagi `dist` mijoz qismi oldindan yig‘ilgan.

```sh
npm start
```

[Do‘kon](http://127.0.0.1:4173/) va [admin](http://127.0.0.1:4173/admin). Login odatda `admin`. `ADMIN_PASSWORD` berilmagan bo‘lsa, server ishga tushganida terminalga tasodifiy parol chiqaradi. Qayta ishga tushirilganda parol va sessiyalar yangilanadi. Parolni repozitoriyga yozmang. `ADMIN_USER`, `PORT` va `ONBEAT_DATA_DIR` ixtiyoriy. SQLite fayli sukut bo‘yicha `data/store.sqlite` manzilida yaratiladi. Shu bazada rasmlar, katalog va buyurtmalar saqlanadi. Unda shaxsiy ma’lumotlar bo‘lishi mumkin. Lokal server faqat shu kompyuterdagi ulanishlarni qabul qiladi.

## Admin panel

[Admin panel](http://localhost:4173/admin) do‘kon bilan bir xil koreyscha interfeysdan foydalanadi. Har bir ichki sahifa uchun alohida manzil bor. Lokal operator sessiyasi 8 soat amal qiladi.

| Bo‘lim | Vazifalar |
| --- | --- |
| [대시보드](http://localhost:4173/admin/dashboard) | Yangi buyurtmalar, oxirgi 7 kunlik savdo, kunlik grafiklar, sotuv holati, toifalar va vitrina. Sonlarni bosib tegishli ro‘yxatni ochish mumkin. |
| [주문 관리](http://localhost:4173/admin/orders) | Sana, holat, jo‘natma va matn bo‘yicha izlash, saralash, CSV, jo‘natma raqami, tashuvchi va ichki izoh. **변경 이력** umumiy o‘zgarishlar tarixini ochadi. Xaridor buyurtma bergan paytdagi narx, versiya va rasm saqlanadi. |
| [상품 관리](http://localhost:4173/admin/products) | Mahsulot yaratish, o‘zgartirish, o‘chirish, rasm yuklash va versiyalarga muqova biriktirish. Filtr natijalaridan 100 tagacha mahsulotning narxi, toifasi, ko‘rinishi va sotuv holatini birga o‘zgartirish mumkin. CSV joriy filtrga mos barcha sahifalarni qamrab oladi. |
| [카테고리](http://localhost:4173/admin/categories) | Toifa qo‘shish, nomini va tartibini o‘zgartirish, bo‘sh toifani o‘chirish. Kamida bitta toifa qoladi. |
| [배너 관리](http://localhost:4173/admin/banners) | 12 tagacha banner, har mahsulot uchun bittadan. Sarlavha, qo‘shimcha matn, desktop va mobil rasmlar, ko‘rinish va tartibni boshqarish. Rasm berilmasa, mavjud banner yoki mahsulot muqovasi ishlatiladi. |
| [고객 내역](http://localhost:4173/admin/customers) | Ro‘yxatdan o‘tmasdan yuborilgan buyurtmalar telefon raqami bo‘yicha guruhlanadi. Bir raqamdan bir necha kishi foydalanishi mumkin. |
| [판매 분석](http://localhost:4173/admin/reports) | Bugun, oxirgi 7, 30, 90 kun yoki 366 kungacha ixtiyoriy oraliq. Oldingi davr bilan solishtirish, o‘rtacha buyurtma, takroriy xaridlar, kunlik savdo va reytinglar uchun CSV. Hisob Koreya vaqti bo‘yicha buyurtma berilgan kunga bog‘liq. Summaga faqat 처리 완료 holatidagi buyurtmalar kiradi. |
| [스토어 설정](http://localhost:4173/admin/display) | Yuqori e’lon va yetkazish matni, vitrina ko‘rinishi, New Drops boshiga 10 tagacha mahsulot joylash. |

**Qoldiq.** Mahsulotda **재고 수량** maydoni bo‘sh bo‘lsa, miqdor cheklanmaydi. Son berilsa, barcha versiyalar bitta zaxiradan foydalanadi. Buyurtma qabul qilinganda miqdor kamayadi, nolga yetganda mahsulot sotuvdan va bannerlardan chiqadi. Bekor qilish avval hisobdan chiqarilgan qoldiqni qaytaradi. Bekor qilingan buyurtmani qayta ochishda zaxira tekshiriladi. **구매 가능** orqali sotuvni qo‘lda ham to‘xtatish mumkin.

**Buyurtmalar.** Bosh sahifa, buyurtmalar ro‘yxati, mijozlar va hisobotlar oynasi faol bo‘lganda ma’lumotlar 90 soniyada va oynaga qaytilganda yangilanadi. Har bir buyurtma tarixida qabul qilingan vaqt, holat almashishi hamda qaysi maydonlar o‘zgargani ko‘rsatiladi. Yangilanishdan avvalgi o‘zgarishlar tiklanmaydi. Tashuvchi, jo‘natma raqami va ichki izoh tashqi xizmatlarga yuborilmaydi.

**Hisobotlar.** Savdo ko‘rsatkichlari yetkazish xarajatisiz hisoblanadi. Reytinglar mahsulot, artist, versiya va joriy toifa bo‘yicha guruhlanadi. Takroriy xaridor bir davrda bitta telefon raqamiga kamida ikkita yakunlangan buyurtma bergan mijozdir. Hisobotlar buyurtma ma’lumotlaridan hisoblanadi.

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

Loyiha ONBEAT-Sites.zip arxivi asosida ishlab chiqilgan. Joriy kod [ProDevUZ/krimoshina](https://github.com/ProDevUZ/krimoshina/tree/main) repozitoriysining `main` branchida saqlanadi.

| Qism | Asl nusxa | Yangi versiya |
| --- | --- | --- |
| Interfeys | React, TypeScript va alohida yig‘ilgan brauzer JS fayllari | React 19, qat’iy TypeScript, Vite, talab bo‘yicha yuklanadigan admin paneli |
| Bosh sahifa | Uchta banner va to‘rt ustunli vitrina | Albom muqovasi uslubidagi to‘rtta banner, Pink Rush uchun alohida mobil surat, Web Audio bilan instrumental namuna, kategoriya filtri |
| Buyurtma | Cloudflare Worker, D1, R2 | Oldingi D1 yozuvlarini o‘qiydigan Worker hamda alohida Node.js va SQLite serveri |
| Ko‘rib chiqish | Statik ekranlar yoki server | Oflayn HTML ichida xaridor va admin bir xil mahalliy ma’lumot bilan ishlaydi |

Eski sakkizta mahsulotning ID, narx, variant, holat va dastlabki rasmlari saqlandi. Yangi rasmlar galereyaga qo‘shildi. Yangi bazada LUNÉA guruhining “Pink Rush” nomli namunaviy albomi 24 800 vonga qo‘shiladi. Uydirma relizlar, fotosuratlar va Web Audio orqali yaratiladigan qisqa musiqalar taqdimot uchun. Avvaldan mavjud D1 katalogining ustiga demo yozilmaydi. Katalogni boshlang‘ich to‘ldirish uchun `server/seed.json`, dastlabki banner ro‘yxati uchun `src/display.ts` ishlatiladi.

## Buyurtmani sinash

1. **전체 상품** ichida Blue Hour 미니 3집 albomini tanlang. **구름 버전** variantini belgilang va sonini 2 ga oshiring.
2. **장바구니 담기** orqali savatchaga qo‘shing. Jami 45 600 von chiqishi kerak.
3. **주문서 작성** orqali ism, telefon va manzilni to‘ldiring. Izoh ixtiyoriy. **주문 접수하기** tasdiqdan so‘ng OB- bilan boshlanadigan raqam beradi.
4. **관리자** orqali **주문 관리** bo‘limiga kiring. Raqam, variant va summani solishtiring. Holatni o‘zgartirib saqlang.
5. **상품 관리** orqali mahsulotning narxi, variantlari, rasmlari yoki sotuv holatini yangilang. **카테고리** bo‘limida kategoriya qo‘shish va tartibni almashtirish mumkin.

## Cloudflare Workers orqali ishlayotgan do‘kon

[ONBEAT](https://onbeat.oybekbakhodirov4.workers.dev/) · [Katalog](https://onbeat.oybekbakhodirov4.workers.dev/catalog) · [Admin](https://onbeat.oybekbakhodirov4.workers.dev/admin)

`wrangler.jsonc` faylida `onbeat` Worker, `onbeat-db` D1 bazasi va `onbeat-media` R2 Standard ombori bog‘langan. Cloudflare uchun `worker/cloudflare.js` ishlaydi. Frontend va boshlang‘ich katalog rasmlari `dist-cloudflare/` orqali tarqatiladi. Admin yuklagan rasmlar yopiq R2 omboriga yoziladi. Worker do‘konda ko‘rinmaydigan rasmlarni faqat administrator sessiyasi bilan qaytaradi. Birinchi ishga tushishda bo‘sh baza 100 ta mahsulot va 10 ta toifa bilan to‘ldiriladi. Keyingi deploylar D1 katalogidagi tahrirlarni saqlaydi.

### GitHub orqali avtomatik deploy

`main` branchiga push qilinganda yoki pull request shu branchga birlashtirilganda [GitHub Actions](https://github.com/ProDevUZ/krimoshina/actions/workflows/deploy.yml) ishga tushadi. Boshqa branchlarga push qilish jonli saytni o‘zgartirmaydi.

1. Node.js 24 muhitida `npm ci` kutubxonalarni o‘rnatadi. `npm run ci:cloudflare` testlarni bajaradi, TypeScript kodini tekshiradi va saytni yig‘adi.
2. Tekshiruvlar o‘tsa va commit hali ham `main`ning so‘nggi versiyasi bo‘lsa, Wrangler mavjud `onbeat` Worker’ini yangilaydi.
3. `scripts/verify-cloudflare.mjs` bosh sahifadagi `X-Onbeat-Commit` sarlavhasini, katalog API javobini va sessiyasiz buyurtmalar ro‘yxati yopiq ekanini tekshiradi. Deploydan keyingi tekshiruv xatosi avtomatik ravishda oldingi versiyani tiklamaydi.

GitHub’dagi `production` muhiti faqat `main` uchun ochiq. `CLOUDFLARE_ACCOUNT_ID` va `CLOUDFLARE_API_TOKEN` shu muhitning Actions secrets bo‘limida saqlanadi. Tokenni yangilashda Cloudflare’da `onbeat → Settings → Builds → API token for external CI/CD` orqali faqat shu Worker uchun `Individual Workers Editor` huquqini tanlang. Admin paroli va `ONBEAT_ADMIN_HASH` GitHub’ga yuborilmaydi.

### D1 migratsiyasi va qo‘lda deploy

Avtomatik deploy D1 migratsiyalarini bajarmaydi. Sxema o‘zgarsa, amaldagi versiya bilan mos migratsiyani unga bog‘liq kodni `main`ga yuborishdan avval qo‘llang. Zarurat tug‘ilganda qo‘lda deploy qilish uchun ham quyidagi buyruqlardan foydalanish mumkin. `--remote` jonli D1 bazasiga murojaat qiladi.

```sh
npm ci
npm test
npx wrangler login --scopes account:read user:read workers_scripts:write d1:write
npx wrangler d1 migrations apply onbeat-db --remote
# Faqat qo‘lda deploy kerak bo‘lsa
npm run deploy:cloudflare
npx wrangler logout
```

`npm run build:cloudflare` va `npx wrangler deploy --dry-run` fayllarni internetga chiqarmasdan tekshiradi. Qo‘lda yangilashdan so‘ng `/api/catalog`, `/catalog`, `/product/9` va `/admin` sahifalarini tekshiring. `/api/admin/orders` sessiyasiz 401 qaytarishi kerak.

### Kirish va saqlash

Cloudflare versiyasida login `admin`. Alohida 32 belgili tasodifiy parol ishlatiladi. Cloudflare faqat SHA-256 xeshini `ONBEAT_ADMIN_HASH` nomli Worker Secret sifatida saqlaydi. Sessiya 8 soat, cookie `Secure`, `HttpOnly` va `SameSite=Strict`. Login va buyurtma so‘rovlari uchun alohida tezlik cheklovi bor. Parolni yangilashda yangi 24 tasodifiy baytni base64url ko‘rinishida parol menejeriga saqlang. Parolning oxiriga yangi satr qo‘shmasdan hisoblangan 64 belgili kichik harfli SHA-256 hex qiymatini `npx wrangler secret put ONBEAT_ADMIN_HASH` so‘roviga kiriting. Xesh o‘zgarishi mavjud sessiyalarni bekor qiladi. Haqiqiy parol yoki xeshni Gitʼga joylamang.

Cloudflare Workers va D1 bepul tarifda. R2 bepul kvotasi boshqa loyihalar bilan bir hisobda bo‘linadi. [Hisob bo‘yicha kvotalar](https://developers.cloudflare.com/r2/pricing/) oshsa xarajat paydo bo‘lishi mumkin. Tashqi to‘lov va yetkazish integratsiyalari ulanmagan.

## Avvalgi Sites muhiti

`npm run build` mijoz qismini va `dist/server/index.js` Worker modulini yig‘adi. Avvalgi `.openai/hosting.json` identifikatori, `DB` D1, `BUCKET` R2 va `drizzle` sxemasi saqlandi. Sites muhitidagi admin ChatGPT foydalanuvchi identifikatori va alohida `ONBEAT_ADMIN_PASSWORD` maxfiy qiymatini talab qiladi. Parol 12–128 belgi. Oflayn demo paroli serverga kirish huquqini bermaydi.

Avtomatik testlar lokal HTTP so‘rovlari, SQLite, D1 va R2 sinov muhitlari, React komponentlari, hisobotlar va oflayn buyurtmalarni tekshiradi. Sites muhitida ChatGPT orqali kirish mustaqil Cloudflare deployidan alohida tekshiriladi.
