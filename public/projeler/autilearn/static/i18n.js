/* Spektra Bilingual Translation Layer (TR default -> EN on demand)
 * Loaded only when user switches language to English (localStorage 'autilearn_lang' === 'en').
 * Covers all 15 main pages, 16 modules, 105 lesson titles, dynamic JS widgets,
 * screening/profile wizards, research dashboard, expert portal, admin center, and legal pages.
 */
(function () {
  "use strict";

  if (document.documentElement.lang !== "en") return;

  // Normalize curly apostrophes/quotes & collapse whitespace for reliable lookup
  function norm(s) {
    return String(s || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Exact string map (Turkish -> English)
  const TEXT_MAP = {
    // ---- Navigation & Chrome ----
    "İçeriğe git": "Skip to content",
    "Ana sayfa": "Home",
    "Tarama desteği": "Screening",
    "Aile eğitimi": "Family Education",
    "Eğitim modülleri": "Learning Modules",
    "Uzman rehberi": "Specialist Directory",
    "Uzman Rehberi": "Specialist Directory",
    "Uzman alanı": "Specialist Portal",
    "Uzman veri alanı": "Specialist Data Portal",
    "Yönetim": "Admin",
    "Yönetim merkezi": "Admin Center",
    "Araştırma panosu": "Research Dashboard",
    "Araştırma": "Research",
    "Giriş": "Sign In",
    "Giriş yap": "Sign In",
    "Çıkış": "Sign Out",
    "Çıkış yap": "Sign Out",
    "Hesabım": "My Account",
    "Hesap": "Account",
    "Yol haritam": "My Roadmap",
    "Yol haritası": "Roadmap",
    "Sakin mod": "Calm Mode",
    "Sakin mod açık": "Calm Mode On",
    "Aile oturumu": "Family Session",
    "Ebeveyn": "Parent",
    "Uzman": "Specialist",
    "Yönetici": "Admin",
    "Erişim kapalı": "Access Revoked",
    "KVKK & Gizlilik": "Privacy & Data Protection",
    "Çerezler": "Cookies",
    "Araştırma protokolü": "Research Protocol",
    "Araştırma protokolü →": "Research Protocol →",
    "KVKK Aydınlatma ve Gizlilik Politikası →": "Privacy & Data Protection Notice →",
    "Çerez ve yerel depolama politikası →": "Cookie & Local Storage Policy →",
    "Menüyü aç": "Open menu",
    "Menüyü kapat": "Close menu",
    "Hesap menüsü": "Account menu",
    "Ana gezinme": "Main navigation",
    "Aydınlık temaya geç": "Switch to light theme",
    "Koyu temaya geç": "Switch to dark theme",
    "Aydınlık tema": "Light theme",
    "Koyu tema": "Dark theme",

    // ---- Page Titles ----
    "Spektra — Otizm erken tarama araştırması": "Spektra — Early Autism Screening Research",
    "Tarama desteği — Spektra": "Screening Support — Spektra",
    "Aile eğitim portalı — Spektra": "Family Education Portal — Spektra",
    "Gelişim profili — Spektra": "Developmental Profile — Spektra",
    "Yol haritam — Spektra": "My Roadmap — Spektra",
    "Eğitim modülleri — Spektra": "Learning Modules — Spektra",
    "Uzman Rehberi — Spektra": "Specialist Directory — Spektra",
    "Uzman veri alanı — Spektra": "Specialist Data Portal — Spektra",
    "Araştırma panosu — Spektra": "Research Dashboard — Spektra",
    "Spektra — Araştırma Panosu": "Spektra — Research Dashboard",
    "Yönetim merkezi — Spektra": "Admin Center — Spektra",
    "Giriş — Spektra": "Sign In — Spektra",
    "Hesap — Spektra": "Account — Spektra",
    "KVKK Aydınlatma ve Gizlilik — Spektra": "Privacy & Data Protection — Spektra",
    "Çerez Politikası — Spektra": "Cookie Policy — Spektra",
    "Araştırma protokolü — Spektra": "Research Protocol — Spektra",

    // ---- Footers & Disclaimers ----
    "Araştırma prototipi. Sonuçlar tanı değildir; yalnızca uzman değerlendirmesine yönlendirme amaçlıdır.":
      "Research prototype. Results are not a medical diagnosis and are intended solely to guide specialist evaluation.",
    "Araştırma prototipi. Uzman profilleri bilgilendirme amaçlıdır; acil durumlarda en yakın sağlık kuruluşuna başvurun.":
      "Research prototype. Specialist profiles are for informational purposes; in emergencies, contact your nearest healthcare facility.",
    "Bu içerik genel bilgilendirme amaçlıdır ve tanı ya da tedavi değildir. Çocuğunuzun uzman ekibiyle birlikte uyarlayın.":
      "This content is for general informational purposes and is not a diagnosis or treatment. Adapt it together with your child's care team.",
    "Bu portal tanı koymaz ve tedavinin yerini tutmaz. Dersleri çocuğunuzun uzman ekibiyle birlikte uyarlayın.":
      "This portal does not diagnose or replace clinical care. Adapt the lessons together with your child's specialist team.",
    "Portal bir değerlendirme ya da tedavi değildir; çocuğunuzun uzman ekibinin yerini tutmaz.":
      "This portal is not an assessment or treatment and does not replace your child's specialist team.",
    "Araştırma prototipi": "Research prototype",
    "· Araştırma prototipi": "· Research prototype",
    "Araştırma amaçlı · Klinik araç değildir": "For research purposes · Not a clinical tool",
    "Sürüm 01 · Araştırma prototipi": "Version 01 · Research prototype",
    "Yalnızca araştırma demosu · klinik kullanım yok": "Research demo only · No clinical use",
    "PROTOTİP": "PROTOTYPE",

    // ---- Landing Page (/) ----
    "Otizm erken tarama ve aile eğitimi · Araştırma prototipi": "Early autism screening & family education · Research prototype",
    "Erken fark etmek, birlikte öğrenmek.": "Recognizing early, learning together.",
    "Aileler için 2 dakikalık tarama desteği ve kişiselleştirilmiş eğitim yol haritası; uzmanlar için fotoğraf saklamadan güvenli veri katkısı.":
      "A 2-minute screening support and personalized learning roadmap for families; privacy-preserving clinical data contributions for specialists.",
    "2 dakikalık taramaya başla": "Start 2-minute screening",
    "Eğitim yol haritamı oluştur": "Build my learning roadmap",
    "Başlık geçişi": "Headline switcher",
    "Erken fark etmek,": "Recognizing early,",
    "birlikte": "learning",
    "öğrenmek.": "together.",
    "Aileler için sade bir tarama desteği, uzmanlar için de fotoğraf paylaşmadan etiketli veri katkısı. İki ayrı kapı, tek bir amaç: daha güvenilir bir model.":
      "A clear screening support tool for families, and privacy-preserving labeled data contributions for clinicians. Two doors, one shared goal: a more reliable model.",
    "Aileler ve bakım verenler": "Families & Caregivers",
    "Aileler için": "For Families",
    "Klinisyenler ve araştırmacılar": "Clinicians & Researchers",
    "Klinisyenler ve araştırmacılar için": "For Clinicians & Researchers",
    "Aile eğitim portalı": "Family Education Portal",
    "10 kısa soru, her ekranda tek soru. İsterseniz fotoğraf ekleyin. Yaklaşık 2 dakika sürer.":
      "10 short questions, one per screen. Optionally add a photo. Takes about 2 minutes.",
    "Taramayı başlat": "Start Screening",
    "Taramayı yap": "Take Screening",
    "Gelişim profilinize göre kişisel, 4 aşamalı bir eğitim yol haritası. İsim ya da e-posta gerekmez.":
      "A personalized 4-phase learning roadmap tailored to your child's developmental profile. No name or email required.",
    "Portala git": "Open Portal",
    "Fotoğraf vermeden veri katkısı.": "Contribute data without sharing photos.",
    "Veri katkısı ver": "Contribute Data",
    "Uzman ya da yönetici misiniz?": "Are you a specialist or administrator?",
    "Uzman alanı, içerik yönetimi ve araştırma panosu için Google ile giriş yapın; rolünüze göre açılır.":
      "Sign in with Google to access the specialist portal, content management, and research dashboard according to your role.",
    "Uzman / Yönetici girişi": "Specialist / Admin Sign In",
    "Fotoğraf saklanmaz": "No photos stored",
    "Fotoğraf kullanılmaz": "No photo used",
    "Görüntü bizde kalmaz, yalnızca sayılar gelir.": "Images never leave your device — only numerical features are extracted.",
    "Tarama ve görsel analizi tamamen cihazınızda çalışır; yüklenen fotoğraf hiçbir sunucuya gönderilmez.":
      "Screening and image analysis run entirely on your device; uploaded photos are never sent to any server.",
    "Tanı değildir": "Not a diagnosis",
    "Varsayılan olarak kişisel veri yok.": "No personal data by default.",
    "Tek tıkla tüm verilerinizi kaldırabilirsiniz.": "Delete all your data with a single click.",
    "Kişisel verilerin korunması ve gizlilik politikası.": "Personal data protection and privacy policy.",

    // ---- Screening Page (/screen/) ----
    "Veli anketi · 4–11 yaş": "Parent Questionnaire · Ages 4–11",
    "AQ-10 Çocuk kısa formu · kesme puanı ≥ 6": "AQ-10 Child Short Form · Cut-off ≥ 6",
    "Çocuğunuzda otizm işaretleri olup olmadığını anlamak için 2 dakikalık, isim gerektirmeyen bir tarama. Bittiğinde sonucunuzu portala taşıyabilirsiniz.":
      "A 2-minute, anonymous screening to check for early autism signs. When finished, you can carry your result directly into the family portal.",
    "Son dönemde çocuğunuzu düşünerek yanıtlayın. Doğru ya da yanlış cevap yok.":
      "Answer with your child's recent behavior in mind. There are no right or wrong answers.",
    "Başla": "Start",
    "Başlangıç": "Start",
    "Geri": "Back",
    "← Geri": "← Back",
    "← Önceki": "← Previous",
    "Önceki": "Previous",
    "Devam": "Continue",
    "Devam →": "Continue →",
    "Sonraki": "Next",
    "Sonraki →": "Next →",
    "Evet": "Yes",
    "Hayır": "No",
    "Var": "Yes",
    "Yok": "No",
    "Bilmiyorum": "Not sure",
    "Bilmiyorum / yok": "Not sure / none",
    "Belirtme": "Prefer not to say",
    "Belirtmek istemiyorum": "Prefer not to say",
    "Erkek": "Male",
    "Kız": "Female",
    "Diğer": "Other",
    "Seçiniz": "Select",
    "Yaş": "Age",
    "Cinsiyet": "Sex",
    "Yenidoğan sarılığı": "Neonatal jaundice",
    "Yenidoğan sarılığı oldu mu?": "History of neonatal jaundice?",
    "Ailede ASD": "Family history of ASD",
    "Ailede otizm var mı?": "Family history of autism?",
    "Son adım · isteğe bağlı": "Final step · Optional",
    "İsteğe bağlı": "Optional",
    "İsteğe bağlı:": "Optional:",
    "(isteğe bağlı)": "(optional)",
    "(İsteğe bağlı)": "(Optional)",
    "Zorunlu değildir": "Not required",
    "Bir yüz fotoğrafı seçin": "Select a face photo",
    "Fotoğraf seçin veya sürükleyin": "Choose or drag a photo",
    "Video seçin veya sürükleyin": "Choose or drag a video",
    "Sonucu göster": "Show Result",
    "Değerlendir": "Evaluate",
    "Değerlendiriliyor…": "Evaluating…",
    "Model hazırlanıyor…": "Preparing model…",
    "Yükleniyor…": "Loading…",
    "Taramanız hazır": "Your screening is ready",
    "Taramanız": "Your Screening",
    "Düşük": "Low",
    "düşük": "low",
    "Orta": "Moderate",
    "orta": "moderate",
    "Yüksek": "High",
    "yüksek": "high",
    "Fotoğraf modeli (deneysel)": "Face model (experimental)",
    "Anket modeli": "Questionnaire model",
    "Birleşik skor": "Combined score",
    "Birleşik tarama skoru": "Combined screening score",
    "Anket modeli olasılığı": "Questionnaire model probability",
    "Yüz modeli olasılığı": "Face model probability",
    "Cevaplarınız belirgin bir işaret göstermiyor. Yine de endişeniz sürüyorsa çocuk doktorunuza danışın.":
      "Your answers do not indicate prominent signs. Still, if you have concerns, consult your pediatrician.",
    "Cevaplarınız belirgin bir işaret göstermiyor.":
      "Your answers do not indicate prominent signs.",
    "Bazı işaretler var. Bir çocuk doktoru veya gelişim uzmanıyla görüşmeniz iyi olur.":
      "Some signs are present. Consulting a pediatrician or developmental specialist is recommended.",
    "Bazı işaretler var; bir çocuk doktoru veya gelişim uzmanıyla görüşmeniz iyi olur.":
      "Some signs are present; consulting a pediatrician or developmental specialist is recommended.",
    "Uzman değerlendirmesi önerilir. Bu bir tanı değildir; yalnızca yönlendirme amaçlıdır.":
      "Specialist evaluation is recommended. This is not a diagnosis; it is for guidance only.",
    "Uzman değerlendirmesi önerilir.": "Specialist evaluation is recommended.",
    "Sonuç tanı değildir. Portala eklerseniz yol haritanızda size hatırlatılır; yerleştirme taramaya değil, gelişim profilinize göre yapılır.":
      "This result is not a diagnosis. If you add it to the portal, it will appear as a reminder on your roadmap; placement is based on your developmental profile, not the screening score.",
    "Tarama sonucumu portala taşı": "Carry result to Family Portal",
    "Eğitim portalına geç": "Go to Family Portal",
    "Yeni tarama yap": "Start New Screening",
    "Bir sorun oluştu.": "Something went wrong.",

    // ---- AQ-10 Questions (Full & Short) ----
    "Başkalarının fark etmediği küçük sesleri fark eder mi?":
      "Does the child often notice small sounds when others do not?",
    "Genellikle ayrıntılardan çok bütüne odaklanır mı?":
      "Does the child usually concentrate more on the whole picture, rather than the small details?",
    "Sosyal bir ortamda birkaç kişinin konuşmasını aynı anda kolayca takip edebilir mi?":
      "In a social group, can the child easily keep track of several different people's conversations?",
    "Farklı etkinlikler arasında kolayca geçiş yapabilir mi?":
      "If there is an interruption, can the child switch back to what they were doing very quickly?",
    "Kendisini dinleyen birinin sıkılmaya başladığını anlar mı?":
      "Does the child know how to tell if someone listening to them is getting bored?",
    "Karşısındakinin söyledikleriyle ilgilenip ilgilenmediğini anlar mı?":
      "Can the child easily tell whether someone is interested in what they are saying?",
    "Bir hikâye okunduğunda karakterlerin niyetlerini veya duygularını anlamakta zorlanır mı?":
      "When reading a story, does the child find it difficult to work out the characters' intentions or feelings?",
    "Belirli kategorilerde (araba, kuş, tren, bitki türleri gibi) bilgi toplamayı çok sever mi?":
      "Does the child like to collect information about categories of things (e.g., cars, birds, trains, plants)?",
    "Sadece yüzüne bakarak birinin ne düşündüğünü veya ne hissettiğini kolayca anlayabilir mi?":
      "Does the child find it easy to work out what someone is thinking or feeling just by looking at their face?",
    "İnsanların niyetlerini anlamakta zorlanır mı?":
      "Does the child find it difficult to work out people's intentions?",

    // Short AQ-10 labels (Expert form)
    "Başkalarının fark etmediği küçük sesleri fark eder": "Notices small sounds others do not",
    "Ayrıntılardan çok bütüne odaklanır": "Focuses on the whole picture rather than small details",
    "Birkaç kişinin konuşmasını aynı anda kolay takip eder": "Easily follows multiple conversations at once",
    "Etkinlikler arasında kolay geçiş yapar": "Switches easily between activities",
    "Dinleyenin sıkıldığını anlar": "Recognizes when a listener is getting bored",
    "Karşısındakinin ilgisini anlar": "Senses whether the other person is interested",
    "Hikâyedeki karakterlerin niyetini anlamakta zorlanır": "Finds it hard to infer story characters' intentions",
    "Kategorilerde bilgi toplamayı çok sever": "Loves collecting information about categories",
    "Yüzden duyguyu kolay anlar": "Easily reads emotions from faces",
    "İnsanların niyetini anlamakta zorlanır": "Finds it hard to work out people's intentions",

    // ---- Family Learn Portal (/learn/) ----
    "Çocuğunuzun hızında,": "At your child's pace,",
    "adım adım": "step by step",
    "Kısa bir gelişim profili doldurun; çocuğunuzun destek ihtiyacına göre hazırlanmış, 4 aşamalı bir eğitim yol haritası sizi beklesin. İsim ya da e-posta gerekmez; Google ile kaydetmek isteğe bağlıdır.":
      "Complete a brief developmental profile to unlock a personalized 4-phase learning roadmap tailored to your child's support needs. No name or email required; saving with Google is optional.",
    "Aşağıdan size uyan başlangıcı seçin. Hangisini seçerseniz seçin, sonradan diğerine geçebilirsiniz.":
      "Choose the starting path that fits you best below. Whichever you pick, you can switch anytime.",
    "Merak ediyorum": "I'm curious",
    "Önce kısa bir tarama": "Start with a quick screening",
    "Destek arıyorum": "I'm looking for support",
    "Doğrudan eğitime başla": "Start education directly",
    "Tanı aldıysanız ya da çocuğunuza destek olmak istiyorsanız tarama yapmadan gelişim profilinizi doldurun ve yol haritanıza ulaşın.":
      "If you already have a diagnosis or want to support your child right away, complete the developmental profile to get your roadmap.",
    "Daha önce başladım": "I already started",
    "Aile koduyla devam": "Continue with Family Code",
    "Aile kodunuzla ya da koda bağladığınız Google hesabınızla kaldığınız yerden devam edin.":
      "Pick up where you left off using your family code or linked Google account.",
    "Aile kodu oluştur ve başla": "Create Family Code & Start",
    "Aile kodu oluştur ve ekle": "Create Family Code & Add",
    "Aile kodunuz hazır": "Your family code is ready",
    "Aile kodunuzu kaybetmeyin. İsterseniz Google hesabınızı bağlayın: kod kaybolsa da verileriniz korunur.":
      "Keep your family code safe. Optionally link your Google account so your progress is backed up even if you lose the code.",
    "Kodu kaybederseniz veya tarayıcı verilerini temizlerseniz ilerlemenize ulaşamazsınız.":
      "If you lose this code or clear browser data, you will not be able to recover your progress.",
    "Bu kod bu tarayıcıda saklanır ve kimlik bilgisi içermez.":
      "This code is stored in your browser and contains no personal identity information.",
    "Farklı cihazlardan da erişmek için sonradan Google hesabınızı bağlayabilirsiniz.":
      "You can link your Google account later to access your roadmap from other devices.",
    "Kodumu güvenli bir yere kaydettim.": "I saved my code in a safe place.",
    "Kodla gir": "Enter with Code",
    "Kodla giriş": "Sign in with Code",
    "Koduma / Google'ıma devam": "Continue with Code / Google",
    "Google ile devam et": "Continue with Google",
    "Google ile giriş": "Sign in with Google",
    "Google ile giriş yap": "Sign in with Google",
    "Google ile kaydet": "Save with Google",
    "Google ile bağla": "Link Google Account",
    "Google bağlantısını kaldır": "Unlink Google Account",
    "Bağlantıyı kaldır": "Unlink",
    "Google bağlı": "Google linked",
    "Google girişi yalnızca daha önce kodunuza Google bağladıysanız çalışır.":
      "Google sign-in works only if you previously linked a Google account to your family code.",
    "Yol haritama devam et": "Continue My Roadmap",
    "Gelişim profilime başla": "Start My Developmental Profile",
    "Gelişim profiline geç": "Go to Developmental Profile",
    "Profili güncelle": "Update Profile",
    "Üç adımda kişisel yol haritası": "Your Personalized Roadmap in Three Steps",
    "Adım 1": "Step 1",
    "Adım 2": "Step 2",
    "Adım 3": "Step 3",
    "Nasıl çalışır": "How It Works",
    "Birkaç soruyla başlayalım.": "Let's start with a few questions.",
    "Size özel yol": "Your Tailored Path",
    "Küçük adımlarla ilerleyin": "Move Forward Step by Step",
    "Haftada birkaç ders, her birinde bir ev etkinliği ve kontrol listesi. İlerlemenizi görün.":
      "A few short lessons each week, each with a home activity and checklist. Track your progress easily.",
    "Dört aşamalı bir yaklaşım": "A Four-Phase Approach",
    "Önce anlamak ve ortamı düzenlemek, sonra beceri kazandırmak, en sonunda öğrenilenleri hayata yaymak.":
      "First understand and adapt the environment, then build core skills, and finally generalize them into everyday life.",
    "Anlama ve aile iyiliği": "Understanding & Family Wellbeing",
    "Ortam ve rutin": "Environment & Routines",
    "Beceri geliştirme": "Skill Building",
    "Pekiştirme ve genelleme": "Reinforcement & Generalization",
    "Spektrumu tanımak, gözlem yapmak, kendinize ve destek ağınıza yer açmak.":
      "Understanding the spectrum, observing patterns, and caring for yourself and your support network.",
    "Görsel programlar, duyusal dostu ev ve öngörülebilir geçişler.":
      "Visual schedules, sensory-friendly home adjustments, and predictable transitions.",
    "İletişim, oyun, duygu düzenleme ve öz bakım için günlük stratejiler.":
      "Everyday strategies for communication, play, emotional regulation, and daily living skills.",
    "Becerileri her ortama taşımak, okula hazırlanmak, ilerlemeyi izlemek.":
      "Carrying skills into new settings, preparing for school, and tracking progress.",
    "Ne saklanır?": "What is stored?",
    "Portal; ad, telefon ya da fotoğraf toplamaz. Yalnızca rastgele bir aile kodu, yanıtlarınız ve ilerlemeniz saklanır. İsterseniz Google hesabınızı bağlarsınız; o zaman yalnızca hesap kimliği kimlik doğrulama için tutulur. İstediğiniz an hepsini silebilirsiniz.":
      "The portal does not collect names, phone numbers, or photos. Only a random family code, your responses, and your lesson progress are stored. If you link Google, only your account ID is used for sign-in. You can delete everything anytime.",

    // ---- Developmental Profile (/learn/profile/) ----
    "Gelişim profili": "Developmental Profile",
    "Her çocuk farklıdır, profiliniz de öyle": "Every child is unique — and so is their profile",
    "Beş alanda 15 kısa soru. Çocuğunuzun nerede ne kadar desteğe ihtiyaç duyduğunu birlikte görürüz.":
      "15 brief questions across five developmental domains to map where your child needs the most support.",
    "Her ekranda tek soru var. Doğru ya da yanlış cevap yoktur; çocuğunuzu en iyi tanıyan sizsiniz.":
      "One question at a time. There are no right or wrong answers — you know your child best.",
    "Çocuğunuz kaç yaşında?": "How old is your child?",
    "Dersleri yaşa uygun seçmek için.": "Used to tailor lessons to your child's age group.",
    "2-5 yaş": "Ages 2–5",
    "6-11 yaş": "Ages 6–11",
    "6-11 yaş için": "for Ages 6–11",
    "12 yaş ve üzeri": "Ages 12+",
    "Beş gelişim alanı": "Five Developmental Domains",
    "Zorlanmıyor": "No difficulty",
    "Ara sıra zorlanıyor": "Occasional difficulty",
    "Sık zorlanıyor": "Frequent difficulty",
    "Sürekli destek gerekiyor": "Needs ongoing support",
    // 15 Profile Questions
    "İhtiyaçlarını söz, işaret ya da resimle anlatmakta zorlanır.":
      "Has difficulty expressing needs through words, gestures, or pictures.",
    "Kendisine söylenenleri anlamakta ve yönergeleri izlemekte zorlanır.":
      "Has difficulty understanding what is said and following instructions.",
    "Karşılıklı sohbet başlatmakta ya da sürdürmekte zorlanır.":
      "Has difficulty initiating or maintaining back-and-forth conversation.",
    "Göz teması, paylaşılan dikkat ve duygu paylaşımı sınırlıdır.":
      "Limited eye contact, joint attention, or sharing of emotions.",
    "Akranlarıyla oynamakta ya da onlara katılmakta zorlanır.":
      "Has difficulty playing with or joining peers.",
    "Sosyal kuralları ve başkalarının duygularını anlamakta zorlanır.":
      "Has difficulty understanding social rules and others' feelings.",
    "Ses, ışık, dokunma ya da kokulara aşırı tepki verir.":
      "Reacts strongly to sounds, lights, touch, or smells.",
    "Beslenme, giysi ya da hijyen konusunda duyusal nedenlerle güçlük çıkar.":
      "Experiences sensory difficulties with food, clothing, or hygiene.",
    "Yoğun ortamlarda (market, kalabalık, okul) kendini düzenlemekte zorlanır.":
      "Has difficulty self-regulating in busy settings (stores, crowds, school).",
    "Rutin değiştiğinde yoğun sıkıntı ya da öfke yaşar.":
      "Experiences intense distress or meltdown when routines change.",
    "Öfke, ağlama krizi ya da kendine zarar verme davranışı görülür.":
      "Shows meltdowns, severe distress, or self-injurious behavior.",
    "Takıntılı ilgi alanları veya tekrarlayıcı hareketler gündelik hayatı sınırlar.":
      "Restricted interests or repetitive behaviors limit daily activities.",
    "Giyinme, tuvalet ve yemek gibi öz bakım becerilerinde desteğe ihtiyaç duyar.":
      "Needs support with self-care skills such as dressing, toileting, and eating.",
    "Uyku düzeni ve günlük akışı sürdürmekte zorlanır.":
      "Has difficulty maintaining sleep routines and daily flow.",
    "Güvenlik farkındalığı sınırlıdır; yakın gözetim gerekir.":
      "Limited safety awareness; requires close supervision.",
    // Support levels & Profile submit
    "Uzman raporunda destek düzeyi yazıyor mu?": "Does a clinical report specify a support level?",
    "Varsa, yol haritasında bu düzey esas alınır. Yoksa yanıtlarınızdan bir":
      "If provided, your roadmap follows that level. Otherwise, a",
    "öneri": "suggested level",
    "üretilir. Bu bir tanı değildir.": "is generated from your answers. This is not a diagnosis.",
    "1. düzey · Destek gerekir": "Level 1 · Requiring support",
    "1. düzey · destek gerekir": "Level 1 · Requiring support",
    "2. düzey · Kayda değer destek": "Level 2 · Requiring substantial support",
    "2. düzey · kayda değer destek": "Level 2 · Requiring substantial support",
    "3. düzey · Çok yoğun destek": "Level 3 · Requiring very substantial support",
    "3. düzey · çok yoğun destek": "Level 3 · Requiring very substantial support",
    "Temel destek": "Foundational Support",
    "Orta düzey destek": "Moderate Support",
    "Yoğun destek": "Intensive Support",
    "Düzey 1": "Level 1",
    "Düzey 2": "Level 2",
    "Düzey 3": "Level 3",
    "2 . düzey": "Level 2",
    "Yol haritamı oluştur": "Build My Roadmap",
    "Devam etmeden önce tüm soruları yanıtlayın.": "Please answer all questions before continuing.",
    "Eksik yanıt var.": "Some answers are missing.",

    // ---- Roadmap Page (/learn/path/) ----
    "Kişisel yol haritası": "Personalized Roadmap",
    "Dersleriniz hazır": "Your lessons are ready",
    "Destek düzeyine, yaşa ve öncelikli alanlara göre sıralanmış kısa dersler ve ev etkinlikleri.":
      "Short lessons and home activities prioritized by support level, age group, and developmental domains.",
    "Gelişim profili haritanız": "Your Developmental Profile Map",
    "Dış halka = daha çok destek ihtiyacı. Bu harita yanıtlarınızdan çıkar; tanı değildir.":
      "Outer ring = higher support need. This map is generated from your answers and is not a diagnosis.",
    "Yanıtlarınızdan öneri · tanı değildir": "Suggested from your answers · Not a diagnosis",
    "Uzman değerlendirmesi": "Specialist Assessment",
    "Uzman raporu (ebeveyn beyanı)": "Clinical Report (Parent-Reported)",
    "Sıradaki ders": "Next Lesson",
    "ders tamamlandı": "lessons completed",
    "Kişiselleştirilmiş Tabakalama": "Personalized Stratification",
    "Havuzdan çocuğunuza özel seçilen program": "Program tailored to your child from the full curriculum pool",
    "Modül": "Modules",
    "Ders": "Lessons",
    "Öncelikli odak (Düzey 3)": "Priority Focus (Level 3)",
    "Destek alanları (Düzey 2)": "Support Areas (Level 2)",
    "Düşük ihtiyaç · Havuzda (Düzey 1)": "Lower Need · In Pool (Level 1)",
    "Tüm gelişim alanlarında yoğun destek gerektiği için havuzdaki tüm modüller programa dahil edildi.":
      "Because intensive support is needed across all developmental domains, all modules in the pool were included.",
    "İsterseniz bu modüllere de": "You can also access these modules anytime in the",
    "Eğitim modülleri kataloğundan": "Learning Modules Catalog",
    "dilediğiniz zaman ulaşabilirsiniz.": ".",
    "Temel başlangıç": "Core Foundation",
    "Tüm profiller için temel çerçeve": "Essential foundation for all profiles",
    "Aile rehberi": "Family Guide",
    "Düzey 2–3 / uzman değerlendirmesi": "Level 2–3 / specialist assessment",
    "Düzey 1 profil önerisinde öncelik doğrudan beceri modüllerine verildi":
      "For Level 1 profiles, priority was given directly to skill-building modules",
    "Yüksek bakım desteği": "High Caregiver Support",
    "Aile desteği": "Family Support",
    "Duyusal işleme Düzey 1 (belirgin duyusal güçlük bildirilmedi)":
      "Sensory processing Level 1 (no marked sensory difficulty reported)",
    "Öncelikli odak · Uyku": "Priority Focus · Sleep",
    "Uyku desteği": "Sleep Support",
    "Uyku düzeni ve günlük akış maddesinde güçlük bildirildi (Soru 14)":
      "Difficulty reported in sleep routine and daily flow (Item 14)",
    "Uyku düzeninde belirgin güçlük bildirilmedi (Soru 14)":
      "No marked sleep routine difficulty reported (Item 14)",
    "Güvenlik önceliği": "Safety Priority",
    "Güvenlik farkındalığı sınırlı / yoğun destek düzeyi (Soru 15)":
      "Limited safety awareness / intensive support level (Item 15)",
    "Güvenlik farkındalığında yüksek risk bildirilmedi (Soru 15)":
      "No elevated safety risk reported (Item 15)",
    "Geçiş & rutin desteği": "Transition & Routine Support",
    "Rutin değişikliklerinde hassasiyet bildirildi (Soru 10)":
      "Sensitivity to routine changes reported (Item 10)",
    "Rutin geçişlerinde belirgin güçlük bildirilmedi (Soru 10)":
      "No marked difficulty with routine transitions reported (Item 10)",
    "Görsel yapılandırma": "Visual Structuring",
    "Günlük akış ve öngörülebilirlik desteği": "Daily flow and predictability support",
    "Günlük rutin ve davranış alanları Düzey 1": "Daily living & behavior domains at Level 1",
    "Dijital denge": "Digital Balance",
    "2-5 yaş grubunda öncelik doğrudan oyun ve etkileşimdir":
      "For ages 2–5, priority is direct play and social interaction",
    "Rutin ve ekran yönetimi düşük öncelikli": "Routine and screen management lower priority",
    "Gelişim destekleyici · Düzey 1": "Developmental Enrichment · Level 1",
    "Tüm alanlar Düzey 1 olduğu için en yüksek puanlı alandan 2 temel ders seçildi":
      "All domains are Level 1, so 2 core lessons from the highest-scoring area were selected",
    "Destek alanı · Düzey 2": "Support Area · Level 2",
    "Öncelikli odak · Düzey 3": "Priority Focus · Level 3",
    "Pekiştirme": "Reinforcement",
    "Öğrenilen becerileri günlük ortama taşıma": "Carrying learned skills into everyday environments",
    "İzlem": "Monitoring",
    "Önerilen": "Recommended",
    "Profil eşleşmesi": "Profile match",
    "Tarama yapmadınız; bu isteğe bağlıdır. İsterseniz 2 dakikalık taramayla bir hatırlatma ekleyebilirsiniz.":
      "You haven't taken the optional screening yet. You can take the 2-minute screening anytime to add a reminder.",
    "Onaylı Spektra uzman profillerini incele →": "Browse verified Spektra specialist profiles →",
    "Uzman profilini gör →": "View Specialist Profile →",
    "Tüm uzmanlar": "All Specialists",
    "Uzmanınız size bir": "If your specialist gave you a",
    "paylaşım kodu": "share code",
    "verdiyse girin: uzmanın belirlediği destek düzeyi yol haritanıza yansır. Kod kimlik bilgisi taşımaz.":
      ", enter it here: the specialist's assessed support level will be applied to your roadmap. The code contains no personal identity info.",
    "Uzmanımın değerlendirdiği düzeyin bu portalda kullanılmasına izin veriyorum.":
      "I consent to applying my specialist's assessed support level in this portal.",
    "Koda göre güncelle": "Apply Share Code",
    "Verileriniz": "Your Data",
    "İsimsizleştirilmiş verilerimin (yaş aralığı, profil düzeyleri, ilerleme) bilimsel araştırmada kullanılmasına izin veriyorum. İstediğim zaman kapatabilirim.":
      "I consent to my de-identified data (age group, profile levels, progress) being used in scientific research. I can withdraw anytime.",
    "Teşekkürler. İznizi istediğiniz an kapatabilirsiniz.":
      "Thank you. You can withdraw your consent at any time.",
    "İzniniz kapatıldı.": "Your research consent has been turned off.",
    "Verilerimi sil": "Delete My Data",
    "Tüm verileriniz silinsin mi?": "Delete all your data?",
    "Profiliniz, ilerlemeniz ve aile kodunuz kalıcı olarak silinir. Bu işlem geri alınamaz.":
      "Your profile, progress, and family code will be permanently deleted. This action cannot be undone.",
    "Evet, sil": "Yes, delete",
    "Vazgeç": "Cancel",
    "Kapat": "Close",
    "Tamam": "OK",
    "Kopyala": "Copy",
    "Kopyalandı": "Copied",
    "Kopyalandı ✓": "Copied ✓",
    "Yazdır": "Print",
    "Yeni çocuk eklendi": "New child added",
    "Bu çocuğun kendi kodu var.": "This child has their own family code.",
    "Kaybederseniz bu çocuğun ilerlemesine ulaşamazsınız": "If you lose it, you will not be able to recover this child's progress",
    ", o yüzden kaydedin. Google hesabınızı bağladıysanız çocuk otomatik olarak hesabınıza eklenir.":
      ", so save it safely. If your Google account is linked, the child is added to your account automatically.",
    "Hesabınız ve ilk çocuk kaydınız hazır.": "Your account and first child profile are ready.",
    "Yedek kodunuz:": "Your backup code:",
    "(Google hesabınıza bağlı; yine de bir yere not edin.)": "(Linked to your Google account; still worth keeping a copy.)",
    "Çocuk ekle": "Add Child",
    "+ Yeni çocuk ekle": "+ Add New Child",
    "Her çocuğun kendi kodu ve yol haritası olur": "Each child gets their own code and roadmap",
    "Ortak bir bilgisayarda işiniz bitince": "When finished on a shared computer, sign out from the",
    "sayfasından çıkış yapın.": "page.",

    // ---- Domains ----
    "Genel": "General",
    "İletişim": "Communication",
    "İletişim · 2": "Communication · 2",
    "Sosyal": "Social",
    "Sosyal etkileşim": "Social Interaction",
    "Sosyal etkileşim · 2": "Social Interaction · 2",
    "Duyusal": "Sensory",
    "Duyusal işleme": "Sensory Processing",
    "Duyusal işleme · 2": "Sensory Processing · 2",
    "Davranış": "Behavior",
    "Davranış & duygu düzenleme": "Behavior & Emotional Regulation",
    "Davranış ve duygu düzenleme": "Behavior & Emotional Regulation",
    "Davranış ve duygu düzenleme · 2": "Behavior & Emotional Regulation · 2",
    "Günlük yaşam": "Daily Living",
    "Günlük yaşam becerileri": "Daily Living Skills",
    "Günlük yaşam becerileri · 2": "Daily Living Skills · 2",

    // ---- Catalog (/moduller/) & Lesson Chrome ----
    "Aileler için hazırlanan dersleri hesap oluşturmadan inceleyin. Konuya göre arayın veya aşamalara göz atın.":
      "Browse all family education lessons without creating an account. Search by topic or explore by phase.",
    "Modül veya ders ara": "Search modules or lessons",
    "Ara": "Search",
    "modül": "modules",
    "ders": "lessons",
    "Önizleme": "Preview",
    "Önizleme · uzman onayı yok": "Preview · Pending specialist review",
    "Önizleme yayını · uzman onayı yok": "Preview release · Pending specialist review",
    "Önizleme olarak işaretlenen dersler henüz uzman onayından geçmemiştir. İçerikler genel bilgilendirme amaçlıdır; tanı veya tedavinin yerine geçmez.":
      "Lessons marked as Preview have not yet completed formal specialist sign-off. Content is for general information and does not replace diagnosis or treatment.",
    "İçerik hakkında:": "About this content:",
    "Önizleme:": "Preview:",
    "Bu ders henüz bir uzman tarafından onaylanmadı; genel bilgilendirme amaçlı bir taslak olarak gösteriliyor.":
      "This lesson has not yet been formally reviewed by a specialist and is shown as an informational draft.",
    "Kısaca": "In Brief",
    "Bilimsel not": "Scientific Note",
    "Evde nasıl uygularsınız": "How to Practice at Home",
    "Sık yapılan hatalar": "Common Pitfalls",
    "Ne zaman uzmana danışın": "When to Consult a Specialist",
    "Anladım mı?": "Quick Check",
    "Kısa oyunlar; puan ya da süre yok. Yanlış seçim de öğretir, istediğiniz kadar deneyin.":
      "Short interactive checks — no scores or timers. Try as many times as you like.",
    "Küçük bir soru": "Quick Question",
    "Ayır bakalım": "Sort It Out",
    "Sıraya koy": "Put in Order",
    "Cevabı gör": "Show Answer",
    "Cevapları gör": "Show Answers",
    "Hepsini tamamladınız.": "All completed!",
    "Bu dersin ana fikirleri sizde. Şimdi küçük bir adımı evde denemeye hazırsınız.":
      "You've got the key takeaways from this lesson. You're ready to try one small step at home.",
    "Denediklerim": "What I Tried",
    "Evde denediklerinizi işaretleyin.": "Check off what you've practiced at home.",
    "Bu sayfadaki işaretler kaydedilmez.": "Checkmarks on this preview page are not saved.",
    "← Modüllere dön": "← Back to Modules",
    "Tüm modüllere dön": "Back to All Modules",
    "Bilimsel kaynaklar": "Scientific References",
    "Kaynaklar": "References",
    "Dersi tamamladım": "Mark Lesson Complete",
    "Tamamlandı — geri al": "Completed — Undo",
    "Daha iyisi var mı, bir daha bakın.": "Is there a better choice? Take another look.",
    "Evet!": "Yes!",
    "Olabilir.": "Good thought.",
    "Pek değil.": "Not quite.",
    "Başka bir seçeneği deneyin.": "Try another option.",
    "Doğru.": "Correct!",
    "Bir daha düşünün.": "Think again.",
    "Bu cümle öbür tarafa daha uygun olabilir.": "This item fits better in the other category.",
    "Harika, sıra doğru!": "Great job, the order is right!",
    "Bu sırayı evde de aynı şekilde kullanabilirsiniz.": "You can use this exact sequence at home.",
    "Bu adım biraz sonra geliyor.": "This step comes a bit later.",
    "Önce hangisi yapılır, bir daha bakın.": "Check which step comes first.",
    "Bunu daha önce tamamladınız. İsterseniz yeniden oynayabilirsiniz.":
      "You already completed this. Feel free to replay it anytime.",
    "İşe yarar": "Helpful",
    "Zorlaştırır": "Makes it harder",
    "Dinle": "Listen",
    "Duraklat": "Pause",
    "Devam et": "Resume",
    "■ Durdur": "■ Stop",
    "Durdur": "Stop",
    "Hız": "Speed",
    "Ses": "Voice",
    "Yavaş": "Slow",
    "Normal": "Normal",
    "Hızlı": "Fast",
    "Sesli dinleme": "Read Aloud",
    "Konuşma hızı": "Speech rate",

    // ---- 16 Module Titles & Summaries ----
    "Otizmi bilimle anlamak": "Understanding Autism Through Science",
    "Spektrum, sayılar ve destek düzeyleri: temel bilgiler.": "Spectrum, prevalence, and support levels: the essentials.",
    "Aile iyiliği ve destek ağı": "Family Wellbeing & Support Network",
    "Bakım verenin dayanıklılığı da eğitim planının bir parçasıdır.": "Caregiver resilience is an essential part of the learning plan.",
    "Tanı sonrası ilk aylar": "The First Months After Diagnosis",
    "Duyguları, aile içi konuşmaları ve kardeşleri bilinçli yönetmek.": "Navigating emotions, family conversations, and siblings thoughtfully.",
    "Görsel destekler ve rutin": "Visual Supports & Routines",
    "Günü resim ve sembollerle öngörülebilir kılmak.": "Making the day predictable with pictures and symbols.",
    "Duyusal dostu ev": "Sensory-Friendly Home",
    "Ev ortamını çocuğun duyusal ihtiyaçlarına göre uyarlamak.": "Adapting the home environment to your child's sensory needs.",
    "Öngörülebilirlik ve geçişler": "Predictability & Transitions",
    "Değişikliklere hazırlanmak ve geçişleri yumuşatmak.": "Preparing for changes and easing everyday transitions.",
    "Uyku": "Sleep",
    "Uyku ortamı, akşam rutini ve gece uyanmaları.": "Sleep environment, bedtime routines, and night wakings.",
    "Güvenli ve düzenli ev": "Safe & Structured Home",
    "Güvenlik kontrolleri, kaçma riski, su ve acil durum planı.": "Safety checks, wandering risk, water safety, and emergency plans.",
    "Ekran ve teknoloji": "Screens & Technology",
    "Ekranı gözlemlemek, öğrenme aracı yapmak ve geçişi kolaylaştırmak.": "Observing screen habits, using tech for learning, and easing transitions off screens.",
    "İletişimin ilk adımları": "First Steps in Communication",
    "Çocuğun kendini ifade etmesini destekleyen günlük stratejiler.": "Daily strategies that support your child's self-expression.",
    "Ortak dikkat ve oyun": "Joint Attention & Play",
    "Birlikte bakma, sıra alma ve karşılıklı oyun.": "Shared attention, turn-taking, and reciprocal play.",
    "Duygu tanıma ve düzenleme": "Emotion Recognition & Regulation",
    "Duyguları adlandırmak, sakinleşme yolları ve davranışı anlamak.": "Naming emotions, calming strategies, and understanding behavior.",
    "Küçük adımlarla bağımsızlık.": "Building independence one small step at a time.",
    "Becerileri genellemek": "Generalizing Skills",
    "Öğrenilenleri farklı ortam ve kişilerde kullanabilmek.": "Applying learned skills across different settings and people.",
    "Okul ve yeni ortamlara geçiş": "School & New Life Transitions",
    "Okul, ergenlik ve yetişkinliğe hazırlanmak.": "Preparing for school, adolescence, and adulthood.",
    "İlerlemeyi izlemek": "Tracking Progress",
    "Hedefleri gözden geçirmek ve planı güncellemek.": "Reviewing goals and updating your support plan.",

    // ---- All 105 Lesson Titles ----
    "Spektrum bir çizgi değil, bir profildir": "The Spectrum Is a Profile, Not a Line",
    "Rakamlarla otizm": "Autism by the Numbers",
    "Destek düzeyleri ne anlama gelir?": "What Do Support Levels Mean?",
    "Gözlem haftası: çocuğunuzu veriyle tanıyın": "Observation Week: Knowing Your Child Through Data",
    "Önce kendi oksijen maskenizi takın": "Put On Your Own Oxygen Mask First",
    "Uzman ekibiniz ve rolleri": "Your Specialist Team and Their Roles",
    "Türkiye'de destek yolu: genel harita": "Navigating Support Services: Overview Map",
    "Tükenmişliği tanımak": "Recognizing Caregiver Burnout",
    "Mola ve yardım isteme planı": "Respite Breaks and Asking for Help",
    "Doğru bilgiyi seçmek: mucize vaatlerine karşı": "Evaluating Information: Guarding Against Miracle Claims",
    "Belgeler, haklar ve evrak dosyası": "Documents, Rights, and Your Care Binder",
    "Tanıyı karşılamak: duygular bir süreçtir": "Receiving a Diagnosis: Emotions Are a Journey",
    "Aile içinde konuşmak: eş, büyükanne ve büyükbaba": "Talking Within the Family: Partner & Grandparents",
    "Kardeşler: anlatmak ve ortak zaman kurmak": "Siblings: Explaining Autism and Shared Time",
    "Çocuğa tanısını anlatmak": "Talking to Your Child About Their Diagnosis",
    "Görsel gün programı hazırlamak": "Creating a Visual Daily Schedule",
    "Önce-Sonra panosu": "First–Then Board",
    "Küçük adımlarla rutin kurmak": "Building Routines in Small Steps",
    "Haftalık plan ve rutin kartları": "Weekly Plan and Routine Cards",
    "Zamanlayıcılar ve ‘bitti’ kavramı": "Timers and the Concept of 'All Done'",
    "Günlük rutinlerin görsel adımları: diş, banyo, el yıkama": "Visual Steps for Daily Hygiene: Brushing, Bathing & Handwashing",
    "Duyusal tetikleyicileri bulmak": "Identifying Sensory Triggers",
    "Sakin köşe kurmak": "Setting Up a Calm Corner",
    "Yoğun ortamlara hazırlık": "Preparing for Busy Environments",
    "Duyusal profil: arayan mı, kaçınan mı?": "Sensory Profile: Seeker or Avoider?",
    "Ses, ışık ve kalabalık: pratik uyarlamalar": "Sound, Light, and Crowds: Practical Adaptations",
    "Kıyafet, hijyen ve dokular": "Clothing, Hygiene, and Textures",
    "Geçişten önce uyarı vermek": "Giving Warnings Before Transitions",
    "Beklenmedik değişikliklere hazırlık": "Preparing for Unexpected Changes",
    "Uyku düzeni": "Sleep Patterns & Rhythm",
    "Uyku ortamını hazırlamak": "Setting Up the Sleep Environment",
    "Akşam rutini: görsel uyku programı": "Bedtime Routine: Visual Sleep Schedule",
    "Gece uyanmaları ve erken uyanma": "Night Wakings and Early Rising",
    "Melatonin ve ilaç sorusu: hekimle birlikte karar": "Melatonin & Medication: Deciding Together With a Physician",
    "Evde güvenlik turu": "Home Safety Walkthrough",
    "Kaçma ve kaybolma riski": "Wandering and Elopement Safety",
    "Su güvenliği ve yüzme": "Water Safety and Swimming",
    "Acil durum planı ve çevreyle paylaşım": "Emergency Plan and Sharing With Your Community",
    "Ekran zamanını gözlemlemek": "Observing Screen Time Patterns",
    "Teknolojiyi öğrenme aracına çevirmek": "Turning Technology Into a Learning Tool",
    "Ekranı bırakma: geçişi kolaylaştırmak": "Stepping Away From Screens: Easier Transitions",
    "İletişim merdiveni: çocuğunuz hangi basamakta?": "The Communication Ladder: Where Is Your Child?",
    "Çocuğun peşinden gitmek": "Following Your Child's Lead",
    "Seçenek sunarak iletişim": "Encouraging Communication by Offering Choices",
    "Resimle iletişim ve alternatif araçlar (AAC)": "Picture Communication and AAC Tools",
    "Cümle genişletme": "Expanding Sentences",
    "Sohbeti sürdürmek ve akran ilişkileri": "Maintaining Conversations and Peer Relationships",
    "PECS: resim değişimiyle iletişim, aşama aşama": "PECS: Picture Exchange Communication Step by Step",
    "Jestler, işaretler ve beden dili": "Gestures, Pointing, and Body Language",
    "Ekolali: tekrarlanan sözcükler ne anlatır?": "Echolalia: What Do Repeated Words Mean?",
    "Konuşmayı destekleyen günlük rutinler": "Daily Routines That Encourage Speech",
    "İletişim panosu tasarlamak (AAC)": "Designing a Communication Board (AAC)",
    "Sıra alma oyunları": "Turn-Taking Games",
    "Birlikte bakmak ve paylaşmak": "Looking Together and Sharing Attention",
    "Akranlarla ilk buluşmalar": "First Playdates With Peers",
    "Oyunun aşamaları: yan yana oynamaktan birlikte oynamaya": "Stages of Play: From Parallel to Cooperative Play",
    "Kardeşler ve akranlarla yapılandırılmış oyun": "Structured Play With Siblings and Peers",
    "Sosyal hikâyeler: yazmak ve kullanmak": "Social Stories: Writing and Using Them",
    "Video modelleme": "Video Modeling",
    "Ergenlikte arkadaşlık ve sosyal ipuçları": "Friendship and Social Cues in Adolescence",
    "Zorbalıktan korunmak ve kendini savunmak": "Preventing Bullying and Self-Advocacy",
    "Duygu kartlarıyla çalışmak": "Working With Emotion Cards",
    "Davranış bir mesajdır: ABC ile anlamak": "Behavior Is Communication: Understanding With ABC",
    "Sakinleşme araç kutusu": "Building a Calming Toolkit",
    "Kriz anında ne yapmalı?": "What to Do During a Crisis",
    "Kaygıyı fark etmek": "Recognizing Anxiety",
    "Nefes ve topraklama: iki basit beceri": "Breathing and Grounding: Two Simple Skills",
    "Duygu termometresi": "The Emotion Thermometer",
    "Trafik ışığı: dur, nefes al, devam et": "Traffic Light Method: Stop, Breathe, Go",
    "Aşırı yüklenme ve kapanma: ne olur, ne yapılır?": "Overload and Shutdown: What Happens & How to Help",
    "Tantrum ile meltdown: aynı şey değil": "Tantrum vs. Meltdown: Knowing the Difference",
    "Pekiştirme ilkeleri: neyi, ne zaman, nasıl ödüllendirmeli?": "Reinforcement Principles: What, When & How to Reward",
    "Jeton sistemi: kurulum ve sürdürme": "Token Economy: Setting Up and Maintaining",
    "Kaygı ve korkularla çalışmak": "Working Through Anxiety and Fears",
    "Sakin şişe ve vücut taraması": "Calm-Down Jar and Body Scan",
    "Ne zaman uzmana başvurmalı? Kendine zarar ve ciddi davranışlar": "When to Seek Urgent Help: Self-Injury & Severe Behaviors",
    "Becerileri küçük adımlara bölmek": "Breaking Skills Into Small Steps (Task Analysis)",
    "Tuvalet eğitimine hazırlık": "Readiness for Toilet Training",
    "Güvenlik becerileri": "Everyday Safety Skills",
    "Seçici yeme: baskısız yaklaşım": "Selective Eating: A Low-Pressure Approach",
    "Bağımsızlığa doğru: özgüven ve kendini savunma": "Toward Independence: Confidence and Self-Advocacy",
    "Diş fırçalama ve ağız bakımı": "Toothbrushing and Oral Care",
    "Giyinme: zincirleme öğretim": "Getting Dressed: Chaining Technique",
    "Banyo ve kişisel bakım rutini": "Bathing and Personal Care Routine",
    "Yemek masası: oturmak, beklemek, birlikte yemek": "Mealtime: Sitting, Waiting, and Eating Together",
    "Alışveriş, ulaşım ve toplum içinde beceriler": "Shopping, Transit, and Community Skills",
    "Para, zaman ve planlama becerileri": "Money, Time, and Planning Skills",
    "Hareket, spor ve motor beceriler": "Movement, Sports, and Motor Skills",
    "Sağlık hizmetleri: doktor ve diş hekimi ziyareti": "Healthcare Visits: Doctor and Dentist Appointments",
    "Evden dışarıya: genelleme": "From Home to the World: Generalization",
    "Başarıyı kutlamak": "Celebrating Progress",
    "Tatil ve yaz dönemi: öğrenileni korumak": "Holidays and Summer: Maintaining Learned Skills",
    "Okula hazırlık": "School Readiness",
    "Ergenlik ve mahremiyet": "Adolescence and Privacy",
    "Yetişkinliğe geçiş planı": "Transition Planning for Adulthood",
    "BEP toplantısına hazırlanmak": "Preparing for an IEP Meeting",
    "Okul-aile iletişim defteri": "Home–School Communication Log",
    "Okul günü ve geçişler": "The School Day and Transitions",
    "Ödev, sınav ve öğrenme desteği": "Homework, Exams, and Learning Support",
    "Ergenlikte beden değişimleri ve hijyen": "Body Changes and Hygiene in Adolescence",
    "İnternet güvenliği ve dijital mahremiyet": "Online Safety and Digital Privacy",
    "Meslek ve bağımsız yaşama hazırlık": "Vocational and Independent Living Preparation",
    "Hedef ölçekleme ile ilerlemeyi görmek": "Tracking Progress With Goal Attainment Scaling",
    "Yıllık gözden geçirme ve yeni hedefler": "Annual Review and Setting New Goals",
    "Plato ve gerileme: ne zaman endişelenmeli?": "Plateaus and Regression: When to Be Concerned?",

    // ---- Specialist Directory (/uzmanlar/) ----
    "Spektra Uzmanları": "Spektra Specialists",
    "Aileler için onaylı uzman rehberi": "Verified Specialist Directory for Families",
    "Yönetici onayıyla sisteme tanımlanan klinisyen ve eğitim uzmanlarının profillerini inceleyebilir, uzmanınızla paylaşılan profil bağlantısını doğrudan açabilirsiniz.":
      "Browse profiles of administrator-verified clinicians and educational specialists, or open a direct profile link shared by your specialist.",
    "Tüm uzmanlıklar": "All specialties",
    "Tüm şehirler": "All cities",
    "Onaylı uzman profilleri yükleniyor…": "Loading verified specialist profiles…",
    "Henüz yayınlanmış uzman profili yok.": "No published specialist profiles yet.",
    "Linki kopyala": "Copy Link",
    "Link kopyalandı ✓": "Link copied ✓",
    "Uzman Rehberi'ni aç ↗": "Open Specialist Directory ↗",
    "Tüm uzmanlara dön": "Back to All Specialists",
    "Onaylı Uzman": "Verified Specialist",
    "Çalışma alanları": "Focus Areas",
    "Çalışma alanı": "Focus Area",
    "İletişim / Randevu": "Contact / Appointments",
    "Web sitesi": "Website",
    // Specialties & Areas
    "Çocuk ve Ergen Psikiyatrisi": "Child & Adolescent Psychiatry",
    "Çocuk Nörolojisi": "Pediatric Neurology",
    "Gelişimsel Pediatri": "Developmental Pediatrics",
    "Klinik Psikolog": "Clinical Psychologist",
    "Özel Eğitim Uzmanı": "Special Education Specialist",
    "Dil ve Konuşma Terapisti": "Speech-Language Pathologist",
    "Ergoterapist": "Occupational Therapist",
    "Tıbbi Farmakoloji / Araştırmacı": "Medical Pharmacology / Researcher",
    "Diğer Sağlık / Eğitim Uzmanı": "Other Healthcare / Education Specialist",
    "Erken tanı & değerlendirme": "Early Diagnosis & Assessment",
    "Aile danışmanlığı": "Family Counseling",
    "İletişim & AAC": "Communication & AAC",
    "Duyusal bütünleme": "Sensory Integration",
    "Özel eğitim & BEP": "Special Education & IEP",
    "Ergenlik & yetişkinlik": "Adolescence & Adulthood",

    // ---- Expert Portal (/expert/) ----
    "Uzman erişimi": "Specialist Access",
    "Yönetici tarafından sisteme tanımlanan": "Sign in with your administrator-approved",
    "hesabınızla giriş yapın. Giriş yaptığınızda kendi uzman profilinizi oluşturabilir ve etiketli veri katkısı verebilirsiniz.":
      "account. Once signed in, you can create your public specialist profile and contribute de-identified clinical data.",
    "Yönetici tarafından yetkilendirilen Gmail hesabınızla giriş yapın; uzman profilinizi oluşturup etiketli veri katkısı verebilirsiniz.":
      "Sign in with your administrator-approved Gmail account to manage your specialist profile and contribute labeled clinical data.",
    "Google (Gmail) ile Uzman Girişi": "Specialist Sign-In with Google (Gmail)",
    "Uzman Google (Gmail) ile Giriş": "Specialist Sign-In with Google (Gmail)",
    "Google (Gmail) ile giriş / hesap değiştir": "Sign in / Switch account with Google (Gmail)",
    "Erişim kodu": "Access Code",
    "Geliştirme / demo erişim kodu (": "Dev / demo access code (",
    "Kod geçersiz.": "Invalid code.",
    "Uzman başvurunuz onay bekliyor; bir yönetici onaylayınca erişebilirsiniz.":
      "Your specialist request is pending admin approval.",
    "Hesabınız ebeveyn rolünde. Uzman erişimi için Hesabım sayfasından başvurun.":
      "Your account has the Parent role. Apply for specialist access from the My Account page.",
    "Uzman oturumu aktif": "Specialist session active",
    "Veri gir": "Enter Data",
    "Eğitimleri incele": "Review Curriculum",
    "Yeni modül öner": "Propose Module",
    "Kayıtları gör": "View Records",
    "Aileyle paylaş": "Share With Family",
    "Uzman profilim": "My Specialist Profile",
    // Curriculum Review & Module Proposal (Specialist & Admin)
    "Yalnızca yönetici görür:": "Admin-only visibility:",
    "Mevcut modül ve dersler hakkında gönderdiğiniz değerlendirmeler diğer uzmanlara veya ailelere gösterilmez. Yalnızca yönetici inceler ve onayladığı önerileri düzenleme kuyruğuna alır.":
      "Your reviews of existing modules and lessons are never shown to other specialists or families. Only administrators review them and move approved suggestions into editing.",
    "Mevcut eğitim modülleri ve dersler": "Existing Learning Modules & Lessons",
    "İncelemek istediğiniz dersi okuyun veya doğrudan değerlendirme formuna seçerek geri bildirim gönderin.":
      "Read any lesson or select a module/lesson to send structured clinical feedback.",
    "Tüm aşamalar": "All phases",
    "Aşama 1 · Anlama": "Phase 1 · Understanding",
    "Aşama 2 · Ortam ve rutin": "Phase 2 · Environment & Routines",
    "Aşama 3 · Beceri geliştirme": "Phase 3 · Skill Building",
    "Aşama 4 · Genelleme": "Phase 4 · Generalization",
    "Eğitim modülleri yükleniyor…": "Loading learning modules…",
    "Modülü değerlendir": "Review Module",
    "İçeriği oku ↗": "Read Lesson ↗",
    "Değerlendir": "Review",
    "Değerlendirme ve geri bildirim": "Clinical Review & Feedback",
    "Klinik değerlendirme ve geri bildirim": "Clinical Review & Feedback",
    "Müfredat gezgini": "Curriculum Explorer",
    "Tümü": "All",
    "İncelenmemiş": "Unreviewed",
    "Değerlendirdiklerim": "Reviewed by me",
    "İçerik okuyucu": "Lesson Reader",
    "Tam sayfa ↗": "Full Page ↗",
    "Sol taraftan herhangi bir dersi seçtiğinizde dersin özeti, ana metni, bilimsel notu, evde uygulama adımları ve kontrol listesi burada açılır; herhangi bir bölüme tek tıkla yorum ve düzeltme önerisi ekleyebilirsiniz.":
      "Select any lesson on the left to read its summary, body, scientific note, home practice steps, and checklist right here — then quote any section to add feedback or revision suggestions.",
    "Ders içeriği yükleniyor…": "Loading lesson content…",
    "Bu bölüme yorum yap ↓": "Comment on this section ↓",
    "Modül özeti": "Module Summary",
    "Değerlendirme kararı": "Review Verdict",
    "✓ Uygun / Onayla": "✓ Appropriate / Approve",
    "✎ Düzeltme Öner": "✎ Suggest Revision",
    "📚 Kaynak Ekle": "📚 Add Citation",
    "⚠ Klinik Uyarı": "⚠ Clinical Caution",
    "Bilimsel doğruluk": "Scientific Accuracy",
    "Aile anlaşılırlığı": "Parent Clarity",
    "Evde uygulanabilirlik": "Home Practicality",
    "İlgili bölüm": "Target Section",
    "Tüm ders / genel": "Entire lesson / general",
    "Kısaca özeti": "In Brief Summary",
    "Ana metin": "Main Body",
    "Evde uygulama": "Home Practice",
    "Anladım mı? oyunları": "Quick Check Games",
    "Kontrol listesi": "Checklist",
    "Mevcut ifade / alıntı (isteğe bağlı)": "Current text / quote (optional)",
    "Önerilen yeni ifade / düzeltme (isteğe bağlı)": "Suggested replacement / edit (optional)",
    "Klinik yorum ve gerekçe *": "Clinical comment & rationale *",
    "Klinik yorum (isteğe bağlı)": "Clinical comment (optional)",
    "Gönder ve sonraki derse geç →": "Submit & Next Lesson →",
    "Değerlendirmeyi geri çek": "Withdraw Review",
    "Bu değerlendirmeyi geri çekmek istediğinize emin misiniz?": "Are you sure you want to withdraw this review?",
    "Yalnızca kendi gönderdiğiniz değerlendirmeler ve yönetici kararları görünür. Onay bekleyenleri geri çekebilirsiniz.":
      "Only your own reviews and admin decisions appear here. You can withdraw pending reviews.",
    "Mevcut ifade (Alıntı)": "Current text (Quote)",
    "Önerilen yeni ifade": "Suggested text",
    "Önerilen ifade:": "Suggested text:",
    "Onayla → Düzenlemeye al & Aç": "Approve → Edit & Open",
    "Öneriyi metne uygula": "Apply Suggestion to Text",
    "Kaydet & Uygulandı ✓": "Save & Mark Applied ✓",
    "Soldan bir modül veya ders seçin": "Select a module or lesson on the left",
    "Değerlendirme türü": "Review Type",
    "Düzeltme / Güncelleme önerisi": "Revision / Update Suggestion",
    "Klinik olarak uygun (Onay)": "Clinically Appropriate (Approve)",
    "Bilimsel kaynak / kanıt ekle": "Add Scientific Citation / Evidence",
    "Klinik uyarı / risk bildirimi": "Clinical Caution / Safety Flag",
    "Klinik uygunluk puanı (isteğe bağlı)": "Clinical Appropriateness Rating (optional)",
    "5 / 5 — Çok uygun": "5 / 5 — Excellent",
    "4 / 5 — Uygun": "4 / 5 — Appropriate",
    "3 / 5 — Kısmen geliştirilebilir": "3 / 5 — Needs minor improvements",
    "2 / 5 — Önemli düzeltme gerekir": "2 / 5 — Needs major revision",
    "1 / 5 — Klinik olarak yeniden yazılmalı": "1 / 5 — Requires clinical rewrite",
    "Yorumunuz ve önerilen düzenleme *": "Your Comment & Suggested Edit *",
    "Bilimsel kaynak / DOI (isteğe bağlı)": "Scientific Reference / DOI (optional)",
    "Yöneticiye gönder": "Send to Admin",
    "Değerlendirmeniz yönetici incelemesine iletildi ✓": "Your review has been submitted for admin review ✓",
    "Gönderdiğim değerlendirmeler": "My Submitted Reviews",
    "Yalnızca kendi gönderdiğiniz değerlendirmeler ve yönetici kararları görünür.":
      "Only your own submitted reviews and admin decisions appear here.",
    "Henüz gönderilmiş değerlendirme yok.": "No reviews submitted yet.",
    "Yönetici onayı bekliyor": "Pending admin review",
    "Düzenlemeye alındı": "Approved for editing",
    "Uygulandı ✓": "Applied ✓",
    "Uygulandı": "Applied",
    "Reddedildi": "Rejected",
    "Onay bekliyor": "Pending approval",
    "Onaylandı · Taslak": "Approved · Draft",
    "Onaylandı (Taslak)": "Approved (Draft)",
    "Onaylandı · Yayında ✓": "Approved · Published ✓",
    "Onaylandı (Yayında)": "Approved (Published)",
    "Düzenleme istendi": "Revision requested",
    "Yönetici notu:": "Admin note:",
    "Yönetici onayı zorunludur:": "Admin approval required:",
    "Oluşturduğunuz yeni eğitim modülü ve dersler doğrudan yayınlanmaz; önce yöneticinin inceleme ve onayına sunulur, onaylandıktan sonra yayına girer.":
      "New education modules and lessons are not published directly; they go to admin review and are published only after approval.",
    "Yeni eğitim modülü oluştur": "Create an Education Module",
    "Modül önerisi hazırla": "Draft a Module Proposal",
    "Aile eğitim portalında eksik gördüğünüz bir konu için modül ve ders taslakları önerin.":
      "Propose a new module and draft lessons for topics you believe should be added to the family portal.",
    "Modül başlığı *": "Module Title *",
    "Aşama *": "Phase *",
    "Gelişim alanı *": "Developmental Domain *",
    "1 · Anlama ve aile iyiliği": "1 · Understanding & Family Wellbeing",
    "2 · Ortam ve rutin": "2 · Environment & Routines",
    "3 · Beceri geliştirme": "3 · Skill Building",
    "4 · Pekiştirme ve genelleme": "4 · Reinforcement & Generalization",
    "Hedef yaş aralığı": "Target Age Group",
    "Hedef destek düzeyi": "Target Support Level",
    "Kısa modül özeti *": "Short Module Summary *",
    "Klinik gerekçe ve bilimsel kaynaklar (isteğe bağlı)": "Clinical Rationale & References (optional)",
    "Modül dersleri *": "Module Lessons *",
    "En az 1 ders taslağı ekleyin; yönetici onayından sonra düzenlenip yayınlanabilir.":
      "Add at least 1 draft lesson; it can be edited and published after admin approval.",
    "+ Yeni ders ekle": "+ Add Lesson",
    "Ders başlığı *": "Lesson Title *",
    "Ders içeriği / klinik yönerge (Markdown)": "Lesson Content / Clinical Guide (Markdown)",
    "Ev kontrol listesi (her satıra bir madde, isteğe bağlı)": "Home Checklist (one item per line, optional)",
    "Yönetici onayına gönder": "Submit for Admin Approval",
    "Yönetici onayına gönderiliyor…": "Submitting for admin approval…",
    "Yeni modül öneriniz yönetici onayına sunuldu ✓ Onaylandıktan sonra yayına alınacaktır.":
      "Your module proposal was submitted for admin review ✓ It will go live once approved.",
    "Önerdiğim modüller": "My Proposed Modules",
    "Yönetici incelemesine gönderdiğiniz yeni modül taslakları ve onay durumları.":
      "New module drafts you submitted and their approval status.",
    "Henüz önerilmiş yeni modül yok.": "No module proposals submitted yet.",
    "Öneriyi geri çek": "Withdraw Proposal",
    "Uzman incelemeleri": "Specialist Reviews",
    "Uzman inceleme & önerileri": "Specialist Reviews & Proposals",
    "Mevcut modül / ders değerlendirmeleri": "Existing Module / Lesson Reviews",
    "Yeni modül önerileri": "New Module Proposals",
    "Bu değerlendirmeleri yalnızca yöneticiler görür. Onayladığınız öneriler ilgili dersi":
      "Only administrators can view these evaluations. Approved suggestions move the target lesson to",
    "İncelemede / Düzenleme": "In Review / Editing",
    "durumuna taşır; tek tıkla içerik düzenleyicisini açıp uygulayabilirsiniz.":
      "status; open the editor with one click to apply changes.",
    "Uzmanların oluşturduğu yeni eğitim modülleri doğrudan yayınlanmaz. İnceleyip":
      "New education modules authored by specialists are never published directly. Review and click",
    "Onayla ve Yayınla": "Approve & Publish",
    "dediğinizde modül ve dersleri canlı müfredata eklenir;":
      "to add the module and its lessons live; or click",
    "Taslak Olarak Onayla": "Approve as Draft",
    "dediğinizde düzenlemek üzere": "to import it for editing under the",
    "sekmesine aktarılır.": "tab.",
    "Düzenleyiciyi aç": "Open in Editor",
    "Onayla → Düzenlemeye al": "Approve → Move to Edit",
    "Onayla ve Yayınla ✓": "Approve & Publish ✓",
    "Taslak olarak onayla": "Approve as Draft",
    "Düzenleme iste": "Request Revision",
    "Reddet": "Reject",
    "Uzman inceleme kararı": "Specialist Review Decision",
    "Modül önerisi kararı": "Module Proposal Decision",
    "Klinik onay": "Clinical Approval",
    "Düzeltme önerisi": "Revision Suggestion",
    "Kaynak önerisi": "Citation Suggestion",
    "Klinik uyarı": "Clinical Caution",
    "Klinik gerekçe:": "Clinical rationale:",
    "Kontrol listesi:": "Checklist:",
    "Kaynak:": "Reference:",
    "Bu filtrede uzman değerlendirmesi bulunmuyor.": "No specialist reviews match this filter.",
    "Bu filtrede yeni modül önerisi bulunmuyor.": "No new module proposals match this filter.",
    "Bu yeni modül ve tüm dersleri onaylanıp doğrudan yayına alınacak. Devam edilsin mi?":
      "This new module and all its lessons will be approved and published live. Continue?",
    "Bu modül önerisini geri çekmek istediğinize emin misiniz?":
      "Are you sure you want to withdraw this module proposal?",
    "Kişisel bilgi olmadan; yaş, cinsiyet, klinik bulgular ve tanı etiketini girin. Fotoğraf eklerseniz yalnızca sayısal özelliklere dönüştürülür, görüntü saklanmaz.":
      "Enter age, sex, clinical findings, and diagnostic label with no personal identifiers. Uploaded photos are converted to numerical features on-device and immediately discarded.",
    "Yaş, cinsiyet, klinik bulgular ve tanı etiketini girin. Fotoğraf sunucuda saklanmaz.":
      "Enter age, sex, clinical findings, and diagnostic label. Photos are never stored on any server.",
    "Kişisel bilgi (ad, soyad, doğum tarihi, kimlik, telefon) girmeyin.":
      "Do not enter personal information (name, date of birth, ID, phone).",
    "Ad, soyad, doğum tarihi, adres, kimlik veya telefon numarası girmeyin.":
      "Do not enter name, date of birth, address, ID number, or phone number.",
    "E-posta, telefon, kimlik numarası veya web adresi içeren metinler reddedilir.":
      "Text containing emails, phone numbers, national IDs, or URLs is rejected.",
    "Tanı ve klinik bulgular": "Diagnosis & Clinical Findings",
    "Tanı etiketi": "Diagnostic Label",
    "Otizm spektrum bozukluğu": "Autism Spectrum Disorder (ASD)",
    "Tipik gelişim / OSB dışı": "Typical Development / Non-ASD",
    "Diğer nörogelişimsel tanı": "Other Neurodevelopmental Diagnosis",
    "Değerlendirme sürüyor / belirsiz": "Under Evaluation / Uncertain",
    "Tanı aracı": "Diagnostic Instrument",
    "DSM-5 klinik görüşme": "DSM-5 Clinical Interview",
    "Destek düzeyi": "Support Level",
    "Destek düzeyi (DSM-5)": "Support Level (DSM-5)",
    "(DSM-5, isteğe bağlı)": "(DSM-5, optional)",
    "(yıl, ondalık olabilir: 3.5)": "(years, decimals allowed: 3.5)",
    "Uzman takma adı": "Clinician Alias",
    "(isteğe bağlı; gerçek ad yazmayın)": "(optional; do not use real name)",
    "Klinik bulgular": "Clinical Findings",
    "Göz teması azlığı": "Reduced eye contact",
    "İsme tepki azlığı": "Reduced response to name",
    "Konuşma gecikmesi": "Speech delay",
    "Basmakalıp hareketler": "Stereotyped movements",
    "Duyusal hassasiyet": "Sensory sensitivity",
    "Ekolali": "Echolalia",
    "Beceri kaybı (regresyon)": "Skill loss (regression)",
    "Ortak dikkat güçlüğü": "Joint attention difficulty",
    "Rutine katı bağlılık": "Rigid adherence to routine",
    "Sınırlı / yoğun ilgi alanları": "Restricted / intense interests",
    "Karşılıklı sosyal etkileşim güçlüğü": "Reciprocal social interaction difficulty",
    "AQ-10 yanıtları (isteğe bağlı)": "AQ-10 Responses (optional)",
    "Ebeveyn yanıtları varsa 10 maddenin tamamını girin; model eğitiminde tablo verisi olarak kullanılır.":
      "If parent responses are available, fill in all 10 items; used as tabular features during training.",
    "Gelişimsel hikâye": "Developmental History",
    "(ilk endişe yaşı, dönüm noktaları, eşlik eden durumlar…)":
      "(age of first concern, milestones, co-occurring conditions…)",
    "Kısa hikâye": "Brief History",
    "Fotoğraf ve Video": "Photo & Video",
    "Fotoğraf / Video": "Photo / Video",
    "Yalnızca fotoğraf, yalnızca klinik video veya her ikisini birden ekleyebilirsiniz. Dosyaların kendisi sunucuya gönderilmez; tarayıcınızda 512 boyutlu sayısal vektör ve duygu dinamikleri çıkarılıp medya hemen atılır.":
      "You may attach a photo, a clinical video, or both. Files are never sent to any server — a 512-dim numerical embedding and emotion dynamics are extracted locally in your browser and the media is discarded immediately.",
    "Yüz Fotoğrafı (JPG / PNG / WebP)": "Face Photo (JPG / PNG / WebP)",
    "Tek kareden 512 boyutlu ResNet-18 vektörü": "512-dim ResNet-18 vector from a single frame",
    "Klinik Video (MP4 / MOV / WebM)": "Clinical Video (MP4 / MOV / WebM)",
    "8 kareden 512 boyutlu ortalama vektör + 6 sınıf duygu akışı":
      "512-dim mean vector across 8 frames + 6-class emotion trajectory",
    "Bu verinin kişisel olarak tanımlanamayacak şekilde hazırlandığını ve paylaşım için gerekli izin/onamların bulunduğunu beyan ederim.":
      "I confirm that this data is de-identified and that all required permissions/consents for sharing are in place.",
    "Katkıyı gönder": "Submit Contribution",
    "Gönderiliyor…": "Submitting…",
    "Fotoğraf analiz ediliyor…": "Analyzing photo…",
    "Video analiz ediliyor…": "Analyzing video…",
    "Tanı etiketi seçiniz.": "Please select a diagnostic label.",
    "Tanı aracını seçiniz.": "Please select a diagnostic instrument.",
    "Teşekkürler": "Thank you",
    "Katkınız kaydedildi.": "Your contribution has been recorded.",
    "Makbuz kodunuz:": "Your receipt code:",
    "Yeni kayıt ekle": "Add Another Record",
    "CSV indir": "Download CSV",
    "Eğitim için düz CSV: etiketler, bulgular, AQ-10 ve 512 boyutlu özellik sütunları.":
      "Flat training CSV: labels, findings, AQ-10 items, and 512-dim feature columns.",
    "Bu kayıt kalıcı olarak silinsin mi?": "Permanently delete this record?",
    "Kayıt silindi.": "Record deleted.",
    "Uzman değerlendirmesini aileyle paylaş": "Share Specialist Assessment With Family",
    "Çocuğu değerlendirdiyseniz destek düzeyini aileye tek kullanımlık bir kodla iletin. Aile kodu eğitim portalına girip kendi onayıyla ekler; kodun içinde kimlik bilgisi yoktur ve 14 gün geçerlidir.":
      "After evaluating a child, share their support level with the family via a one-time code. The family enters it with consent; the code carries no identity data and is valid for 14 days.",
    "Değerlendirme tarihi": "Assessment Date",
    "Not (isteğe bağlı)": "Note (optional)",
    "Paylaşım kodu üret": "Generate Share Code",
    "Kod üretilemedi.": "Could not generate code.",
    "Ürettiğiniz kodlar": "Your Generated Codes",
    "Henüz kod yok.": "No codes yet.",
    "Ailelerle paylaşılabilir uzman kartı": "Shareable Public Specialist Card",
    // ---- Forums (/forum/) ----
    "Spektra Tartışma & Bilgi Paylaşım Alanı": "Spektra Discussion & Knowledge Exchange",
    "Topluluk & Uzman Forumları": "Community & Specialist Forums",
    "Güvenli ve moderasyonlu tartışma ortamı için Google hesabınızla giriş yapın.":
      "Sign in with your Google account to access the moderated community and specialist forums.",
    "Herkese açık (girişli)": "Open to signed-in members",
    "Aile & Topluluk Forumu": "Family & Community Forum",
    "Ailelerin günlük yaşam, iletişim, okul/BEP ve erken belirtiler üzerine yazdığı; uzmanların onaylı rozetle yanıtladığı ortak alan.":
      "A shared space where families discuss daily routines, communication, school/IEP, and early signs, with verified specialist replies.",
    "Günlük yaşam, iletişim, okul/BEP ve erken belirtiler üzerine deneyim paylaşın. Aileler gizlilik için takma ad seçebilir; onaylı uzmanların yanıtları özel rozetle görünür.":
      "Share experiences on daily life, communication, school/IEP, and early signs. Families may use an optional nickname; verified specialists appear with a badge.",
    "Yalnızca onaylı uzmanlar": "Verified specialists only",
    "Kapalı Uzman Teknik Forumu": "Private Specialist Technical Forum",
    "Uzman Teknik Forumu": "Specialist Technical Forum",
    "Kapalı Uzman / Teknik Forum": "Private Specialist / Technical Forum",
    "Kapalı Uzman / Teknik Alan": "Private Specialist / Technical Space",
    "Klinik ölçekler, müdahale protokolleri, yapay zeka modelleri, müfredat ve anonim vaka tartışmaları için kapalı uzman alanı.":
      "Private space for verified specialists to discuss clinical scales, protocols, AI screening models, curriculum, and de-identified cases.",
    "Klinik ölçekler, müdahale protokolleri, yapay zeka tarama modelleri, müfredat tasarımı ve kimliksizleştirilmiş vaka yaklaşımlarının tartışıldığı kapalı alan.":
      "Private forum for clinical scales, intervention protocols, AI screening models, curriculum design, and de-identified case discussions.",
    "Klinik değerlendirme ölçekleri, müdahale protokolleri, yapay zeka modelleri, müfredat ve anonim vaka tartışmaları için onaylı uzman alanı.":
      "Verified specialist space for clinical assessment scales, protocols, AI models, curriculum, and de-identified case discussions.",
    "Google (Gmail) ile Giriş Yap": "Sign in with Google (Gmail)",
    "Diğer giriş seçenekleri": "Other sign-in options",
    "Spektra Topluluk": "Spektra Community",
    "Sorularınızı paylaşın, diğer ailelerle deneyim alışverişi yapın ve onaylı uzman görüşlerine ulaşın.":
      "Ask questions, share experiences with other families, and receive verified specialist perspectives.",
    "+ Yeni başlık aç": "+ New Thread",
    "Açık topluluk": "Open community",
    "✓ Yetkili erişim": "✓ Verified access",
    "🔒 Onaylı uzmanlar": "🔒 Verified specialists",
    "Bu forum yalnızca onaylı uzmanlara açıktır": "This forum is restricted to verified specialists",
    "Klinik değerlendirme ölçekleri, müdahale protokolleri, yapay zeka tarama modelleri ve anonim vaka yaklaşımlarının tartışıldığı bu alana erişmek için yönetici tarafından onaylanmış uzman hesabınız olmalıdır.":
      "Access to clinical scales, intervention protocols, AI screening models, and de-identified case discussions requires an administrator-approved specialist account.",
    "Uzman erişimi başvurusu yap": "Apply for specialist access",
    "Aile & Topluluk Forumuna dön": "Back to Family & Community Forum",
    "Uzman Teknik Forumuna dön": "Back to Specialist Technical Forum",
    "Yeni başlık oluştur": "Create New Thread",
    "Topluluk Forumunda yeni başlık aç": "Start a Thread in Community Forum",
    "Uzman Teknik Forumunda yeni başlık aç": "Start a Thread in Specialist Technical Forum",
    "Vazgeç ✕": "Cancel ✕",
    "Kategori *": "Category *",
    "Etiketler (virgülle ayırın, isteğe bağlı)": "Tags (comma-separated, optional)",
    "örn. AQ-10, duyusal, erken-tanı": "e.g., AQ-10, sensory, early-screening",
    "Başlık *": "Title *",
    "Konuyu özetleyen açık ve net bir başlık yazın…": "Write a clear, descriptive title…",
    "Mesaj içeriği *": "Message *",
    "Sorunuzu, deneyiminizi veya teknik notunuzu yazın… (Satır içi kod için `kod` biçimini kullanabilirsiniz)":
      "Write your question, experience, or technical note… (Use `code` for inline code)",
    "KVKK & Gizlilik Hatırlatması:": "Privacy & Data Notice:",
    "Çocuğun gerçek adı, TC kimlik, telefon, adres veya yüz fotoğrafı paylaşmayın. Klinik vakaları yalnızca kimliksizleştirilmiş (yaş grubu, genel belirtiler) bilgilerle aktarın.":
      "Never share a child's real name, ID number, phone, address, or face photo. Discuss clinical cases using de-identified details only.",
    "Başlığı yayınla": "Publish Thread",
    "Yayınlanıyor…": "Publishing…",
    "Başlık, içerik, yazar veya etiket ara…": "Search title, body, author, or tags…",
    "En güncel": "Most recent",
    "En çok yanıtlanan": "Most replies",
    "En faydalı": "Most helpful",
    "Çözülenler": "Resolved",
    "Tümü": "All",
    "Başlıklar yükleniyor…": "Loading threads…",
    "Bu forumda henüz başlık açılmamış.": "No threads in this forum yet.",
    "İlk başlığı siz açın": "Start the first thread",
    "Bu filtreye uyan başlık bulunamadı.": "No threads match this filter.",
    "Erken Belirtiler & Tarama": "Early Signs & Screening",
    "Günlük Yaşam & Rutinler": "Daily Life & Routines",
    "İletişim & Oyun": "Communication & Play",
    "Okul, BEP & Haklar": "School, IEP & Rights",
    "Aile Dayanışması": "Family Support",
    "Genel Soru": "General Question",
    "Klinik Değerlendirme & Ölçekler": "Clinical Assessment & Scales",
    "Müdahale & Protokoller": "Interventions & Protocols",
    "Yapay Zeka & Tarama Modelleri": "AI & Screening Models",
    "Müfredat & Eğitim Tasarımı": "Curriculum & Lesson Design",
    "Vaka Yaklaşımı (Anonim)": "Case Discussion (De-identified)",
    "Araştırma & Yayın": "Research & Publications",
    "✓ Yönetici · Uzman": "✓ Admin · Specialist",
    "✓ Onaylı Uzman": "✓ Verified Specialist",
    "Takma ad": "Nickname",
    "Onaylı uzman profilinizle paylaşım yapıyorsunuz.": "Posting with your verified specialist profile.",
    "Görünecek ad / Takma ad:": "Display name / Nickname:",
    "📌 Sabit": "📌 Pinned",
    "✓ Çözüldü": "✓ Resolved",
    "🔒 Kilitli": "🔒 Locked",
    "Çözüldü işaretle": "Mark Resolved",
    "Bağlantıyı kopyala": "Copy link",
    "Başlığı sil": "Delete thread",
    "Yönetici moderasyonu:": "Admin moderation:",
    "📌 Sabitle": "📌 Pin",
    "📌 Sabitlemeyi kaldır": "📌 Unpin",
    "🔒 Kilitle": "🔒 Lock",
    "🔓 Kilidi aç": "🔓 Unlock",
    "Uzman profili →": "Specialist profile →",
    "Henüz yanıt yazılmamış. İlk yanıtı siz paylaşabilirsiniz.": "No replies yet. Be the first to reply.",
    "🔒 Bu başlık yönetici tarafından kilitlenmiştir; yeni yanıt eklenemez.":
      "🔒 This thread has been locked by an administrator; new replies are disabled.",
    "Yanıt yaz": "Write a Reply",
    "Yanıtınız *": "Your reply *",
    "Yapıcı, destekleyici veya teknik yanıtınızı yazın…": "Write a constructive, supportive, or technical reply…",
    "KVKK Hatırlatması:": "Privacy Notice:",
    "Kişisel kimlik bilgisi, telefon veya fotoğraf paylaşmayın.": "Do not share personal identifiers, phone numbers, or photos.",
    "Yanıtı gönder": "Post Reply",
    "Teknik Forum ↗": "Technical Forum ↗",
    "Forum moderasyonu": "Forum Moderation",
    "Topluluk & Uzman Ekosistemi": "Community & Specialist Ecosystem",
    "Canlı tartışmalar, onaylı profiller ve klinik bilgi paylaşımı":
      "Live discussions, verified specialist profiles, and clinical knowledge exchange",
    "Aktif topluluk": "Active community",
    "Kapalı teknik alan": "Private technical space",
    "Onaylı rehber": "Verified directory",
    "Foruma katıl →": "Join the forum →",
    "Teknik foruma geç →": "Open technical forum →",
    "Uzmanları incele →": "Browse specialists →",
    "Günlük yaşam, iletişim, okul/BEP ve erken belirtiler üzerine deneyim paylaşın; onaylı uzman yanıtlarına ulaşın.":
      "Share experiences on daily life, communication, school/IEP, and early signs, and read verified specialist replies.",
    "Klinik ölçekler, müdahale protokolleri, yapay zeka modelleri ve anonim vaka yaklaşımlarının tartışıldığı uzman alanı.":
      "Private specialist space for clinical scales, protocols, AI models, and de-identified case discussions.",
    "Yönetici onaylı çocuk psikiyatrisi, özel eğitim, dil-konuşma ve gelişim uzmanlarının profillerini inceleyin.":
      "Explore verified child psychiatry, special education, speech-language, and developmental specialist profiles.",
    "↻ Yenile": "↻ Refresh",
    "Tüm forumlar": "All forums",
    "Forumu aç ↗": "Open Forum ↗",
    "Başlık, kategori veya yazar ara…": "Search title, category, or author…",
    "Sabiti kaldır": "Unpin",
    "Sabitle": "Pin",
    "Kilidi aç": "Unlock",
    "Kilitle": "Lock",
    "Henüz forum başlığı bulunmuyor.": "No forum threads yet.",
    "Araştırma prototipi. Forum paylaşımları bilgilendirme ve mesleki dayanışma amaçlıdır; tıbbi tanı veya acil müdahale yerine geçmez.":
      "Research prototype. Forum posts are for informational and peer-support purposes only and do not replace medical diagnosis or emergency care.",
    "Profil fotoğrafı (isteğe bağlı)": "Profile Photo (optional)",
    "İsteğe bağlı. Fotoğraf eklenmezse profil kartınızda varsayılan yer tutucu gösterilir.":
      "Optional. If no photo is added, a default placeholder is shown on your profile card.",
    "Fotoğraf ekle": "Add Photo",
    "Fotoğrafı değiştir": "Change Photo",
    "Fotoğrafı kaldır": "Remove Photo",
    // ---- Compact Navbar & Specialist-Only Forum ----
    "Tarama": "Screening",
    "Eğitim": "Learning",
    "Modüller": "Modules",
    "Uzmanlar": "Specialists",
    "Araştırma": "Research",
    "Uzman": "Specialist",
    "Uzman forumu": "Specialist Forum",
    "Uzman Araçları": "Specialist Tools",
    "Ahmet Altun Ana Sitesi": "Ahmet Altun Main Website",
    "Bilgi, Eğitim & Uzman Ağı": "Knowledge, Learning & Specialist Network",
    "Onaylı uzman profilleri, 105 derslik aile eğitimi ve şeffaf araştırma verileri":
      "Verified specialist profiles, 105-lesson family learning, and transparent research data",
    "105 ücretsiz ders": "105 free lessons",
    "Eğitim Modülleri Kataloğu": "Learning Modules Catalog",
    "İletişim, sosyal etkileşim, duyusal düzenleme, davranış ve günlük yaşam için 4 aşamalı kanıta dayalı eğitim kütüphanesi.":
      "4-stage evidence-based library covering communication, social interaction, sensory regulation, behavior, and daily living.",
    "Modülleri keşfet →": "Explore modules →",
    "Açık bilim": "Open science",
    "Araştırma & Model Panosu": "Research & Model Dashboard",
    "AQ-10 ve yapay zeka destekli tarama modelinin doğrulama metrikleri, açık protokol ve metodoloji şeffaflığı.":
      "Validation metrics, open protocol, and methodology transparency for AQ-10 and the AI-assisted screening model.",
    "Panoyu incele →": "View dashboard →",
    "Uzman veri alanı, kapalı uzman teknik forumu ve içerik yönetimi için Google ile giriş yapın; rolünüze göre menüde açılır.":
      "Sign in with Google for the specialist workspace, private specialist forum, and content management; menu items unlock by role.",
    "🔒 Yalnızca Onaylı Uzmanlara Açık": "🔒 Verified Specialists Only",
    "Bu forum halka açık değildir. Yönetici tarafından yetkilendirilmiş klinisyen ve eğitim uzmanları Google hesaplarıyla giriş yaparak teknik tartışmalara katılabilir.":
      "This forum is not public. Clinicians and educational specialists approved by an administrator can sign in with Google to join technical discussions.",
    "Klinik Ölçek & Protokoller": "Clinical Scales & Protocols",
    "AQ-10, M-CHAT, DSM-5 basamakları ve kanıta dayalı müdahale yaklaşımları.":
      "AQ-10, M-CHAT, DSM-5 levels, and evidence-based intervention approaches.",
    "Yapay Zeka & Müfredat": "AI & Curriculum",
    "Tarama modelleri, veri kalitesi ve 105 derslik eğitim müfredatının geliştirilmesi.":
      "Screening models, data quality, and improving the 105-lesson curriculum.",
    "Kimliksiz Vaka Paylaşımı": "De-identified Case Discussions",
    "Kişisel veri içermeyen meslektaş değerlendirmeleri ve bilimsel yayın fikirleri.":
      "Peer reviews without personal identifiers and academic publication ideas.",
    "Uzman Hesabıyla Giriş Yap": "Sign in with Specialist Account",
    "Ana sayfaya dön": "Back to Home",
    "🔒 Kapalı Uzman Alanı": "🔒 Private Specialist Area",
    "Uzman Teknik Forumu, yalnızca yönetici tarafından onaylanmış klinisyen ve eğitim uzmanlarının mesleki ve teknik değerlendirmeleri içindir. Uzmansanız hesabınızdan yetki başvurusunda bulunabilirsiniz.":
      "The Specialist Technical Forum is restricted to verified clinicians and educators. If you are a specialist, you can request access from your account.",
    "Uzman erişimine başvur": "Request Specialist Access",
    "Uzman Teknik Forumu moderasyonu": "Specialist Forum Moderation",
    "Uzman forumunu aç ↗": "Open Specialist Forum ↗",
    "Başlık, kategori veya uzman ara…": "Search title, category, or specialist…",
    "Henüz uzman forumu başlığı bulunmuyor.": "No specialist forum threads yet.",
    "İlk teknik başlığı siz açın": "Start the first technical thread",
    "Uzman teknik forumunda henüz başlık açılmamış.": "No threads in the specialist technical forum yet.",
    "Henüz yanıt yazılmamış. İlk meslektaş görüşünü siz paylaşabilirsiniz.": "No replies yet. Share the first peer perspective.",
    "Klinik ya da teknik değerlendirmenizi yazın…": "Write your clinical or technical perspective…",
    "Gizlilik & Etik Hatırlatması:": "Privacy & Ethics Reminder:",
    "Gizlilik Hatırlatması:": "Privacy Reminder:",
    "Danışan kimlik bilgisi, telefon veya fotoğraf paylaşmayın.": "Do not share client identifiers, phone numbers, or photos.",
    "Araştırma prototipi. Uzman forumu mesleki bilgi paylaşımı ve akademik iş birliği amaçlıdır.":
      "Research prototype. The specialist forum is for peer knowledge sharing and academic collaboration.",
    // ---- Spektra Brand & Showcase ----
    "Spektra — Erken fark etmek, birlikte öğrenmek": "Spektra — Notice Early, Learn Together",
    "Spektra · Yeni Marka Kimliği": "Spektra · New Brand Identity",
    "21 saniyede Spektra'yı keşfedin": "Discover Spektra in 21 Seconds",
    "16:9 Yatay Film": "16:9 Landscape Video",
    "9:16 Dikey Reels": "9:16 Vertical Reels",
    "Tanıtım Filmini İzle": "Watch Promo Film",
    "Erken fark etmek, birlikte öğrenmek": "Notice early, learn together",
    "Her çocuk benzersiz, her adım değerli.": "Every child is unique, every step matters.",
    "Lansman Afişi (16:9 · QR Kodlu)": "Launch Poster (16:9 · with QR)",
    "Story / Dikey Afiş (9:16 · QR Kodlu)": "Story / Vertical Poster (9:16 · with QR)",
    "Reels / Shorts Videosunu İndir (60fps)": "Download Reels / Shorts Video (60fps)",
    "Görüntüle ↗": "View ↗",
    "Fotoğraf hazırlanıyor…": "Preparing photo…",
    "Fotoğraf yüklendi. Değişikliği yayınlamak için profili kaydedin.":
      "Photo uploaded. Save your profile to publish the change.",
    "Kayıtlı profil fotoğrafınız gösteriliyor.": "Showing your saved profile photo.",
    "Fotoğraf kaldırıldı — kaydettiğinizde varsayılan yer tutucu gösterilir.":
      "Photo removed — saving will restore the default placeholder.",
    "Fotoğraf yüklenemedi; varsayılan yer tutucu gösteriliyor.":
      "Could not load photo; showing default placeholder.",
    "Lütfen PNG, JPG veya WebP formatında bir fotoğraf seçin.":
      "Please select an image in PNG, JPG, or WebP format.",
    "Geçerli bir görüntü dosyası okunamadı.": "Could not read a valid image file.",
    "Fotoğraf işlenemedi.": "Could not process photo.",
    "Profil fotoğrafı önizlemesi": "Profile photo preview",
    "Uzman profil fotoğrafı": "Specialist profile photo",
    "Oluşturduğunuz profil onaylı uzman statünüzle birlikte ailelere açık":
      "Your profile will be published with verified specialist status in the public",
    "'nde yayınlanır ve doğrudan paylaşabileceğiniz size özel bir profil bağlantısı üretilir.":
      "with a direct profile link you can share with families.",
    "Ad ve Soyad *": "Full Name *",
    "Unvan": "Title",
    "Uzmanlık alanı *": "Specialty *",
    "Kurum / Üniversite / Klinik": "Institution / University / Clinic",
    "Şehir": "City",
    "Kısa biyografi ve klinik yaklaşım": "Short Bio & Clinical Approach",
    "Ailelerle paylaşılacak e-posta (isteğe bağlı)": "Public Contact Email (optional)",
    "Randevu / Klinik iletişim bilgisi": "Appointment / Clinic Contact",
    "Web sayfası (isteğe bağlı)": "Website (optional)",
    "Ailelere açık Uzman Rehberi'nde yayınla": "Publish in Public Specialist Directory",
    "— onaylı uzman profilim aileler tarafından görüntülenebilir ve linkle paylaşılabilir.":
      "— my verified specialist profile is visible to families and shareable via link.",
    "Profili kaydet ve yayınla": "Save & Publish Profile",
    "Ailelerle paylaşılabilir profil bağlantınız": "Your shareable profile link for families",
    "Bu bağlantıyı danışan ailelerinize WhatsApp, e-posta veya QR ile gönderebilirsiniz:":
      "You can share this link with families via WhatsApp, email, or QR code:",
    "Profiliniz bulut veritabanına kaydedildi ve ailelere açıldı ✓":
      "Profile saved to cloud database and published for families ✓",
    "Profiliniz kaydedildi ✓ (Bulut senkronizasyonu için Firestore kuralları etkinleştirilmelidir.)":
      "Profile saved ✓ (Enable Firestore rules for cloud sync.)",
    // Dictate.js
    "Sesle yazdırmayı kullanmak istiyorum.": "I want to use voice dictation.",
    "Konuşmam, tarayıcımın sağlayıcısının sunucularında yazıya çevrilir. Çocuğun adını, kimlik, telefon ya da e-posta bilgisini":
      "My speech is transcribed by my browser vendor's servers. I will",
    "söylemeyeceğim": "not speak",
    "🎤 Konuşarak yaz": "🎤 Dictate",
    "Dinleniyor…": "Listening…",
    "Noktalama için “nokta”, “virgül”, “soru işareti”, “yeni satır” diyebilirsiniz. Kişisel veri içeren bölümler metne eklenmez.":
      "Say 'period', 'comma', 'question mark', or 'new line' for punctuation. Segments containing personal data are filtered out.",
    "Bu tarayıcı sesle yazdırmayı desteklemiyor (Chrome, Edge veya Safari deneyin). Metni elle yazabilirsiniz.":
      "This browser does not support voice dictation (try Chrome, Edge, or Safari). You can type manually.",
    "Kişisel veri içeren bir bölüm eklenmedi. Lütfen bilgi vermeden anlatın.":
      "A segment containing personal info was skipped. Please continue without identifiers.",
    "Mikrofon izni verilmedi.": "Microphone permission was denied.",
    "Konuşma tanıma bu tarayıcıda kapalı.": "Speech recognition is disabled in this browser.",
    "Ses algılanmadı.": "No speech detected.",
    "Ağ hatası: konuşma tanıma servisine ulaşılamadı.": "Network error: speech recognition service unreachable.",
    "Konuşma tanıma durdu.": "Speech recognition stopped.",

    // ---- Research Dashboard (/research/) ----
    "Önce izin.": "Consent first.",
    "Sonra yöntem.": "Then methodology.",
    "Güvenli araştırma altyapısı": "Safe Research Infrastructure",
    "Bu prototip yüz görüntülerinden kişisel otizm tahmini üretmez. Çevrimdışı model akışı yalnızca yetkilendirilmiş veriyle, toplu araştırma değerlendirmesi için tasarlanmıştır; tanı, tarama, triyaj veya bireysel karar aracı değildir.":
      "This prototype does not produce personal autism diagnoses from facial images. The offline modeling pipeline is designed strictly for aggregate research evaluation on authorized datasets — not for diagnosis, clinical triage, or individual decisions.",
    "“Teknik bir metrik, klinik geçerlilik veya bireysel tanı anlamına gelmez.”":
      "“A technical metric does not imply clinical validity or an individual diagnosis.”",
    "Güncel proje durumu": "Current Project Status",
    "Genel bakış": "Overview",
    "Veri ve modeller": "Data & Models",
    "Araştırma demosu": "Research Demo",
    "İş akışı": "Workflow",
    "Hazırlık durumu": "Readiness",
    "Proje dosyaları": "Project Files",
    "Etik ve klinik inceleme": "Ethics & Clinical Review",
    "Uygulama durumu": "Implementation Status",
    "Gerçek dosya ve kayıt durumuna göre; tamamlanmayan işler tamamlandı gösterilmez.":
      "Based on live file and registry status; incomplete items are never marked done.",
    "Canlı dosya kontrolü": "Live File Check",
    "Ham / işlenmiş görseller (diskte)": "Raw / processed images (on disk)",
    "0 dosya": "0 files",
    "ASD 6.232 + duygu 10.929 görev kaydı · diskte 0 görsel dosya":
      "6,232 ASD + 10,929 emotion task records · 0 image files on disk",
    "Güvenlik ve metrik testleri": "Safety & Metric Tests",
    "18 test": "18 tests",
    "Eski test doğruluğu": "Legacy Test Accuracy",
    "Eski, görsel bazlı bölme": "Legacy, image-level split",
    "Doğrulanmış test metriği": "Validated Test Metric",
    "Veri bekleniyor": "Awaiting data",
    "Henüz değerlendirme çalıştırılmadı": "No evaluation run yet",
    "Uzman onayı kaydı": "Specialist Review Sign-off",
    "İnceleme bekliyor": "Pending review",
    "Veri ve katılımcı koruması": "Data & Participant Protection",
    "Model ve değerlendirme": "Model & Evaluation",
    "Uzman ve etik incelemesi": "Specialist & Ethics Review",
    "Veri kümeleri ve model sonuçları": "Datasets & Model Results",
    "Birden çok kaynaktan birleştirilen, hash ile tekilleştirilmiş görseller ve eğitilen modellerin ayrılmış test kümesi sonuçları.":
      "Multi-source deduplicated datasets and held-out test set metrics for trained models.",
    "Birleştirilmiş görsel kayıtları": "Merged Image Records",
    "Veri seti": "Dataset",
    "Otizm / tipik gelişim sınıflandırması": "Autism / Typical Development Classification",
    "Duygu tanıma (6 sınıf)": "Emotion Recognition (6-Class)",
    "Test doğruluğu": "Test Accuracy",
    "Makro F1": "Macro F1",
    "Çalışan checkpoint:": "Active checkpoint:",
    "dee7d926b335 · test metriğiyle SHA-256 eşleşiyor": "dee7d926b335 · SHA-256 matches test metric",
    "Test bölme yöntemi:": "Test split method:",
    "90.4% sonucu eski görsel-bazlı test bölmesinden; bu checkpoint’in yakın-kopya gruplu yöntemle eğitildiği doğrulanmamıştır.":
      "The 90.4% figure comes from a legacy image-level split; near-duplicate group-aware training has not yet been verified for this checkpoint.",
    "Yeni, gruplu eğitim checkpoint’i bulunmuyor.": "No new group-split training checkpoint yet.",
    "Demo yalnızca araştırma amaçlıdır": "Demo is for research purposes only",
    "Demolar model çıktısı üretir; tanı, tarama veya klinik karar aracı değildir.":
      "Demos output experimental model predictions; they are not diagnostic, screening, or clinical decision tools.",
    "Multimodal tarama desteği": "Multimodal Screening Support",
    "10 kısa soru + isteğe bağlı yüz fotoğrafı. Anket ve görüntü modelleri geç füzyonla birleştirilir (ağırlık: yüz 0.55 / anket 0.45). Sonuç tarama destek skorudur, tanı değildir.":
      "10 short questions + optional face photo. Tabular and vision models are combined via late fusion (weights: face 0.55 / survey 0.45). Output is a screening support score, not a diagnosis.",
    "Tarama destek anketi (AQ-10 Çocuk)": "Screening Support Questionnaire (AQ-10 Child)",
    "yüz fotoğrafı ekleyerek multimodal füzyonu etkinleştirin.":
      "add a face photo to enable multimodal fusion.",
    "Anketi doldurup Değerlendir'e basın.": "Complete the questionnaire and click Evaluate.",
    "Risk bandı:": "Risk band:",
    "Multimodal füzyon (yüz + anket) uygulandı.": "Multimodal fusion (face + questionnaire) applied.",
    "Yalnızca anket modeli kullanıldı (fotoğraf eklenmedi).": "Questionnaire model only (no photo attached).",
    "Bu skor bir tarama destek göstergesidir; tıbbi tanı değildir. Yüksek skor, uzman değerlendirmesi önerisi anlamına gelir. Model performansı: birleşik test doğruluğu %92 (eşleştirilmiş yerel test kümesi).":
      "This score is a screening support indicator, not a medical diagnosis. Elevated scores suggest specialist consultation. Combined local test accuracy: 92%.",
    "ASD görsel sınıflandırma demosu (araştırma prototipi)": "ASD Vision Classification Demo (Research Prototype)",
    "Bir yüz fotoğrafı yükleyin; model autistic / non_autistic olasılıkları döndürür.":
      "Upload a face photo; the model returns experimental autistic / non_autistic probabilities.",
    "ASD sınıflandırma demosu model olasılığı üretir; tanı, tarama veya risk sonucu değildir. Kişiler hakkında karar vermek için kullanılamaz.":
      "The ASD classification demo produces model probabilities only; it is not a diagnosis, screening, or risk assessment and cannot be used to make decisions about individuals.",
    "Sınıflandır": "Classify",
    "Duygu tanıma demosu (eğitim amaçlı)": "Emotion Recognition Demo (Educational)",
    "Bir yüz fotoğrafı yükleyin; model yalnızca ifade sınıfı döndürür. Otizm değerlendirmesi yapmaz.":
      "Upload a face photo; the model returns facial expression classes only. It does not assess autism.",
    "Bu sonuç tanı, tarama veya risk değerlendirmesi değildir; kişiler hakkında karar vermek için kullanılamaz.":
      "This output is not a diagnosis, screening, or risk assessment and cannot be used for decisions about individuals.",
    "478 noktalı yüz ağı (MediaPipe Face Mesh) ve geometrik ölçümler. Tanısal ölçüm değildir.":
      "478-point facial mesh (MediaPipe Face Mesh) and geometric ratios. Non-diagnostic measurement.",
    "Pozdan bağımsız 3B oranlar (birincil yöntem)": "Pose-invariant 3D ratios (primary method)",
    "Oranlar yüz genişliğine bölünmüş 3B mesafelerdir; tanısal değildir.":
      "Ratios are 3D distances normalized by face width; non-diagnostic.",
    "Ağı sürükleyerek döndürebilirsiniz.": "Drag to rotate the 3D mesh.",
    "Bu tarayıcı ayrıntılı 3B yüz ağını gösteremiyor (WebGL gerekli).":
      "This browser cannot render the interactive 3D face mesh (WebGL required).",
    "3B görünüm başlatılamadı.": "Could not initialize 3D view.",
    "Yüz analizi başarısız.": "Face analysis failed.",
    "Önce bir görsel seçin.": "Please select an image first.",
    "Bilinmeyen hata": "Unknown error",
    // Facial landmark labels
    "Yüz çerçevesi": "Face contour",
    "Sol göz": "Left eye",
    "Sağ göz": "Right eye",
    "Sol kaş": "Left brow",
    "Sağ kaş": "Right brow",
    "Sol göz açıklığı (EAR)": "Left eye aspect ratio (EAR)",
    "Sağ göz açıklığı (EAR)": "Right eye aspect ratio (EAR)",
    "Ağız genişliği oranı": "Mouth width ratio",
    "Ağız açıklığı (MAR)": "Mouth aspect ratio (MAR)",
    "Göz arası mesafe (norm.)": "Inter-ocular distance (norm.)",
    "Kaş yüksekliği oranı": "Brow height ratio",
    "Çene genişliği oranı": "Jaw width ratio",
    "Yüz simetri skoru": "Facial symmetry score",
    "Simetri skoru": "Symmetry score",
    "Gözler arası mesafe (3B)": "Inter-ocular distance (3D)",
    "Ağız genişliği (3B)": "Mouth width (3D)",
    "Burun uzunluğu (3B)": "Nose length (3D)",
    "Yüz yüksekliği (3B)": "Face height (3D)",
    "Çene genişliği (3B)": "Jaw width (3D)",
    "Dış göz köşeleri arası": "Outer eye corners",
    "İç göz köşeleri arası": "Inner eye corners",
    "Burun genişliği": "Nose width",
    "Ağız genişliği": "Mouth width",
    "Yüz yüksekliği": "Face height",
    "Burun–çene": "Nose–chin",
    "Burun–alın": "Nose–forehead",
    "Kaşlar arası": "Inter-brow",
    "Burun–ağız": "Nose–mouth",
    // Research Workflow & Readiness & Ethics
    "Araştırma iş akışı": "Research Workflow",
    "Çevrimdışı model eğitim ve değerlendirme akışı": "Offline Model Training & Evaluation Pipeline",
    "Model eğitimi başlatılmadan önce çalışma ekibi veri erişimini ve etik koşulları doğrulamalıdır.":
      "Before starting model training, the research team must verify data authorization and ethical approvals.",
    "Komutu kopyala": "Copy Command",
    "Kopyalanamadı": "Copy failed",
    "Prototip kontrol listesi": "Prototype Checklist",
    "Prototipte tamamlanan güvenlik adımları ve veri, değerlendirme, uzman incelemesi için kalan işler.":
      "Completed safety controls and remaining prerequisites for data, evaluation, and clinical review.",
    "TAMAMLANDI": "DONE",
    "BEKLİYOR": "PENDING",
    "Bu prototipte yapılanlar": "Completed in This Prototype",
    "Uygulamadan önce gerekli": "Required Before Deployment",
    "Güvenli kullanım sınırı": "Safe Use Boundary",
    "Bireysel çıktı yalnızca araştırma demosu": "Individual output is a research demo only",
    "Yüklenen görsel geçici işlenir, saklanmaz; skorlar tanı değildir. Eski /predict ve komut satırı tahmini devre dışı.":
      "Uploaded images are processed in memory and never stored; scores are not diagnostic. Legacy /predict and CLI prediction endpoints are disabled.",
    "Veri manifesti denetimleri eklendi": "Data manifest checks added",
    "İzin, onam, etiket kaynağı ve katılımcı ayrımı kontrol edilir.":
      "Validates permissions, consent, label provenance, and participant-level separation.",
    "Görüntü kalite kontrolleri eklendi": "Image quality checks added",
    "Bozuk, çok küçük ve aşırı oranlı görseller elenir.":
      "Filters corrupted, undersized, and extreme aspect-ratio images.",
    "Katılımcı bazlı metrik hesabı eklendi": "Participant-level metrics added",
    "Test kümesi için duyarlılık, özgüllük ve karışıklık sayıları.":
      "Computes sensitivity, specificity, and confusion counts on the held-out test set.",
    "Yetkili veri ve çalışma onayları": "Authorized Data & Study Approvals",
    "Bu çalışma alanında onaylı görsel / manifest bulunmuyor.":
      "No authorized image manifest is present in this workspace.",
    "Birleştirilmiş veri ve eğitim": "Consolidated Data & Training",
    "Eğitim ve bağımsız test değerlendirmesi": "Training & Independent Test Evaluation",
    "Veri olmadan eğitim sonucu veya performans iddiası yok.":
      "No training claims or performance assertions without authorized evaluation data.",
    "Klinik, yöntem ve etik değerlendirme": "Clinical, Methodological & Ethics Review",
    "Klinik uzman · yöntem uzmanı · etik kurul": "Clinician · Methodologist · Ethics Board",
    "Veri kümesi, performans sonucu ve uzman onay kaydı henüz bu çalışma alanında bulunmuyor.":
      "Dataset manifests, validated results, and clinical sign-off records are not yet present in this workspace.",
    "İş akışını ve araştırma sınırlarını açıklayan temel belgeler.":
      "Core documents detailing the workflow and research boundaries.",
    "Yerel dosyalar": "Local Files",
    "Uygulama dosyaları:": "Application files:",
    "Veri manifesti": "Data manifest",
    "Eğitim raporu": "Training report",
    "Hazır": "Ready",
    "Bulunamadı": "Not found",
    "Onam, izin ve uzman incelemesi protokolü": "Consent, Authorization & Clinical Review Protocol",
    "Gerekli etik kurul onayını ve geçerli bilgilendirilmiş onamı alın. Çocuklarda veli izni, katılımcı oluru ve ek korumaları değerlendirin.":
      "Obtain ethics board approval and valid informed consent. For minors, include parental permission, child assent, and additional safeguards.",
    "Veri kaynağını, lisans/ kullanım koşullarını ve bu çalışma için açık izni doğrulayın. Herkese açık olmak tek başına izin sayılmaz.":
      "Verify data provenance, license terms, and explicit permission for this study. Public availability alone does not constitute consent.",
    "Kimliksizleştirilmiş katılımcı kodları kullanın; ad, doğum tarihi ve doğrudan tanımlayıcıları manifestoya eklemeyin.":
      "Use de-identified participant IDs; never include names, birth dates, or direct identifiers in manifests.",
    "Etiket kaynağını belgeleyin. Klinik etiketler uygun nitelikteki uzman değerlendirmesine dayanmalıdır.":
      "Document label provenance. Clinical labels must rest on qualified specialist evaluations.",
    "Her katılımcıyı yalnızca tek bir eğitim, doğrulama veya test bölümüne atayın; aynı kişiye ait görseller bölümler arasında dağılmamalıdır.":
      "Assign each participant strictly to a single train, validation, or test split; images of the same person must never span splits.",
    "Görüntü kalite kontrollerini uygulayın ve kısıtlarını raporlayın. Bunlar yüz tespiti veya klinik uygunluk doğrulaması değildir.":
      "Apply image quality checks and document their limitations. They are not face verification or clinical suitability checks.",
    "Bağımsız test kümesinde katılımcı düzeyinde duyarlılık, özgüllük ve örneklem sayılarını raporlayın. Bu değerler kişinin otizm olasılığı değildir.":
      "Report participant-level sensitivity, specificity, and sample sizes on an independent test set. These figures are not personal autism probabilities.",
    "Bağımsız dış doğrulama olmadan klinik geçerlilik veya fayda iddiasında bulunmayın.":
      "Do not claim clinical validity or utility without independent external validation.",
    "Gerekli bağımsız inceleme": "Required Independent Review",
    "Sonuçları yorumlamadan veya yayımlamadan önce otizm değerlendirmesinde deneyimli klinisyenler, yöntem/istatistik uzmanı ve sorumlu etik kurul ya da veri koruma biriminden inceleme alın. İnceleyen kişilerin rolünü, tarihi, protokol sürümünü, çıkar çatışmalarını ve yapılan değişiklikleri kaydedin. Henüz gerçekleşmemiş bir incelemeyi tamamlanmış gibi göstermeyin.":
      "Before interpreting or publishing results, obtain review from clinicians experienced in autism assessment, a methodologist/biostatistician, and the responsible ethics board or data protection office. Record reviewer roles, dates, protocol versions, conflicts of interest, and revisions. Never present pending reviews as completed.",

    // ---- Login & Account (/giris/, /account/) ----
    "Tek giriş, rolünüze göre açılır.": "One sign-in, tailored to your role.",
    "Google ile giriş yapın: aileler çocuklarının yol haritasına, uzmanlar uzman alanına, yöneticiler yönetim merkezine yönlenir. Verileriniz hesabınıza bağlı kalır ve yeniden girişte karşınıza çıkar.":
      "Sign in with Google: families go to their child's roadmap, specialists to the specialist portal, and admins to the admin center. Your data stays linked to your account.",
    "İlk girişinizde hesabınız ve ilk çocuk kaydınız otomatik açılır. Uzman olmak isterseniz girdikten sonra Hesabım sayfasından başvurabilirsiniz.":
      "On your first sign-in, your account and initial child profile are created automatically. Specialists can apply for verification from the My Account page.",
    "Hızlı tarayıcı içi demo (hesapsız önizleme):": "Quick in-browser demo (no account needed):",
    "Demo Ebeveyn": "Demo Parent",
    "Demo Uzman": "Demo Specialist",
    "Demo Yönetici": "Demo Admin",
    "Hesap açmak istemeyenler için: daha önce aldığınız aile kodunu girin.":
      "Prefer not to create an account? Enter your existing family code.",
    "Kodunuz yoksa": "Don't have a code?",
    "aile portalından": "from the family portal",
    "oluşturabilirsiniz.": "you can create one.",
    "Çocuklarım": "My Children",
    "Rolüm": "My Role",
    "Henüz bir çocuk kaydı yok. Aile eğitim portalından başlayabilir veya yeni kayıt ekleyebilirsiniz.":
      "No child profile yet. Start in the Family Education Portal or add a new child below.",
    "Aile kodu ile girdiyseniz çocuğunuz burada görünür.":
      "If you signed in with a family code, your child profile appears here.",
    "Roller Google ile giriş yapınca görünür. Uzmanlık başvurusu için önce Google hesabınızla giriş yapın.":
      "Roles appear after signing in with Google. Sign in with Google first to apply for specialist access.",
    "Roller giriş yapınca görünür.": "Roles appear after signing in.",
    "Mevcut rolünüz:": "Current role:",
    "Uzman başvurunuz yönetici onayı bekliyor": "Your specialist request is pending admin approval",
    "Klinisyen veya eğitim uzmanıysanız Uzman Veri Alanı ve Uzman Rehberi için başvurabilirsiniz.":
      "If you are a clinician or educational specialist, you can apply for access to the Specialist Data Portal and Directory.",
    "Uzman erişimine başvur": "Apply for Specialist Access",
    "Aktif": "Active",
    "Aç": "Open",
    "Seç": "Select",
    "Profil bekleniyor": "Profile pending",
    "Yeni çocuk kaydı oluşturuldu": "New child profile created",
    "Yedek aile kodu:": "Backup family code:",
    "Uzman alanına git →": "Go to Specialist Portal →",
    "Giriş sayfasına": "Go to Sign In",
    "Henüz Google ile giriş yapmadınız.": "You haven't signed in with Google yet.",

    // ---- Admin Center (/yonetim/) ----
    "Yönetim girişi": "Admin Sign In",
    "Yetkili yönetici Gmail hesabınızla giriş yapıp uzman Gmail adreslerini yetkilendirebilirsiniz. Yerel demo erişim kodu:":
      "Sign in with your authorized admin Gmail account to manage specialist permissions. Local demo access code:",
    "Kullanıcılar": "Users",
    "Kullanıcılar ve roller": "Users & Roles",
    "Uzman vaka kayıtları": "Specialist Case Records",
    "Aile profilleri ve ilerleme": "Family Profiles & Progress",
    "Aile / Çocuk profilleri": "Family / Child Profiles",
    "İçerik": "Content",
    "Uzman paylaşım kodları": "Specialist Share Codes",
    "İşlem günlüğü": "Audit Log",
    "Yönetici işlem günlüğü": "Admin Audit Log",
    "Son yönetici işlemleri": "Recent Admin Actions",
    "Yenile": "Refresh",
    "Dışa aktar": "Export",
    "Yedek": "Backup",
    "Yedek (Firestore)": "Backup (Firestore)",
    "Bulut yedek": "Cloud Backup",
    "Şimdi yedekle": "Back Up Now",
    "Buluttan geri yükle": "Restore From Cloud",
    "Aileler, ilerleme, ders durumları, roller ve yüklenen dosyalar her değişiklikten birkaç saniye sonra otomatik yedeklenir. Proje klasörü silinse bile sunucu açılırken buluttan geri yüklenir.":
      "Families, progress, lesson statuses, roles, and uploaded files are automatically backed up shortly after every change.",
    "En çok tamamlanan dersler": "Most Completed Lessons",
    "Uzman vaka dağılımı": "Specialist Case Distribution",
    "Aile destek düzeyi ve yaş": "Family Support Levels & Ages",
    "Bekleyen uzman başvuruları": "Pending Specialist Requests",
    "Ön-yetkilendirme / Rol daveti": "Pre-Authorization / Role Invite",
    "Henüz giriş yapmamış bir e-postaya uzman veya yönetici rolü tanımlayın; ilk Google girişinde otomatik uygulanır.":
      "Pre-assign Specialist or Admin roles to an email address; applied automatically on their first Google sign-in.",
    "Davet ekle": "Add Invite",
    "Tüm roller": "All roles",
    "Tüm tanılar": "All diagnoses",
    "Tüm araçlar": "All instruments",
    "Tüm destek düzeyleri": "All support levels",
    "Tüm yaş aralıkları": "All age groups",
    "Tüm hesaplar": "All accounts",
    "Tüm durumlar": "All statuses",
    "Tüm işlemler": "All actions",
    "Araştırma izni (tümü)": "Research consent (all)",
    "İzinli": "Consented",
    "İzinsiz": "Not consented",
    "Anonim (yalnızca kod)": "Anonymous (code only)",
    "Açık": "Open",
    "açık": "open",
    "Kullanıldı": "Claimed",
    "kullanıldı": "claimed",
    "Süresi doldu": "Expired",
    "süresi doldu": "expired",
    "Kullanıcı CSV": "Users CSV",
    "Uzman CSV indir": "Download Specialist CSV",
    "Uzman vaka CSV indir": "Download Specialist Cases CSV",
    "Aile araştırma CSV indir": "Download Family Research CSV",
    "Günlük CSV": "Audit Log CSV",
    "Tüm günlük": "Full Log",
    "Kayıt ID": "Record ID",
    "Tarih": "Date",
    "Yaş / Cinsiyet": "Age / Sex",
    "Tanı": "Diagnosis",
    "Araç / Şiddet": "Instrument / Level",
    "AQ-10 / Bulgu": "AQ-10 / Findings",
    "Yüz verisi": "Face Data",
    "İşlem": "Action",
    "Çocuk": "Child",
    "Çocuk (kimliksiz)": "Child (de-identified)",
    "Yaş aralığı": "Age Group",
    "Düzey & Kaynak": "Level & Source",
    "Tarama (AQ-10)": "Screening (AQ-10)",
    "İlerleme": "Progress",
    "Araştırma verisi": "Research Data",
    "Kod öneki": "Code Prefix",
    "Düzey": "Level",
    "Oluşturan uzman": "Created By",
    "Oluşturulma": "Created",
    "Durum": "Status",
    "Kullanım / Son tarih": "Used / Expires",
    "Zaman": "Time",
    "Hedef": "Target",
    "Detay": "Details",
    "Rol": "Role",
    "İncele": "Inspect",
    "Düzenle": "Edit",
    "Kaldır": "Remove",
    "Kaydet": "Save",
    "Kaydı sil": "Delete Record",
    "Bu kaydı sil": "Delete This Record",
    "Vaka kaydı detayı": "Case Record Details",
    "Fotoğraf + 512d": "Photo + 512d",
    "Yüz & video özeti": "Face & Video Summary",
    "Fotoğraf/video özelliği eklenmemiş.": "No photo/video features attached.",
    "Uzman onaylı": "Specialist Confirmed",
    "Aile beyanı (klinik)": "Parent-Reported (Clinical)",
    "Profil önerisi": "Profile Suggestion",
    "Rol değişikliği": "Role Changed",
    "Rol daveti": "Role Invite",
    "Davet oluşturma": "Invite Created",
    "Davet iptali": "Invite Revoked",
    "Vaka silme": "Case Deleted",
    "Uzman kaydı silme": "Specialist Record Deleted",
    "Uzman CSV": "Specialist CSV",
    "Uzman CSV dışa aktarım": "Specialist CSV Export",
    "Aile kaydı silme": "Family Record Deleted",
    "Araştırma CSV": "Research CSV",
    "Araştırma CSV dışa aktarım": "Research CSV Export",
    "Modül eklendi": "Module Added",
    "Modül güncellendi": "Module Updated",
    "Modül silindi": "Module Deleted",
    "Modül durumu": "Module Status",
    "Modül aktif/pasif": "Module Active/Inactive",
    "Toplu modül durumu": "Bulk Module Status",
    "Ders eklendi": "Lesson Added",
    "Ders güncellendi": "Lesson Updated",
    "Ders silindi": "Lesson Deleted",
    "Ders yayını": "Lesson Published",
    "Ders yayın durumu": "Lesson Publication Status",
    "Ders kopyalandı": "Lesson Duplicated",
    "Dosya yüklendi": "File Uploaded",
    "Önizleme yayını": "Preview Published",
    "Önizleme geri alındı": "Preview Reverted",
    "Bulut geri yükleme": "Cloud Restore",
    "Hepsini önizleme olarak yayınla": "Publish All as Preview",
    "Önizleme yayınını geri al": "Revert Preview Release",
    "Tüm modülleri aktif yap": "Enable All Modules",
    "Tümünü pasif yap": "Disable All",
    "Yeni modül": "New Module",
    "Modülü düzenle": "Edit Module",
    "Yeni ders": "New Lesson",
    "Dersi düzenle": "Edit Lesson",
    "Modül aktif": "Module active",
    "Yukarı": "Up",
    "Aşağı": "Down",
    "Başka modüle taşı": "Move to another module",
    "İncelemeye gönder": "Send for Review",
    "İncelemede": "In Review",
    "Yayınla": "Publish",
    "Yayında": "Published",
    "Taslağa al": "Move to Draft",
    "Taslak": "Draft",
    "Aşama": "Phase",
    "Alan": "Domain",
    "Başlık": "Title",
    "Kısa açıklama": "Short Summary",
    "Tür": "Type",
    "Süre (dk)": "Duration (min)",
    "Metin": "Text",
    "Döküman": "Document",
    "Döküman / görsel": "Document / Image",
    "Ev etkinliği": "Home Activity",
    "Video bağlantısı (YouTube / Vimeo)": "Video URL (YouTube / Vimeo)",
    "İçerik (Markdown)": "Content (Markdown)",
    "Kontrol listesi (her satıra bir madde)": "Checklist (one item per line)",
    "Görsel bloklar (JSON liste: grafik, tablo, illüstrasyon, hareketli grafik, adımlar, kanıt, kaynaklar)":
      "Visual Blocks (JSON list: chart, table, figure, motion, steps, evidence, refs)",
    "Blokların önizlemesi": "Blocks Preview",
    "Önizle ↗": "Preview ↗",
    "Görüntüle ↗": "View ↗",
    "Hızlı önizleme:": "Quick preview:",
    "PDF, PNG, JPG, DOCX · en fazla 10 MB": "PDF, PNG, JPG, DOCX · max 10 MB",
    "Kullanıcı adı:": "User name:",
    "Uzman başvurusu": "Specialist request",
    "Henüz yok": "None yet",
    "Belirtilmedi": "Not specified",
    "Bilinmiyor": "Unknown",
    "— yok —": "— none —",
    "İndirilemedi": "Download failed",
    "Tüm modüller pasif.": "All modules disabled.",
    "Modül ve tüm dersleri silinsin mi?": "Delete this module and all its lessons?",
    "Ders silinsin mi?": "Delete this lesson?",
    "Tüm taslak dersler ailelere \"uzman onayı yok\" etiketiyle gösterilecek. Devam edilsin mi?":
      "All draft lessons will be shown to families with a 'pending specialist review' label. Continue?",
    "Önizleme olarak yayınlanan dersler taslağa dönecek (uzmanın yayınladıkları değişmez). Devam edilsin mi?":
      "Lessons published as Preview will return to Draft (specialist-approved lessons stay published). Continue?",
    "Bu bilgisayardaki veri, buluttaki kopyayla DEĞİŞTİRİLECEK. Devam edilsin mi?":
      "Local data in this browser will be REPLACED by the cloud backup. Continue?",
    "Giriş yöntemi yapılandırılmamış.": "Sign-in method is not configured.",
    "(Buluta kaydedildi ✓)": "(Saved to cloud ✓)",

    // ---- KVKK / Privacy & Cookies (/kvkk/, /cerezler/, /about/) ----
    "Spektra · Yöntem ve güvenlik": "Spektra · Methodology & Safety",
    "Başvuru ve yöntem": "Overview & Methodology",
    "Spektra bir araştırma ve aile eğitim prototipidir; tıbbi tanı aracı değildir. Bu metin 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında veri işleme ilkelerini, saklama sürelerini ve açık rıza kurallarını özetler.":
      "Spektra is a research and family education prototype, not a medical diagnostic tool. This notice summarizes our data processing principles, retention periods, and consent rules under Turkish Data Protection Law No. 6698 (KVKK).",
    "1. Hangi veriler işlenir?": "1. What Data Is Processed?",
    "2. Özel nitelikli (çocuk sağlık) verileri ve açık rıza": "2. Sensitive (Child Health) Data & Explicit Consent",
    "3. Veri saklama süreleri": "3. Data Retention Periods",
    "4. KVKK Madde 11 kapsamındaki haklarınız": "4. Your Rights Under Data Protection Law (Art. 11)",
    "Aile eğitim portalı (anonim kullanım):": "Family Education Portal (anonymous use):",
    "Aile kodu yalnızca tek yönlü kriptografik özet (hash) olarak saklanır; çocuğun adı, doğum tarihi, T.C. kimlik numarası veya fotoğrafı alınmaz. Yalnızca yaş aralığı, 15 maddelik gelişim profili yanıtları ve ders ilerlemesi tutulur.":
      "The family code is stored only as a one-way cryptographic hash; no child name, date of birth, national ID, or photo is collected. Only age group, 15-item developmental profile responses, and lesson progress are kept.",
    "Google ile giriş (isteğe bağlı):": "Google Sign-In (optional):",
    "Firebase Authentication yalnızca kimlik doğrulama için kullanılır (ad, e-posta, doğrulanmış kimlik). Çocuk verileri Firebase kimlik servisine yazılmaz.":
      "Firebase Authentication is used solely for authentication (name, email, verified ID). Child data is never written to Firebase Auth.",
    "Tarama ve yüz analizi demoları:": "Screening & Facial Analysis Demos:",
    "Yüklenen fotoğraflar yalnızca bellekte işlenir, diske veya veritabanına": "Uploaded photos are processed strictly in memory and are",
    "kaydedilmez": "never saved",
    "ve yanıt döndükten hemen sonra silinir.": "to disk or any database, and are discarded immediately after inference.",
    "Uzman veri katkısı:": "Specialist Data Contributions:",
    "Fotoğraf saklanmaz; yalnızca kimliksizleştirilmiş klinik etiketler ve sayısal özellikler (embedding / landmark ölçüleri) kaydedilir. Serbest metin alanlarında kişisel bilgi (e-posta, telefon, T.C. kimlik) filtresi uygulanır.":
      "No photos are stored; only de-identified clinical labels and numerical features (embeddings / landmark ratios) are saved. Free-text fields are filtered for personal data (email, phone, national ID).",
    "Çocuklara ilişkin gelişimsel değerlendirme ve tarama bilgileri KVKK kapsamında özel nitelikli kişisel veri niteliği taşıyabilir. Araştırma amaçlı anonimleştirilmiş veri paylaşımı varsayılan olarak":
      "Developmental assessment and screening data concerning children may qualify as sensitive health data. Anonymized data sharing for research is",
    "kapalıdır": "off by default",
    "; yalnızca veli/vasinin açık onayıyla (": "and is enabled only with explicit parental/guardian consent (via the research consent toggle on the",
    "sayfasındaki araştırma izni) etkinleşir ve her an geri çekilebilir.": "page) and may be withdrawn at any time.",
    "Yüklenen fotoğraflar:": "Uploaded photos:",
    "0 saniye (yalnızca bellek içi geçici işlem; kalıcı depolama yok).": "0 seconds (in-memory processing only; zero persistent storage).",
    "Aile profilleri ve ders ilerlemesi:": "Family profiles & lesson progress:",
    "Kullanıcı tarafından silinene kadar (hesap/kayıt silme talebinde anında kaldırılır) veya 24 ay hareketsizlik sonrasında anonimleştirilerek/silinerek temizlenir.":
      "Retained until deleted by the user (removed immediately upon request) or cleared after 24 months of inactivity.",
    "Uzman paylaşım kodları:": "Specialist share codes:",
    "Oluşturulduktan sonra en fazla": "Valid for up to",
    "14 gün": "14 days",
    "geçerlidir.": "after creation.",
    "Yönetici işlem günlüğü (audit log):": "Admin audit log:",
    "Güvenlik ve denetim amacıyla en fazla": "Retained for security and auditing for up to",
    "365 gün": "365 days",
    "saklanır; eski kayıtlar otomatik olarak temizlenir.": "; older entries are pruned automatically.",
    "Kimliksizleştirilmiş araştırma kayıtları:": "De-identified research records:",
    "İlgili etik kurul kararında belirtilen araştırma süresi boyunca saklanır.":
      "Retained for the research period specified by the relevant ethics committee approval.",
    "Veri sorumlusu kuruma başvurarak kişisel verilerinizin işlenip işlenmediğini öğrenme, bilgi talep etme, düzeltilmesini veya silinmesini isteme ve verdiğiniz açık rızayı dilediğiniz zaman geri alma hakkına sahipsiniz. Aile portalındaki verilerinizi":
      "You have the right to learn whether your data is processed, request information, seek correction or deletion, and withdraw consent at any time. You can also delete your Family Portal data with one click from your",
    "ekranından tek tıkla kendiniz de silebilirsiniz.": "screen.",
    "Taslak uyarısı:": "Draft notice:",
    "Bu sayfa teknik veri akışına göre hazırlanmış örnek aydınlatma metnidir. Gerçek klinik veya kamuya açık kullanımdan önce kurum hukuk müşavirliği ve sorumlu etik kurul tarafından onaylanmalıdır.":
      "This page is a technical draft privacy notice based on the system's data flow. Before live clinical deployment, it must be reviewed and approved by institutional legal counsel and the ethics board.",
    "Yalnızca zorunlu oturum çerezleri.": "Essential session cookies only.",
    "Spektra reklam, davranışsal izleme veya üçüncü taraf analitik çerezi kullanmaz. Google Analytics veya benzeri takip betikleri bilerek kapalıdır.":
      "Spektra does not use advertising, behavioral tracking, or third-party analytics cookies. Google Analytics and similar trackers are intentionally disabled.",
    "Kullanılan zorunlu depolama ögeleri": "Essential Storage Items Used",
    "(Zorunlu HTTP çerezi):": "(Essential HTTP cookie):",
    "Aile kodu veya Google girişi oturumunuzu korumak için kullanılır.":
      "Used to keep your family code or Google sign-in session active.",
    "bayraklarıyla korunur; HTTPS yayında": "flags protect it; over HTTPS",
    "zorunludur.": "is enforced.",
    "Sakin mod (animasyonları kapatma) tercihinizi cihazınızda hatırlar; sunucuya gönderilmez.":
      "Remembers your Calm Mode (reduced motion) preference locally on your device; never sent to any server.",
    "Derslerdeki “Anladım mı?” oyunlarından hangilerini tamamladığınızı yalnızca bu cihazda hatırlar; kişisel bilgi içermez ve sunucuya gönderilmez.":
      "Remembers which 'Quick Check' lesson activities you completed locally on this device; contains no personal info and is never uploaded.",
    "Tarama sonucunu eğitim portalına aktarmak için geçici olarak kullanılır, aktarım sonrası veya sekme kapanınca silinir.":
      "Temporarily transfers your screening result to the Family Portal and is cleared immediately after transfer or when the tab closes.",
    "Tarayıcı ayarlarınızdan çerezleri dilediğiniz zaman temizleyebilirsiniz; bu durumda aktif oturumunuz kapatılır ve yeniden giriş yapmanız gerekir.":
      "You can clear cookies anytime in your browser settings; doing so signs you out of your active session.",
    "Saklanan": "Stored",
    "Saklanmayan": "Never Stored",
    "Yüzden ve videodan çıkarılan sayılar (512 boyutlu vektör, duygu dinamikleri)":
      "Numerical features extracted from faces/videos (512-dim embeddings, emotion dynamics)",
    "Fotoğrafın / videonun kendisi ve dosya adı": "The photo / video file itself and its filename",
    "Yaş, cinsiyet, tanı etiketi, klinik bulgu işaretleri, kısa hikâye, yüzden çıkarılmış sayısal özellikler":
      "Age, sex, diagnostic label, clinical finding flags, brief history, numerical face features",
    "Fotoğraf, dosya adı, ad-soyad, kimlik / telefon / e-posta (metinde bulunursa kayıt reddedilir)":
      "Photos, filenames, full name, ID / phone / email (submissions containing these are rejected)",
    "Silme hakkı": "Right to Erasure",
    "Geri çekme hakkı": "Right to Withdraw",
    "Her katkı için bir": "Each contribution receives a",
    "makbuz kodu": "receipt code",
    "verilir. Kayıt bu kodla silinebilir.": "that can be used to delete the record.",
    "Her katkıya bir makbuz kodu verilir; kod ile kayıt silinebilir":
      "Each contribution gets a receipt code for self-service deletion",
    "Uzman fotoğraf yüklediğinde görüntü bellekte sayısal özelliklere dönüştürülür ve hemen atılır. Diske yazılmaz.":
      "When a specialist uploads a photo, it is converted to numerical features in memory and immediately discarded — never written to disk.",
    "Yalnızca “verilerim araştırmada kullanılabilir” diyen ailelerin isimsizleştirilmiş özeti (kod, Google kimliği ve e-posta yok). Kullanım için etik kurul onayı gerekir.":
      "De-identified summary strictly of families who opted into research consent (no codes, Google IDs, or emails). Requires ethics board approval.",
    "Ad, kimlik, iletişim bilgisi": "Name, ID, contact info",
    "Yüz fotoğrafı": "Face photo",
    "Tarama anketi": "Screening Questionnaire",
    "Klinik gözlem": "Clinical Observation",

    // ---- SVG figure labels ----
    "İki farklı profil, aynı tanı": "Two different profiles, same diagnosis",
    "Çocuk A": "Child A",
    "Çocuk B": "Child B",
    "daha az destek": "less support",
    "daha çok destek": "more support",
    "Pzt": "Mon",
    "Sal": "Tue",
    "Çar": "Wed",
    "Per": "Thu",
    "Cum": "Fri",
    "Cmt": "Sat",
    "Paz": "Sun",
    "Haftada 3 kısa ders: küçük ve düzenli adımlar.": "3 short lessons a week: small, steady steps.",

    // ---- Remaining UI & Admin Helpers ----
    "15 kısa soru": "15 short questions",
    "Aile görünümü": "Family View",
    "Araştırma alanı": "Research Scope",
    "Değerlendirme": "Evaluation",
    "Eğitim stratejisi": "Training Strategy",
    "Kayıt": "Record",
    "Sonuç": "Result",
    "Tamamlandı": "Completed",
    "Profilleri gör": "View Profiles",
    "Demo erişimi": "Demo Access",
    "Yaş seçilmedi · profil bekliyor": "Age not selected · profile pending",
    "Yaş, cinsiyet, tanı, bulgu işaretleri, hikâye": "Age, sex, diagnosis, clinical signs, brief history",
    "Otizm yüz görünümünden teşhis edilemez. Kişisel kararlar için kullanmayın.":
      "Autism cannot be diagnosed from facial appearance. Do not use for personal decisions.",
    "Yol haritası yüz fotoğrafından değil, sizin yanıtlarınızdan ve varsa uzman raporundaki destek düzeyinden oluşur.":
      "Your roadmap is generated from your profile responses and any specialist-confirmed support level — never from a face photo.",
    "Tüm taslak dersleri şimdilik ailelere gösterin. Dersler “Önizleme yayını · uzman onayı yok” etiketiyle görünür; gerçek bir uzman onayı yerine geçmez. İstediğiniz an geri alabilirsiniz.":
      "Show all draft lessons to families for now. Lessons display a 'Preview release · pending specialist review' badge and do not substitute for formal clinical approval. Reversible anytime.",
    "Her modülün": "Each module's",
    "anahtarı kalıcıdır: Aktif yaptığınızda modülün dersleri sizin adınızla yayınlanır ve yeniden açıp kapatmanız gerekmez. Pasif yaparsanız ailelerden gizlenir, dersler silinmez. Yönetici olarak yaptığınız düzenlemeler yayın durumunu bozmaz; uzman düzenlemeleri yeniden gözden geçirmeye gider.":
      "toggle is persistent: enabling it publishes the module's lessons under your name without needing to re-toggle. Disabling hides it from families without deleting lessons. Admin edits keep publication status; specialist edits go back for review.",
    "Türler: callout, table, chart (bar/line/donut/radar), figure, motion, steps, evidence, stats, refs.":
      "Types: callout, table, chart (bar/line/donut/radar), figure, motion, steps, evidence, stats, refs.",
    "(Tarayıcı": "(Browser",
    "; Google yalnızca kimlik doğrular.": "; Google is used for authentication only.",
    "bir yol.": "path.",
    "yolu": "path",
    "ve": "and",
    "Aktif/Pasif": "Active/Inactive",
    "Profilden sonra": "After Profile",
    "Yönetici olarak Google ile giriş yapın. İlk yöneticiler sunucuda":
      "Sign in with Google as an administrator. Initial admins are configured via",
    "ile tanımlanır.": ".",
  };

  // Attribute exact map (placeholder, aria-label, title)
  const ATTR_MAP = {
    "Spektra ana sayfa": "Spektra Home",
    "Ana gezinme": "Main navigation",
    "Menüyü aç": "Open menu",
    "Menüyü kapat": "Close menu",
    "Hesap menüsü": "Account menu",
    "Animasyonları kapatır, ekranı sadeleştirir": "Reduces animations and simplifies the screen",
    "Aydınlık temaya geç": "Switch to light theme",
    "Koyu temaya geç": "Switch to dark theme",
    "Aydınlık tema": "Light theme",
    "Koyu tema": "Dark theme",
    "Gelişim profili haritanız": "Your developmental profile map",
    "Yolculuğunuz": "Your journey",
    "Çocuk seç": "Select child",
    "Aile kodu": "Family code",
    "Paylaşım kodu": "Share code",
    "Erişim kodu": "Access code",
    "Erişim kodu (geliştirme modu)": "Access code (dev mode)",
    "Ad, uzmanlık alanı, kurum veya çalışma alanı ara…": "Search name, specialty, institution, or focus area…",
    "Adınız Soyadınız": "Your Full Name",
    "Ailelerin sizi tanıması için çalışma alanlarınız, deneyiminiz ve yaklaşımınız…":
      "Your focus areas, clinical experience, and approach for families…",
    "Kayıt ID, uzman kodu veya öykü ara…": "Search record ID, specialist code, or history…",
    "Kişisel bilgi içermeyen, kısa bir özet.": "Brief clinical summary with no personal identifiers.",
    "Klinik / birim adı": "Clinic / department name",
    "Kod durumu": "Code status",
    "Proje özeti": "Project summary",
    "Rol filtresi": "Role filter",
    "Sürükleyerek döndürülebilen ayrıntılı 3B yüz ağı": "Interactive 3D face mesh — drag to rotate",
    "Tanı filtresi": "Diagnosis filter",
    "Uzman ara": "Search specialists",
    "Uzman ve yönetici girişi": "Specialist and admin sign-in",
    "Uzmanlık filtresi": "Specialty filter",
    "Veri kategorileri": "Data categories",
    "Yaş aralığı": "Age group",
    "Yönetici, işlem, hedef veya detay ara…": "Search admin, action, target, or details…",
    "Yönetim bölümleri": "Admin sections",
    "Ölçek filtresi": "Instrument filter",
    "Önemli kullanım sınırı": "Important usage boundary",
    "Örneğin iletişim": "e.g., communication",
    "örn. Poliklinik randevusu / kurum telefonu": "e.g., Clinic appointment desk / phone",
    "örn. Prof. Dr. / Uzm. Dr. / Uzm. Psk.": "e.g., MD / PhD / Clinical Psychologist",
    "örn. Sivas / Ankara / İstanbul": "e.g., Ankara / Istanbul / London",
    "örn. Sivas Cumhuriyet Üniversitesi Tıp Fakültesi": "e.g., University Medical Center",
    "örn. klinik-A": "e.g., clinic-A",
    "İsim, e-posta veya UID ara…": "Search name, email, or UID…",
    "İşlem türü": "Action type",
    "Modül veya ders ara…": "Search modules or lessons…",
    "Aşama filtresi": "Phase filter",
    "Değerlendirme durumu": "Review status",
    "Öneri durumu": "Proposal status",
    "Modül, ders, uzman veya yorum ara…": "Search module, lesson, specialist, or comment…",
    "Modül başlığı, uzman veya özet ara…": "Search module title, specialist, or summary…",
    "Uzmana / düzenleme notu (isteğe bağlı)…": "Note for specialist / edit note (optional)…",
    "Uzmana geri bildirim / onay notu…": "Feedback / approval note for specialist…",
    "Klinik geri bildiriminizi, düzeltilmesi gereken ifadeyi veya eklenmesini önerdiğiniz adımları yazın…":
      "Write your clinical feedback, suggested correction, or additional guidance…",
    "örn. NICE CG170, DSM-5 veya DOI bağlantısı": "e.g., NICE CG170, DSM-5, or DOI link",
    "örn. Kardeş ilişkileri ve sosyal oyun desteği": "e.g., Sibling Relationships and Social Play Support",
    "Bu modül ailelere hangi somut beceriyi kazandırır?": "What practical skill will families gain from this module?",
    "Bu modülün neden gerekli olduğunu ve dayandığı kanıt/kılavuzları özetleyin…":
      "Summarize why this module is needed and the evidence/guidelines behind it…",
    "örn. Kardeşlerle yapılandırılmış 10 dakikalık oyun": "e.g., 10-Minute Structured Play With Siblings",
    "Aileler için sade anlatım, evde uygulama adımları, sık yapılan hatalar…":
      "Clear parent-friendly guide, home practice steps, common pitfalls…",
    "Değiştirilmesini önerdiğiniz cümle veya bölüm…": "Quote the sentence or passage to revise…",
    "Yerine yazılmasını önerdiğiniz klinik ifade…": "Write the suggested replacement wording…",
    "Klinik geri bildiriminizi, neden bu değişikliği önerdiğinizi veya eklenmesini istediğiniz adımları yazın…":
      "Explain your clinical feedback, rationale, or suggested additions…",
    "Şehir filtresi": "City filter",
    "Destek düzeyi": "Support level",
    "Araştırma izni": "Research consent",
    "Hesap türü": "Account type",
    "Gösterilen içerik": "Displayed content",
    "Eğitim komutu": "Training command",
    "**kalın**, *italik*, - liste, 1. sıralı liste": "**bold**, *italic*, - bullet list, 1. numbered list",
    "Dinle": "Listen",
    "Durdur": "Stop",
    "Sesli dinleme": "Read Aloud",
    "Konuşma hızı": "Speech rate",
    "Ses": "Voice",
  };

  // Sub-domain / age helpers for pattern translations
  const DOM_EN = {
    "İletişim": "Communication",
    "Sosyal etkileşim": "Social Interaction",
    "Duyusal işleme": "Sensory Processing",
    "Davranış ve duygu düzenleme": "Behavior & Emotional Regulation",
    "Günlük yaşam becerileri": "Daily Living Skills",
    "Genel": "General",
  };
  const AGE_EN = {
    "2-5 yaş": "Ages 2–5",
    "6-11 yaş": "Ages 6–11",
    "12 yaş ve üzeri": "Ages 12+",
  };
  const LVL_EN = {
    "Temel destek": "Foundational Support",
    "Orta düzey destek": "Moderate Support",
    "Yoğun destek": "Intensive Support",
  };
  const BAND_EN = { "düşük": "low", "orta": "moderate", "yüksek": "high" };

  // Dynamic regex patterns for parameterized text nodes
  const PATTERNS = [
    [/^Fotoğraf hazır \(~(\d+) KB\) — kaydetmek için aşağıdaki butona basın\.$/, (_, kb) => `Photo ready (~${kb} KB) — click save below to apply.`],
    [/^(\d+) başlık gösteriliyor\.$/, (_, n) => `Showing ${n} ${n === "1" ? "thread" : "threads"}.`],
    [/^Yanıtlar \((\d+)\)$/, (_, n) => `Replies (${n})`],
    [/^👍 Faydalı \((\d+)\)$/, (_, n) => `👍 Helpful (${n})`],
    [/^(\d+) forum başlığı gösteriliyor \(toplam (\d+)\)\.$/, (_, a, b) => `Showing ${a} forum threads (${b} total).`],
    [/^Soru (\d+) \/ (\d+)$/, (_, a, b) => `Question ${a} / ${b}`],
    [/^Aşama (\d+)$/, (_, n) => `Phase ${n}`],
    [/^Sayfa (\d+)$/, (_, n) => `Page ${n}`],
    [/^(\d+)\s*\/\s*(\d+) ders$/, (_, a, b) => `${a} / ${b} lessons`],
    [/^(\d+)\/(\d+) ders seçildi$/, (_, a, b) => `${a}/${b} lessons selected`],
    [/^(\d+) ders$/, (_, n) => `${n} ${n === "1" ? "lesson" : "lessons"}`],
    [/^\((\d+) ders\)$/, (_, n) => `(${n} ${n === "1" ? "lesson" : "lessons"})`],
    [/^(\d+) modül$/, (_, n) => `${n} ${n === "1" ? "module" : "modules"}`],
    [/^(\d+) dk$/, (_, n) => `${n} min`],
    [/^(\d+) dakika$/, (_, n) => `${n} min`],
    [/^(\d+) küçük oyun$/, (_, n) => `${n} mini ${n === "1" ? "activity" : "activities"}`],
    [/^Tamamlanan:\s*(\d+)\s*\/\s*(\d+)$/, (_, a, b) => `Completed: ${a} / ${b}`],
    [/^Çocuk (\d+)$/, (_, n) => `Child ${n}`],
    [/^Çocuk (\d+) · (.+)$/, (_, n, rest) => `Child ${n} · ${AGE_EN[rest] || TEXT_MAP[rest] || rest}`],
    [/^Düzey (\d+)$/, (_, n) => `Level ${n}`],
    [/^Düzey (\d+) · (.+)$/, (_, n, rest) => `Level ${n} · ${LVL_EN[rest] || TEXT_MAP[rest] || rest}`],
    [/^(\d+)\. düzey · (.+)$/, (_, n, rest) => `Level ${n} · ${rest}`],
    [/^(.+) · ([123])$/, (m, dom, lv) => (DOM_EN[dom] ? `${DOM_EN[dom]} · ${lv}` : m)],
    [/^(2-5 yaş|6-11 yaş|12 yaş ve üzeri) için$/, (_, age) => `${AGE_EN[age]} —`],
    [/^(2-5 yaş|6-11 yaş|12 yaş ve üzeri) geçişi$/, (_, age) => `${AGE_EN[age]} transition`],
    [/^(2-5 yaş|6-11 yaş|12 yaş ve üzeri) dönemine özel okul\/yaşam geçişi$/, (_, age) => `School & life transition tailored for ${AGE_EN[age]}`],
    [/^(2-5 yaş|6-11 yaş|12 yaş ve üzeri) rutin yönetimi$/, (_, age) => `Routine management for ${AGE_EN[age]}`],
    [/^Destek düzeyi (\d+) bakım yüküne göre ölçeklendi$/, (_, lv) => `Scaled to Support Level ${lv} caregiver load`],
    [/^Duyusal işleme Düzey (\d+)$/, (_, lv) => `Sensory Processing Level ${lv}`],
    [/^Öncelikli odak · Duyusal (\d+)$/, (_, lv) => `Priority Focus · Sensory ${lv}`],
    [/^Duyusal destek · Düzey (\d+)$/, (_, lv) => `Sensory Support · Level ${lv}`],
    [/^(.+) alanı Düzey 1 \(düşük destek ihtiyacı — havuzda bırakıldı\)$/, (_, dom) => `${DOM_EN[dom] || dom} is Level 1 (low support need — kept in pool)`],
    [/^(.+) Düzey 2 için hedefli alt küme$/, (_, dom) => `Targeted subset for ${DOM_EN[dom] || dom} Level 2`],
    [/^(.+) Düzey 3 yoğun destek programı$/, (_, dom) => `Intensive support track for ${DOM_EN[dom] || dom} Level 3`],
    [/^Düzey (\d+) izlem planı$/, (_, lv) => `Level ${lv} monitoring plan`],
    [/^Yol haritanızdan çıkarılan modülleri gör \((\d+) modül · havuzda bekletildi\)$/, (_, n) => `View modules excluded from your roadmap (${n} modules · kept in pool)`],
    [/^(\d+) modül \/ (\d+) derslik$/, (_, m, l) => `${m} modules / ${l} lessons`],
    [/^(\d+) modül \/ (\d+) öncelikli ders$/, (_, m, l) => `${m} modules / ${l} priority lessons`],
    [/^eğitim havuzundan çocuğunuzun yaş grubu \($/, () => "from the full curriculum pool, based on your child's age group ("],
    [/^\), destek düzeyi \($/, () => "), support level ("],
    [/^\) ve 5 gelişim alanı profiline göre$/, () => ") and 5-domain profile,"],
    [/^\(%(\d+)\) seçildi\.$/, (_, p) => `(${p}%) were selected.`],
    [/^(\d+) \/ 10 işaret · (düşük|orta|yüksek) düzey$/, (_, n, b) => `${n} / 10 signs · ${BAND_EN[b] || b} level`],
    [/^(\d+) onaylı uzman profili gösteriliyor\.$/, (_, n) => `Showing ${n} verified specialist ${n === "1" ? "profile" : "profiles"}.`],
    [/^(\d+) tekil görsel · (\d+) kaynak$/, (_, a, b) => `${Number(a).toLocaleString("en-US")} unique images · ${b} sources`],
    [/^Proje durumu · (\d{4}-\d{2}-\d{2})$/, (_, d) => `Project status · ${d}`],
    [/^Model indiriliyor \(%(\d+)(?: · ([^)]+))?\)…$/, (_, p, sz) => `Downloading model (${p}%${sz ? " · " + sz : ""})…`],
    [/^Video kareleri analiz ediliyor \((\d+)\/(\d+)\)…$/, (_, a, b) => `Analyzing video frames (${a}/${b})…`],
    [/^Lütfen tüm soruları yanıtlayın \(eksik: soru (\d+)\)\.$/, (_, n) => `Please answer all questions (missing: question ${n}).`],
    [/^Yöntem: (.+)\. Tahmini baş duruşu: yaw (.+)°, pitch (.+)°, roll (.+)°\.$/, (_, m, y, p, r) => `Method: ${m}. Estimated head pose: yaw ${y}°, pitch ${p}°, roll ${r}°.`],
    [/^DECA nötr ön görünüm · (\d+) 3B landmark ·$/, (_, n) => `DECA neutral frontal mesh · ${n} 3D landmarks ·`],
    [/^(\d+) karakter sınırına ulaşıldı\.$/, (_, n) => `Reached the ${n}-character limit.`],
    [/^Dinleniyor… (.+)$/, (_, s) => `Listening… ${s}`],
    [/^Aktif aile kodu:$/, () => "Active family code:"],
    [/^Aileye iletin\. (\d+) gün geçerli, tek kullanımlık\.$/, (_, d) => `Share with the family. Valid for ${d} days, single-use.`],
    [/^Fotoğraf cihaz içinde (\d+) boyutlu vektöre dönüştürüldü ve atıldı\.$/, (_, d) => `Photo converted on-device to a ${d}-dim embedding and discarded.`],
    [/^Fotoğraftan genel görüntü vektörü çıkarıldı ve fotoğraf atıldı\.$/, () => "Visual feature vector extracted on-device and photo discarded."],
    [/^Video \(([\d.]+) sn · (\d+) kare\) cihaz içinde 512 boyutlu ortalama vektöre ve 6 sınıf duygu profiline \(baskın: (.+)\) dönüştürüldü ve video atıldı\.$/, (_, s, f, e) => `Video (${s}s · ${f} frames) converted on-device to a 512-dim mean vector and 6-class emotion profile (dominant: ${e}) and discarded.`],
    // Admin dynamic strings
    [/^Son 7 gün aktif: (\d+) · Uzman başvurusu: (\d+)(?: · Davet: (\d+))?$/, (_, a, p, i) => `Active last 7d: ${a} · Specialist requests: ${p}${i ? ` · Invites: ${i}` : ""}`],
    [/^Aktif aile: (\d+) · Son 7 gün: (\d+)$/, (_, a, r) => `Active families: ${a} · Last 7d: ${r}`],
    [/^Aktif modül: (\d+)\/(\d+) · Taslak: (\d+)$/, (_, a, t, d) => `Active modules: ${a}/${t} · Drafts: ${d}`],
    [/^Açık: (\d+) · Kullanıldı: (\d+) · Süresi doldu: (\d+)$/, (_, o, c, e) => `Open: ${o} · Claimed: ${c} · Expired: ${e}`],
    [/^Gösterilen: (\d+) kayıt \(Toplam: (\d+), yüz özellikli: (\d+), benzersiz uzman kodu: (\d+)\)\.$/, (_, s, t, f, e) => `Showing ${s} records (Total: ${t}, with face features: ${f}, unique specialist codes: ${e}).`],
    [/^Gösterilen: (\d+) aile\/çocuk kaydı\. Aile kodları gizlilik gereği asla saklanmaz ve gösterilmez\.$/, (_, n) => `Showing ${n} family/child records. Family codes are never stored or displayed for privacy.`],
    [/^Gösterilen: (\d+) paylaşım kodu\.$/, (_, n) => `Showing ${n} share codes.`],
    [/^Tanımlı uzman \/ yönetici davetleri \((\d+)\):$/, (_, n) => `Pre-authorized specialist / admin invites (${n}):`],
    [/^Vaka kaydı #(\d+) · (.+)$/, (_, id, lbl) => `Case Record #${id} · ${TEXT_MAP[lbl] || lbl}`],
    [/^Yaş: ([\d.]+) yaş \((\d+) ay\) · (.+)$/, (_, y, m, sex) => `Age: ${y} yrs (${m} mos) · ${TEXT_MAP[sex] || sex}`],
    [/^Tanı: (.+)$/, (_, v) => `Diagnosis: ${TEXT_MAP[v] || v}`],
    [/^Araç: (.+)$/, (_, v) => `Instrument: ${TEXT_MAP[v] || v}`],
    [/^Şiddet: (.+)$/, (_, v) => `Severity: ${TEXT_MAP[v] || v}`],
    [/^Kayıt: (.+)$/, (_, v) => `Registered: ${v}`],
    [/^Son giriş: (.+)$/, (_, v) => `Last sign-in: ${v}`],
    [/^Çocuk: (\d+)$/, (_, n) => `Children: ${n}`],
    [/^Kullanım: (.+)$/, (_, v) => `Claimed: ${v}`],
    [/^(\d+) dk · düzey (.+)$/, (_, m, lv) => `${m} min · level ${lv}`],
    [/^Yaş · (.+)$/, (_, v) => `Age · ${AGE_EN[v] || v}`],
    [/^Yüklendi: (.+)$/, (_, v) => `Uploaded: ${v}`],
    [/^Bu hesap yönetici değil\. Rolünüz: (.+)$/, (_, r) => `This account is not an admin. Your role: ${TEXT_MAP[r] || r}`],
    [/^Uzman rehberi yüklenemedi: (.+)$/, (_, e) => `Could not load specialist directory: ${e}`],
    [/^Açık · son yedek: (.+) · bekleyen değişiklik: (\d+)(.*)$/, (_, w, p, rest) => `Active · last backup: ${w} · pending changes: ${p}${rest}`],
    [/^İncelenen: (\d+) \/ (\d+) ders$/, (_, a, b) => `Reviewed: ${a} / ${b} lessons`],
    [/^Onay bekliyor: (\d+)$/, (_, n) => `Pending: ${n}`],
    [/^Düzenlemeye alındı: (\d+)$/, (_, n) => `In editing: ${n}`],
    [/^Uygulanan: (\d+)$/, (_, n) => `Applied: ${n}`],
    [/^Bilimsel (\d+)\/5$/, (_, n) => `Accuracy ${n}/5`],
    [/^Anlaşılırlık (\d+)\/5$/, (_, n) => `Clarity ${n}/5`],
    [/^Uygulanabilirlik (\d+)\/5$/, (_, n) => `Practical ${n}/5`],
    [/^Bekleyen değerlendirme: (\d+) · Yeni modül önerisi: (\d+)$/, (_, r, p) => `Pending reviews: ${r} · New module proposals: ${p}`],
    [/^Önerilen ders taslaklarını incele \((\d+) ders\)$/, (_, n) => `Inspect proposed lesson drafts (${n} ${n === "1" ? "lesson" : "lessons"})`],
    [/^Ders (\d+)$/, (_, n) => `Lesson ${n}`],
    [/^(Modül|Ders): (.+)$/, (_, t, title) => `${t === "Modül" ? "Module" : "Lesson"}: ${title}`],
    [/^Uzman: (.+)$/, (_, v) => `Specialist: ${v}`],
    [/^Öneren: (.+)$/, (_, v) => `Proposed by: ${v}`],
    [/^(.+) — Spektra$/, (_, t) => `${translateExactOrPattern(t)} — Spektra`],
  ];

  function translateExactOrPattern(raw) {
    const key = norm(raw);
    if (!key) return raw;
    if (Object.prototype.hasOwnProperty.call(TEXT_MAP, key)) return TEXT_MAP[key];
    // Try straight quotes version if curly quotes present
    const straight = key.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    if (straight !== key && Object.prototype.hasOwnProperty.call(TEXT_MAP, straight)) {
      return TEXT_MAP[straight];
    }
    for (let i = 0; i < PATTERNS.length; i++) {
      const [re, fn] = PATTERNS[i];
      const m = key.match(re);
      if (m) {
        const res = fn(...m);
        if (res && res !== key) return res;
      }
    }
    return null;
  }

  function translateTextPreserveSpace(original) {
    if (!original || !/\S/.test(original)) return null;
    const translated = translateExactOrPattern(original);
    if (translated === null) return null;
    const lead = original.match(/^\s*/)[0];
    const trail = original.match(/\s*$/)[0];
    return lead + translated + trail;
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"]);

  function shouldSkipNode(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.hasAttribute("data-no-i18n")) return true;
    return false;
  }

  function translateAttr(el, attr) {
    const val = el.getAttribute(attr);
    if (!val) return;
    const k = norm(val);
    const hit = ATTR_MAP[k] || TEXT_MAP[k] || translateExactOrPattern(k);
    if (hit && hit !== val) {
      el.setAttribute(attr, hit);
    }
  }

  function translateElementTree(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      const p = root.parentElement;
      if (p && (shouldSkipNode(p) || p.closest("script,style,noscript,textarea,code,pre,[data-no-i18n]"))) return;
      const next = translateTextPreserveSpace(root.nodeValue);
      if (next !== null && next !== root.nodeValue) root.nodeValue = next;
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1 && shouldSkipNode(root)) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1) {
          if (shouldSkipNode(node)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
        if (node.nodeType === 3) {
          return /\S/.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_SKIP;
      },
    });

    const textNodes = [];
    let cur = root.nodeType === 1 ? root : walker.nextNode();
    while (cur) {
      if (cur.nodeType === 1) {
        if (cur.hasAttribute("placeholder")) translateAttr(cur, "placeholder");
        if (cur.hasAttribute("aria-label")) translateAttr(cur, "aria-label");
        if (cur.hasAttribute("title")) translateAttr(cur, "title");
      } else if (cur.nodeType === 3) {
        textNodes.push(cur);
      }
      cur = walker.nextNode();
    }

    for (let i = 0; i < textNodes.length; i++) {
      const tn = textNodes[i];
      const next = translateTextPreserveSpace(tn.nodeValue);
      if (next !== null && next !== tn.nodeValue) {
        tn.nodeValue = next;
      }
    }
  }

  // Lazy-load full English lesson content for /learn/lesson/<id>/ and /moduller/ders/<id>/
  let lessonDict = null;
  let lessonPlainDict = null;
  let lessonLoading = false;

  function decodeEntities(s) {
    const t = document.createElement("textarea");
    t.innerHTML = s;
    return t.value;
  }

  function stripTags(s) {
    return String(s || "").replace(/<[^>]+>/g, " ");
  }

  function applyLessonDict() {
    if (!lessonDict) return;
    const article = document.querySelector("article.l-main");
    if (!article) return;

    const lookup = (el, useHtml) => {
      if (useHtml) {
        const k = norm(el.innerHTML);
        if (Object.prototype.hasOwnProperty.call(lessonDict, k)) return lessonDict[k];
      }
      const pk = norm(el.textContent);
      if (Object.prototype.hasOwnProperty.call(lessonDict, pk)) return lessonDict[pk];
      if (Object.prototype.hasOwnProperty.call(lessonPlainDict, pk)) return lessonPlainDict[pk];
      return null;
    };

    const BLOCK_INNER = "p,div,ul,ol,table,button,input,svg,i";
    // 1. Rich leaf elements (preserving <strong>, <b>, <em> while keeping buttons/inputs/icons intact)
    const richEls = article.querySelectorAll(
      "section.kisaca li, .lesson-body p, .lesson-body li, .lesson-body blockquote, .lesson-body h2, .lesson-body h3, .lesson-body h4, " +
      "aside.callout .tag, aside.callout b, aside.callout p, " +
      "section.steps-block h3, section.steps-block li b, section.steps-block li p, " +
      "section.evidence h3, section.evidence li b, section.evidence li p, section.evidence .ev, " +
      "section.stats-block .stat-card b, section.stats-block .stat-card span, " +
      ".viz-title, .viz-note, .viz-src, figcaption, .tbl caption, .tbl th, .tbl td, " +
      ".game-situation, .game-q, .opt-t, .game .why, .sort-t, button.sort-pick, button.order-pick, " +
      ".checklist label span"
    );
    richEls.forEach((el) => {
      if (el.closest(".refs-wrap, .refs, .lesson-actions, .game-nojs, .anladim-head, .anladim-done")) return;
      if (el.dataset.alEnDone === "1") return;
      const isBtn = el.tagName === "BUTTON";
      if (!isBtn && el.querySelector(BLOCK_INNER)) {
        // Icon-bearing heading/li: translate direct text nodes only
        el.childNodes.forEach((cn) => {
          if (cn.nodeType === 3 && /\S/.test(cn.nodeValue)) {
            const k = norm(cn.nodeValue);
            const hit = lessonDict[k] || lessonPlainDict[k];
            if (hit) {
              const lead = cn.nodeValue.match(/^\s*/)[0];
              const trail = cn.nodeValue.match(/\s*$/)[0];
              cn.nodeValue = lead + stripTags(hit).trim() + trail;
            }
          }
        });
        return;
      }
      const hit = lookup(el, true);
      if (hit && norm(el.innerHTML) !== norm(hit)) {
        el.innerHTML = hit;
        el.dataset.alEnDone = "1";
      }
    });

    // 2. Legend items (<li><i></i>Text</li>) and any icon-bearing headings
    article.querySelectorAll(".legend li, .sec h3, .sec h4, h2, h3, h4").forEach((el) => {
      if (el.closest(".refs-wrap, .refs")) return;
      el.childNodes.forEach((cn) => {
        if (cn.nodeType === 3 && /\S/.test(cn.nodeValue)) {
          const k = norm(cn.nodeValue);
          const hit = lessonDict[k] || lessonPlainDict[k];
          if (hit) {
            const lead = cn.nodeValue.match(/^\s*/)[0];
            const trail = cn.nodeValue.match(/\s*$/)[0];
            cn.nodeValue = lead + stripTags(hit).trim() + trail;
          }
        }
      });
    });

    // 3. SVG diagram <text> labels
    article.querySelectorAll("svg text").forEach((el) => {
      const k = norm(el.textContent);
      const hit = lessonDict[k] || lessonPlainDict[k];
      if (hit) el.textContent = stripTags(hit).trim();
    });
  }

  function loadLessonTranslation() {
    if (lessonDict || lessonLoading) return;
    const m = location.pathname.match(/\/(?:learn\/lesson|moduller\/ders)\/([a-f0-9]+)\/?$/i);
    if (!m) return;
    lessonLoading = true;
    const base = window.__AUTILEARN_BASE || "/projeler/autilearn";
    fetch(`${base}/data/lessons_en/${m[1]}.json?v=20261207e`)
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        if (!raw || typeof raw !== "object") return;
        lessonDict = {};
        lessonPlainDict = {};
        for (const [k, v] of Object.entries(raw)) {
          const nk = norm(k);
          lessonDict[nk] = v;
          const dec = norm(decodeEntities(k));
          lessonDict[dec] = v;
          const pk = norm(stripTags(dec));
          if (pk && !lessonPlainDict[pk]) lessonPlainDict[pk] = v;
        }
        applyAll();
      })
      .catch(() => {});
  }

  // Wrap confirm/alert for dynamic Turkish dialogs
  const origConfirm = window.confirm.bind(window);
  window.confirm = function (msg) {
    const t = translateExactOrPattern(msg);
    return origConfirm(t || msg);
  };
  const origAlert = window.alert.bind(window);
  window.alert = function (msg) {
    const t = translateExactOrPattern(msg);
    return origAlert(t || msg);
  };

  let applying = false;
  let scheduled = false;

  function applyAll() {
    if (applying) return;
    applying = true;
    try {
      if (document.title) {
        const nextTitle = translateExactOrPattern(document.title);
        if (nextTitle && nextTitle !== document.title) document.title = nextTitle;
      }
      if (document.body) {
        translateElementTree(document.body);
        applyLessonDict();
        loadLessonTranslation();
      }
    } finally {
      applying = false;
    }
  }

  function scheduleApply() {
    if (scheduled || applying) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      applyAll();
    });
  }

  window.__AL_I18N_APPLY = applyAll;
  window.__AL_I18N_T = function (str) {
    return translateExactOrPattern(str) || str;
  };

  function startObserver() {
    applyAll();
    const obs = new MutationObserver((mutations) => {
      if (applying) return;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === "childList" && m.addedNodes.length) {
          scheduleApply();
          return;
        }
        if (m.type === "characterData" || m.type === "attributes") {
          scheduleApply();
          return;
        }
      }
    });
    obs.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title"],
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver);
  } else {
    startObserver();
  }
})();
