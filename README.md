# ONBEAT · K-pop Store

Koreya bozori uchun koreys tilidagi K-pop do‘koni. Xaridor albom yoki boshqa mahsulotni tanlaydi va ro‘yxatdan o‘tmasdan buyurtma qoldiradi. Operator uni admin panelida ko‘rib, mijoz bilan bog‘lanadi. Yetkazish narxi alohida kelishiladi. Sayt pul yechmaydi va karta rekvizitlarini so‘ramaydi.

## Ko‘rib chiqish

**Tezkor demo.** Alohida berilgan `ONBEAT.html` faylini brauzerda oching. Pastdagi **관리자** havolasi orqali kirish mumkin. Faqat demoda login `admin`, parol `onbeat-demo`. Buyurtma va tahrirlar shu brauzerda saqlanadi. Brauzer doimiy xotirani cheklasa, yangilashdan keyin ular yo‘qolishi mumkin. Faqat sinov ma’lumotlaridan foydalaning.

**Lokal server.** Node.js 24.12+ bilan tayyor ZIP ichidagi `krimoshina` papkasidan ishga tushiring. Arxivdagi `dist` mijoz qismi oldindan yig‘ilgan.

```sh
npm start
```

[Do‘kon](http://127.0.0.1:4173/) va [admin](http://127.0.0.1:4173/admin). Login odatda `admin`. `ADMIN_PASSWORD` berilmagan bo‘lsa, server ishga tushganida terminalga tasodifiy parol chiqaradi. Qayta ishga tushirilganda parol va sessiyalar yangilanadi. Parolni repozitoriyga yozmang. `ADMIN_USER`, `PORT` va `ONBEAT_DATA_DIR` ixtiyoriy. SQLite fayli sukut bo‘yicha `data/store.sqlite` manzilida yaratiladi. Shu bazada rasmlar, katalog va buyurtmalar saqlanadi. Unda shaxsiy ma’lumotlar bo‘lishi mumkin. Lokal server faqat shu kompyuterdagi ulanishlarni qabul qiladi.

## Admin panel

[Admin panel](http://localhost:4173/admin) ingliz tilida ishlaydi. Har bir ichki sahifa uchun alohida manzil bor. Lokal operator sessiyasi 8 soat amal qiladi.

| Bo‘lim | Vazifalar |
| --- | --- |
| [Dashboard](http://localhost:4173/admin/dashboard) | Yangi buyurtmalar, oxirgi 7 kunlik savdo, kunlik grafiklar, sotuv holati, toifalar va vitrina. Sonlarni bosib tegishli ro‘yxatni ochish mumkin. |
| [Orders](http://localhost:4173/admin/orders) | Sana, holat, jo‘natma va matn bo‘yicha izlash, saralash, CSV, jo‘natma raqami, tashuvchi va ichki izoh. **Order history** umumiy o‘zgarishlar tarixini ochadi. Xaridor buyurtma bergan paytdagi narx, versiya va rasm saqlanadi. |
| [Products](http://localhost:4173/admin/products) | Mahsulot yaratish, o‘zgartirish, o‘chirish, rasm yuklash va versiyalarga muqova biriktirish. Filtr natijalaridan 100 tagacha mahsulotning narxi, toifasi, ko‘rinishi va sotuv holatini birga o‘zgartirish mumkin. CSV joriy filtrga mos barcha sahifalarni qamrab oladi. |
| [Categories](http://localhost:4173/admin/categories) | Toifa qo‘shish, nomini va tartibini o‘zgartirish, bo‘sh toifani o‘chirish. Kamida bitta toifa qoladi. |
| [Banners](http://localhost:4173/admin/banners) | 12 tagacha banner, har mahsulot uchun bittadan. Sarlavha, qo‘shimcha matn, desktop va mobil rasmlar, ko‘rinish va tartibni boshqarish. Rasm berilmasa, mavjud banner yoki mahsulot muqovasi ishlatiladi. |
| [Customers](http://localhost:4173/admin/customers) | Ro‘yxatdan o‘tmasdan yuborilgan buyurtmalar telefon raqami bo‘yicha guruhlanadi. Bir raqamdan bir necha kishi foydalanishi mumkin. |
| [Analytics](http://localhost:4173/admin/reports) | Bugun, oxirgi 7, 30, 90 kun yoki 366 kungacha ixtiyoriy oraliq. Oldingi davr bilan solishtirish, o‘rtacha buyurtma, takroriy xaridlar, kunlik savdo va reytinglar uchun CSV. Hisob Koreya vaqti bo‘yicha buyurtma berilgan kunga bog‘liq. Summaga faqat Completed holatidagi buyurtmalar kiradi. |
| [Store settings](http://localhost:4173/admin/display) | Yuqori e’lon va yetkazish matni, vitrina ko‘rinishi, New Drops boshiga 10 tagacha mahsulot joylash. |

**Qoldiq.** Mahsulotda **Stock** maydoni bo‘sh bo‘lsa, miqdor cheklanmaydi. Son berilsa, barcha versiyalar bitta zaxiradan foydalanadi. Buyurtma qabul qilinganda miqdor kamayadi, nolga yetganda mahsulot sotuvdan va bannerlardan chiqadi. Bekor qilish avval hisobdan chiqarilgan qoldiqni qaytaradi. Bekor qilingan buyurtmani qayta ochishda zaxira tekshiriladi. **Available** orqali sotuvni qo‘lda ham to‘xtatish mumkin.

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

## Katalog va manbalar

Bosh sahifadagi oltita guruh banneri uchun [surat manbalari va mahsulotlar](docs/hero-sources.json) ro‘yxati saqlangan. Admin → Banners bo‘limida ularning tartibi, sarlavhasi va ko‘rinishini o‘zgartirish mumkin. Yuklangan rasm standart surat o‘rniga chiqadi. Ikkala rasm maydoni bo‘shatilsa, guruh surati qaytadi. Guruh bannerlari har 7 soniyada almashadi. Qo‘lda slayd tanlash yoki klaviatura orqali bannerga o‘tish almashishni to‘xtatadi. Qurilmada harakatni kamaytirish sozlamasi yoqilgan bo‘lsa, karusel qo‘lda ishga tushiriladi.

[Manbalar ro‘yxati](server/sources.json) ONBEAT identifikatorini [Kpopalbums](https://www.kpopalbums.com/collections/album) relizi, rasm manzili, SHA-256 nazorat qiymati va olingan paytdagi USD narxi bilan bog‘laydi. 2026-12-18 katalogida 400 ta mahsulot, 437 ta alohida rasm bor. Bir relizning bir xil narxli muqovalari bitta mahsulot ichida tanlanadi. Umumiy surat berilgan versiyalar nomi bo‘yicha tanlanadi. Mahsulot kartasida nashr turi va reliz sanasi tahrirlanadi.

| Kategoriya | Demo | Hozir |
| --- | ---: | ---: |
| Albom | 30 | 120 |
| Fotokarta | 15 | 60 |
| Light stick | 8 | 32 |
| O‘yinchoq va brelok | 10 | 40 |
| Kiyim | 8 | 32 |
| Jurnal va fotokitob | 8 | 32 |
| Telefon aksessuari | 6 | 24 |
| Vinil | 5 | 20 |
| Season’s greetings | 5 | 20 |
| Fanboks va kit | 5 | 20 |

Birinchi narx hisobida manba narxi 1 500 KRW/USD ichki koeffitsiyent va 1,25 ustama koeffitsiyentiga ko‘paytiriladi. Natija 100 vongacha yuqoriga yaxlitlanadi. Narxlar keyin admin orqali boshqariladi. Yetkazish xarajati alohida. Manbadagi mavjudlik bir martalik kuzatuv boʻlib, do‘kon omborini aks ettirmaydi. Operator har bir so‘rovda mahsulot, variant, asl nusxaligi, yetkazish narxi va muddatini mijoz bilan tasdiqlaydi. Suratlar manba katalogidan olingan. Tijoriy foydalanish huquqlarini huquq egasi bilan aniqlashtirish kerak.

### Migratsiya

Yangi bazaga [joriy katalog](server/seed.json) yoziladi. Faqat [arxivdagi 100 ta mahsulot](server/archive/demo-100.json) bilan to‘liq mos, o‘zgartirilmagan demo avtomatik yangilanadi. D1 bazasida oldingi yozuv katalogning `id=-20261218` qatorida, SQLite’da `demo_backup_20261218` jadvalida saqlanadi. D1 yangilanishi va nusxa olish bitta tranzaksiyada bajariladi. Oldingi buyurtmalar o‘z narxi va suratini saqlaydi. Keyingi deploy admin tahrirlarini saqlaydi. Tiklash zarur bo‘lsa avval joriy katalog va buyurtmalarni zaxiralang, avtomatik migratsiyasiz versiyaga qayting va o‘zgarishlarni solishtiring.

## Buyurtma jarayoni

[Buyurtmaning BPMN 2.0 modeli](docs/order-cycle.bpmn) odatiy va xato yo‘llarini ko‘rsatadi. Mijoz ariza qoldiradi. To‘lov va tashuvchi bilan ishlash operator zimmasida.

| Joriy holat | Ruxsat etilgan keyingi holatlar | Hisob |
| --- | --- | --- |
| New | Confirmed, Cancelled | Qoldiq kiritilgan bo‘lsa zaxiraga olinadi |
| Confirmed | Completed, Cancelled | Operator mavjudlik va shartlarni kelishgan |
| Completed | Confirmed, Cancelled | Savdoga faqat shu holatdagi summa kiradi. Tuzatishda summa qayta hisoblanadi |
| Cancelled | New, Confirmed | Band qilingan qoldiq bir marta qaytadi. Qayta ochishda sotuv va versiya tekshiriladi |

Har bir holatda izoh va jo‘natma rekvizitlarini alohida o‘zgartirish mumkin. Yangi so‘rovdagi narx, tanlov, jami miqdor va takroriy kalit serverda tekshiriladi. Bir xil so‘rov qayta yuborilsa avvalgi chek qaytadi. Kalit bir xil, tarkib boshqa bo‘lsa yoki operator eskirgan tarix bilan saqlasa HTTP 409 qaytadi.

## Buyurtmani sinash

1. **MAXIDENT** albomini oching, **T-CRUSH 버전** ni tanlang va sonini 2 ga oshiring.
2. **장바구니 담기** orqali savatga qo‘shing. Dastlabki narxda 51 600 von chiqadi.
3. **주문서 작성** orqali test ma’lumotlarini kiriting. **주문 접수하기** bosilgach buyurtma raqami chiqadi.
4. Admin → Orders orqali raqam, rasm, versiya va summani tekshiring. **Confirmed** va keyin **Completed** holatlarini saqlang. Analytics’da summani tekshiring.
5. Sinov bazasida **Cancelled** ga o‘tkazing. Savdo summasi qayta hisoblanishi, buyurtma tarixi saqlanishi kerak.

## Cloudflare Workers orqali ishlayotgan do‘kon

[ONBEAT](https://onbeat.oybekbakhodirov4.workers.dev/) · [Katalog](https://onbeat.oybekbakhodirov4.workers.dev/catalog) · [Admin](https://onbeat.oybekbakhodirov4.workers.dev/admin)

`wrangler.jsonc` faylida `onbeat` Worker, `onbeat-db` D1 bazasi va `onbeat-media` R2 Standard ombori bog‘langan. Cloudflare uchun `worker/cloudflare.js` ishlaydi. Frontend va boshlang‘ich katalog rasmlari `dist-cloudflare/` orqali tarqatiladi. Admin yuklagan rasmlar yopiq R2 omboriga yoziladi. Worker do‘konda ko‘rinmaydigan rasmlarni faqat administrator sessiyasi bilan qaytaradi. Birinchi ishga tushishda bo‘sh baza 400 ta mahsulot va 10 ta toifa bilan to‘ldiriladi. Keyingi deploylar D1 katalogidagi tahrirlarni saqlaydi.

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

`npm run build:cloudflare` va `npx wrangler deploy --dry-run` fayllarni internetga chiqarmasdan tekshiradi. Qo‘lda yangilashdan so‘ng `/api/catalog`, `/catalog`, `/product/ka-7792071082239` va `/admin` sahifalarini tekshiring. `/api/admin/orders` sessiyasiz 401 qaytarishi kerak.

### Kirish va saqlash

Cloudflare versiyasida login `admin`. Alohida 32 belgili tasodifiy parol ishlatiladi. Cloudflare faqat SHA-256 xeshini `ONBEAT_ADMIN_HASH` nomli Worker Secret sifatida saqlaydi. Sessiya 8 soat, cookie `Secure`, `HttpOnly` va `SameSite=Strict`. Login va buyurtma so‘rovlari uchun alohida tezlik cheklovi bor. Parolni yangilashda yangi 24 tasodifiy baytni base64url ko‘rinishida parol menejeriga saqlang. Parolning oxiriga yangi satr qo‘shmasdan hisoblangan 64 belgili kichik harfli SHA-256 hex qiymatini `npx wrangler secret put ONBEAT_ADMIN_HASH` so‘roviga kiriting. Xesh o‘zgarishi mavjud sessiyalarni bekor qiladi. Haqiqiy parol yoki xeshni Gitʼga joylamang.

Cloudflare Workers va D1 bepul tarifda. R2 bepul kvotasi boshqa loyihalar bilan bir hisobda bo‘linadi. [Hisob bo‘yicha kvotalar](https://developers.cloudflare.com/r2/pricing/) oshsa xarajat paydo bo‘lishi mumkin. Tashqi to‘lov va yetkazish integratsiyalari ulanmagan.

## Avvalgi Sites muhiti

`npm run build` mijoz qismini va `dist/server/index.js` Worker modulini yig‘adi. Avvalgi `.openai/hosting.json` identifikatori, `DB` D1, `BUCKET` R2 va `drizzle` sxemasi saqlandi. Sites muhitidagi admin ChatGPT foydalanuvchi identifikatori va alohida `ONBEAT_ADMIN_PASSWORD` maxfiy qiymatini talab qiladi. Parol 12–128 belgi. Oflayn demo paroli serverga kirish huquqini bermaydi.

Avtomatik testlar lokal HTTP so‘rovlari, SQLite, D1 va R2 sinov muhitlari, React komponentlari, hisobotlar va oflayn buyurtmalarni tekshiradi. Sites muhitida ChatGPT orqali kirish mustaqil Cloudflare deployidan alohida tekshiriladi.
