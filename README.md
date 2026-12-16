# ONBEAT · ChatGPT Sites nashri uchun

Ushbu nusxa ONBEAT do‘konining hostingga moslangan kodi. Sayt identifikatori `.openai/hosting.json` faylida saqlangan. Ushbu paketni tayyorlash vaqtida loyiha faqat egasiga ochiq edi, serverga nashr qilinmagan edi.

## Davom ettirish

ChatGPT Sites ulangan va `git.chatgpt-team.site` manziliga HTTPS orqali chiqishga ruxsat berilgan Codex muhitida ZIP faylni oching. Quyidagi topshiriqdan foydalaning.

> Arxivdagi ONBEAT loyihasini ChatGPT Sites’ga joyla. .openai/hosting.json faylidagi mavjud project_id ni saqla, yangi loyiha yaratma. get_site orqali ruxsat va versiyani tekshir. Agar masofadagi kod yangilangan bo‘lsa, saqlab qol. Loyihaning rasmiy Git kirishini yangila. Worker uchun node scripts/build.mjs va node --test test/worker.mjs ni bajar. Sites yordamchisi bilan manbani sinxronlab, tekshirilgan commit va uning paketini xususiy rejimda nashr qil. Haqiqiy deployment holati succeeded bo‘lgach, jonli URL manzilini ber.

## Ishga tushirish tafsilotlari

- Node.js 24.12 yoki yangi versiyasi. `node scripts/build.mjs` barcha lokal rasmlar, shriftlar, JS va CSS fayllarini Worker ichiga joylaydi. Alohida npm paketlari kerak emas. Brauzer uchun yig‘ilgan React modullari `public/js/` ichida, asl interfeys TypeScript kodi `src/` ichida.
- `node --test test/worker.mjs` mahalliy SQLite va vaqtinchalik obyektlar ombori bilan Worker so‘rovlarini tekshiradi. Bu Cloudflare infratuzilmasidagi yakuniy sinov o‘rnini bosmaydi.
- D1 uchun `DB`, R2 uchun `BUCKET` biriktiriladi. `drizzle/0000_onbeat.sql` faqat sxema yaratadi. Birinchi katalog so‘rovi 8 ta demo mahsulot va 4 kategoriya yaratadi. Lokal SQLite, buyurtmalar, admin hisoblari va maxfiy kalitlar paketga kiritilmagan.
- Admin uchun nashrdan oldin Sites maxfiy muhit qiymati `ONBEAT_ADMIN_PASSWORD` ni 12–128 belgili noyob parolga sozlang. Agar avval sozlangan bo‘lsa uni almashtirmang. Parolni kodga, arxivga yoki Git’ga qo‘shmang. `/admin` manzilida ChatGPT orqali shaxsni aniqlash va qo‘shimcha `admin` logini talab qilinadi. Parol sozlanmasa admin kirishi yopiq qoladi. Huquq 8 soatga tegishli foydalanuvchiga beriladi. Chiqish shu hisobga berilgan admin huquqini bekor qiladi.
- D1 bazasida buyurtma satrlari, tarixiy narx va mijoz ma’lumotlari bitta atomar yozuvda saqlanadi. To‘lov va yetkazish integratsiyalari mavjud emas. Rasm va kontent namuna uchun tayyorlangan.
