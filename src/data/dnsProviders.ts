import { DnsProvider, HardeningItem } from '../types/shield';

export const DNS_PROVIDERS: DnsProvider[] = [
  {
    id: 'kahf',
    nameBn: 'কাহাফ গার্ড ডিএনএস (সুপারিশকৃত)',
    nameEn: 'Kahf Guard DNS',
    shortDescBn: 'বাংলাদেশি ও মুসলিম ব্যবহারকারীদের জন্য বিশেষভাবে তৈরি — অশ্লীলতা, জুয়া ও ক্ষতিকর সাইট ব্লক করে।',
    androidPrivateDns: 'adult.kahfguard.com',
    dohUrl: 'https://adult.kahfguard.com/dns-query',
    dotHostname: 'adult.kahfguard.com',
    ipv4Primary: '94.140.14.15',
    ipv4Secondary: '94.140.15.16',
    safeSearchEnforced: true,
    youtubeRestricted: false,
    officialSite: 'https://kahfguard.com',
    notesBn:
      'সর্বোত্তম সুরক্ষার জন্য সরাসরি কাহাফ গার্ড অ্যাপের সাথে ব্যবহার করুন অথবা অ্যাডাল্ট/ফ্যামিলি ডিএনএস হোস্টনেম সেট করুন। ডোমেইন হোস্টনেম সেট করার পর কাহাফ গার্ডের অফিশিয়াল ওয়েবসাইটে আপনার সর্বশেষ ঠিকানা যাচাই করে নেওয়া উত্তম।',
    blocklistStrengthBn: 'উচ্চ (অশ্লীল ও জুয়া ফিল্টার)',
  },
  {
    id: 'cloudflare-family',
    nameBn: 'ক্লাউডফ্লেয়ার ফ্যামিলি',
    nameEn: 'Cloudflare for Families (1.1.1.3)',
    shortDescBn: 'অত্যন্ত দ্রুতগতির বিশ্বস্ত ফ্যামিলি ডিএনএস — ম্যালওয়্যার ও প্রাপ্তবয়স্ক ওয়েবসাইট সরাসরি ব্লক করে।',
    androidPrivateDns: 'family.cloudflare-dns.com',
    dohUrl: 'https://family.cloudflare-dns.com/dns-query',
    dotHostname: 'family.cloudflare-dns.com',
    ipv4Primary: '1.1.1.3',
    ipv4Secondary: '1.0.0.3',
    safeSearchEnforced: false,
    youtubeRestricted: false,
    officialSite: 'https://one.one.one.one/family/',
    notesBn:
      'গতি অত্যন্ত ভালো এবং বাংলাদেশের সব মোবাইল অপারেটর ও ব্রডব্যান্ডে স্থিতিশীলভাবে কাজ করে। গুগল সেফসার্চ আলাদাভাবে ব্রাউজারে লক করলে আরও শক্তিশালী হয়।',
    blocklistStrengthBn: 'উচ্চ ও দ্রুতগতি',
  },
  {
    id: 'adguard-family',
    nameBn: 'অ্যাডগার্ড ফ্যামিলি প্রটেকশন',
    nameEn: 'AdGuard Family DNS',
    shortDescBn: 'অশ্লীল কনটেন্ট, ট্র্যাকার, ক্ষতিকর বিজ্ঞাপন ব্লক এবং সার্চ ইঞ্জিনে সেফসার্চ বাধ্যতামূলক করে।',
    androidPrivateDns: 'family.adguard-dns.com',
    dohUrl: 'https://family.adguard-dns.com/dns-query',
    dotHostname: 'family.adguard-dns.com',
    ipv4Primary: '94.140.14.15',
    ipv4Secondary: '94.140.15.16',
    safeSearchEnforced: true,
    youtubeRestricted: true,
    officialSite: 'https://adguard-dns.io',
    notesBn:
      'সার্চ করলেও অশ্লীল ছবি ও লিংক না আসার জন্য এটি দারুণ কার্যকর — গুগল, বিং, ডাকডাকগো সেফসার্চ এবং ইউটিউব রেস্ট্রিক্টেড মোড স্বয়ংক্রিয়ভাবে চালু রাখে।',
    blocklistStrengthBn: 'অতি উচ্চ (সেফসার্চ ও বিজ্ঞাপন ব্লকসহ)',
  },
  {
    id: 'cleanbrowsing-adult',
    nameBn: 'ক্লিনব্রাউজিং অ্যাডাল্ট ফিল্টার',
    nameEn: 'CleanBrowsing Adult Filter',
    shortDescBn: 'সব ধরনের প্রাপ্তবয়স্ক ওয়েবসাইট, প্রক্সি ও মিক্সড-কনটেন্ট সাইট কঠোরভাবে বন্ধ রাখে।',
    androidPrivateDns: 'adult-filter-dns.cleanbrowsing.org',
    dohUrl: 'https://doh.cleanbrowsing.org/doh/adult-filter/',
    dotHostname: 'adult-filter-dns.cleanbrowsing.org',
    ipv4Primary: '185.228.168.10',
    ipv4Secondary: '185.228.169.11',
    safeSearchEnforced: true,
    youtubeRestricted: false,
    officialSite: 'https://cleanbrowsing.org',
    notesBn:
      'ক্লিনব্রাউজিংয়ে ভিপিএন বা প্রক্সি বাইপাস করার অনেক সাধারণ সাইটও ব্লক থাকে। ফ্যামিলি ফিল্টার মোড নিলে ইউটিউব রেস্ট্রিক্টেড মোডও চালু হয়।',
    blocklistStrengthBn: 'অতি উচ্চ (প্রক্সি ও সেফসার্চসহ)',
  },
  {
    id: 'nextdns',
    nameBn: 'নেক্সটডিএনএস (কাস্টম প্রোফাইল)',
    nameEn: 'NextDNS Custom Profile',
    shortDescBn: 'নিজের তৈরি প্রোফাইল আইডি দিয়ে নির্দিষ্ট অ্যাপ (যেমন Reddit, X, Telegram) ও সাইট পর্যন্ত ব্লক করা যায়।',
    androidPrivateDns: 'YOUR-ID.dns.nextdns.io',
    dohUrl: 'https://dns.nextdns.io/YOUR-ID',
    dotHostname: 'YOUR-ID.dns.nextdns.io',
    ipv4Primary: '45.90.28.0',
    ipv4Secondary: '45.90.30.0',
    safeSearchEnforced: true,
    youtubeRestricted: true,
    supportsCustomId: true,
    officialSite: 'https://nextdns.io',
    notesBn:
      'আপনার ফ্রি নেক্সটডিএনএস অ্যাকাউন্ট খুলে Parental Control → Pornography ও SafeSearch চালু করে দিন। তারপর পাসওয়ার্ড কোনো বিশ্বস্ত বন্ধুর কাছে রেখে দিন — তাহলে নিজেও পরিবর্তন করতে পারবেন না।',
    blocklistStrengthBn: 'সর্বোচ্চ কাস্টমাইজেশন',
  },
];

export const HARDENING_CHECKLIST: HardeningItem[] = [
  {
    id: 'dns-lock',
    platform: 'all',
    titleBn: 'প্রাইভেট ডিএনএস বা আইওএস প্রোফাইল সেট করুন',
    descriptionBn: 'শুধু ব্রাউজার এক্সটেনশন নয়, পুরো মোবাইলের নেটওয়ার্ক স্তরে অশ্লীল ডোমেইন ও সেফসার্চ লক করুন।',
    strengthLabelBn: 'স্তর ১ · মূল সুরক্ষা',
    stepsBn: [
      'অ্যান্ড্রয়েড: Settings → Network & Internet → Private DNS → Private DNS provider hostname-এ অ্যাডগার্ড ফ্যামিলি বা ক্লিনব্রাউজিং হোস্টনেম দিন।',
      'আইফোন: আমাদের “মোবাইল সংযোগ” ট্যাব থেকে .mobileconfig প্রোফাইল ডাউনলোড করে Settings → General → VPN & Device Management থেকে ইনস্টল করুন।',
    ],
  },
  {
    id: 'uninstall-lock',
    platform: 'android',
    titleBn: 'অ্যান্ড্রয়েডে আনইনস্টল প্রতিরোধ (Device Admin / App Lock)',
    descriptionBn: 'নিজে যাতে রাগ বা প্রলোভনের মুহূর্তে সেটিংস বা সুরক্ষা অ্যাপ মুছে ফেলতে না পারেন তার ব্যবস্থা করুন।',
    strengthLabelBn: 'স্তর ২ · আনবাইপাসযোগ্য লক',
    stepsBn: [
      'কাহাফ গার্ড, BlockerHero বা AppBlock-এর মতো নেটিভ অ্যাপে Device Admin এবং Accessibility Permission চালু করুন।',
      'গুগল ফ্যামিলি লিংক বা বিশ্বস্ত বন্ধুর পাসওয়ার্ড দিয়ে ফোন Settings অ্যাপে লক লাগিয়ে দিন, যাতে প্রাইভেট ডিএনএস বদলানো না যায়।',
    ],
  },
  {
    id: 'ios-screentime',
    platform: 'ios',
    titleBn: 'আইফোনে Screen Time ও Content Restrictions লক করুন',
    descriptionBn: 'আইওএস-এ বিশ্বস্ত ব্যক্তির হাতে ৪-সংখ্যার Screen Time পাসকোড থাকলে অ্যাডাল্ট কনটেন্ট ও প্রোফাইল রিমুভ দুটোই বন্ধ থাকে।',
    strengthLabelBn: 'স্তর ২ · সিস্টেম লক',
    stepsBn: [
      'Settings → Screen Time → Content & Privacy Restrictions → Content Restrictions → Web Content → Limit Adult Websites চালু করুন।',
      '“Lock Screen Time Settings” পাসকোড নিজে না রেখে কোনো বিশ্বস্ত বন্ধু বা অভিভাবককে দিয়ে সেট করান।',
    ],
  },
  {
    id: 'safesearch-youtube',
    platform: 'all',
    titleBn: 'সার্চ ইঞ্জিন ও ইউটিউব রেস্ট্রিক্টেড মোড বাধ্যতামূলক করুন',
    descriptionBn: 'গুগল বা বিং-এ সরাসরি সার্চ করলেও যেন অশ্লীল ফলাফল, ছবি বা থাম্বনেইল কখনোই প্রদর্শিত না হয়।',
    strengthLabelBn: 'স্তর ৩ · সার্চ ব্লক',
    stepsBn: [
      'অ্যাডগার্ড ফ্যামিলি (family.adguard-dns.com) ব্যবহার করলে গুগল, বিং, ইয়াহু ও ইউটিউবে সেফসার্চ স্বয়ংক্রিয়ভাবে চালু থাকে।',
      'ইউটিউব অ্যাপে Settings → General → Restricted Mode চালু করুন এবং ব্রাউজারে সেফসার্চ লক করে রাখুন।',
    ],
  },
  {
    id: 'partner-accountability',
    platform: 'all',
    titleBn: 'বিশ্বস্ত সঙ্গী বা অভিভাবকের হাতে রিকভারি কোড রাখুন',
    descriptionBn: 'মানুষ নিজের তৈরি তালা নিজে ভাঙতে পারে — কিন্তু পাসওয়ার্ড বা রিকভারি কোড অন্য কারও কাছে থাকলে প্রতিশ্রুতি ভাঙ্গা কঠিন হয়ে পড়ে।',
    strengthLabelBn: 'স্তর ৪ · মানবিক জবাবদিহিতা',
    stepsBn: [
      'এই অ্যাপে “গার্ডিয়ান কোড” মোডে লক চালু করলে প্রাপ্ত এককালীন কোডটি আপনার বিশ্বস্ত বন্ধু, ভাই বা অভিভাবকের কাছে পাঠিয়ে দিন এবং নিজের ফোন থেকে মুছে ফেলুন।',
      'অথবা “কোনো কোড নয় — পূর্ণ সময় লক” বেছে নিলে মেয়াদ শেষ না হওয়া পর্যন্ত সার্ভার থেকে আনলক করা যাবে না।',
    ],
  },
  {
    id: 'router-lock',
    platform: 'all',
    titleBn: 'বাসার ওয়াই-ফাই রাউটারে ফ্যামিলি ডিএনএস বসান',
    descriptionBn: 'বাসার রাউটারেই ফ্যামিলি ডিএনএস বসালে ফোন, ল্যাপটপ, ট্যাব ও স্মার্ট টিভি — সব ডিভাইস একসাথে সুরক্ষিত থাকে।',
    strengthLabelBn: 'স্তর ৫ · পরিবারিক সুরক্ষা',
    stepsBn: [
      'রাউটার অ্যাডমিন প্যানেলে (যেমন 192.168.0.1) প্রবেশ করে DHCP / WAN DNS সেকশনে 94.140.14.15 এবং 94.140.15.16 বসান।',
      'রাউটারের অ্যাডমিন পাসওয়ার্ড পরিবর্তন করে নিরাপদ স্থানে সংরক্ষণ করুন।',
    ],
  },
];

export const DURATION_PRESETS = [
  { labelBn: '২৪ ঘণ্টা', minutes: 24 * 60 },
  { labelBn: '৩ দিন', minutes: 3 * 24 * 60 },
  { labelBn: '৭ দিন', minutes: 7 * 24 * 60 },
  { labelBn: '৩০ দিন', minutes: 30 * 24 * 60 },
  { labelBn: '৯০ দিন', minutes: 90 * 24 * 60 },
];

export const SAMPLE_BLOCK_TEST_DOMAINS = [
  { labelBn: 'গুগল সেফসার্চ', domain: 'www.google.com' },
  { labelBn: 'ইউটিউব রেস্ট্রিকশন', domain: 'www.youtube.com' },
  { labelBn: 'বিং সার্চ', domain: 'www.bing.com' },
  { labelBn: 'টেস্ট অ্যাডাল্ট ডোমেইন', domain: 'pornhub.com' },
];
