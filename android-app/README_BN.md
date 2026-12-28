# নূর শিল্ড Android APK (কম্পিউটার ছাড়াই Chrome দিয়ে বিল্ড করার নিয়ম)

এই ফোল্ডারে আপনার **নিজস্ব আসল Android (Kotlin) অ্যাপের** সম্পূর্ণ কোড রয়েছে—যা নির্ধারিত সময় শেষ না হওয়া পর্যন্ত:
- ফোনের **Settings অ্যাপ** সম্পূর্ণ লক রাখে (ঐচ্ছিক টগল সহ)।
- **Private DNS, Device Admin, Accessibility, তারিখ ও সময়, এবং Uninstall পেজ** খোলার সাথে সাথে বন্ধ করে দেয়।
- **Device Admin** চালু থাকলে আনইনস্টল বাটন বন্ধ রাখে।
- ব্রাউজারে অশ্লীল শব্দ সার্চ করলে সরাসরি ব্লক স্ক্রিন দেখায়।
- ফোনের তারিখ/সময় বদলালেও `elapsedRealtime()` দিয়ে লক সময় রক্ষা করে।

---

## মোবাইলের Chrome দিয়ে APK বানানোর ধাপসমূহ

1. **GitHub-এ আপলোড করুন:** AI Studio থেকে এই পুরো প্রোজেক্টটি আপনার একটি ফ্রি **GitHub** রিপোজিটরিতে Push / Export করুন।
2. **GitHub Actions চালু করুন:** মোবাইলের Chrome দিয়ে আপনার GitHub রিপোজিটরিতে গিয়ে **Actions** ট্যাবে ট্যাপ করুন → **Build Noor Shield Android APK** সিলেক্ট করুন → **Run workflow** চাপুন (কোড push করলেই অটোমেটিক শুরু হয়)।
3. **APK ডাউনলোড করুন:** ২–৩ মিনিট পর বিল্ড সবুজ টিক (✓) হলে সেই বিল্ডে ঢুকে নিচে **Artifacts** থেকে **`noor-shield-apk`** ডাউনলোড করে জিপ (ZIP) আনজিপ করুন। ভেতরে **`app-debug.apk`** পাবেন।
4. **ফোনে ইনস্টল ও চালু করুন:**
   - `app-debug.apk` ফাইলটি ইনস্টল করুন (*Install unknown apps* অনুমতি দিন)।
   - **Android 13 / 14+ (Samsung):** Accessibility চালু করতে গেলে "Restricted setting" দেখালে ফোনের **Settings → Apps → নূর শিল্ড → উপরের ⋮ মেনু → Allow restricted settings** অন করুন।
   - প্রথমে ফোনের **Private DNS**-এ `family.adguard-dns.com` বসান।
   - এরপর অ্যাপের ভেতরে **Accessibility Service** ও **Device Admin** চালু করে সময় নির্ধারণ করে **কঠোর সময়-লক চালু করুন** চাপুন।

> **সতর্কতা:** “সম্পূর্ণ Settings অ্যাপ লক করুন” চালু করার আগে Wi-Fi, Bluetooth ও Private DNS ঠিকভাবে সেট করে নেবেন, কারণ নির্ধারিত সময় শেষ না হওয়া পর্যন্ত Settings অ্যাপ খোলা যাবে না।
