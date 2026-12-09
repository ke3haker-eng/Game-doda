(function (global) {
  'use strict';

  const STRINGS = {
    ar: {
      gameTitle: 'ساحة الأفاعي 3D',
      gameSubtitle: 'معركة الانزلاق التكتيكية — بوتات ولعب جماعي أوفلاين',
      playerNameLabel: 'اسم اللاعب',
      playerNamePlaceholder: 'أدخل اسمك...',
      selectSkin: 'اختر المظهر',
      modeSolo: 'لعب فردي (مع بوتات)',
      modeHost: 'استضافة سيرفر (نقطة الاتصال)',
      modeJoin: 'انضمام لسيرفر (نقطة الاتصال)',
      botCountLabel: 'عدد البوتات',
      difficultyLabel: 'ذكاء البوتات',
      diffEasy: 'سهل',
      diffNormal: 'متوسط',
      diffHard: 'تكتيكي',
      playNow: 'ابدأ المعركة',
      customizeControls: 'تخصيص أزرار التحكم',
      settings: 'الإعدادات',
      soundOn: 'الصوت: مفعل',
      soundOff: 'الصوت: صامت',
      themeDark: 'الوضع الليلي',
      themeLight: 'الوضع النهاري',
      langSwitch: 'English',
      score: 'النقاط',
      length: 'الطول',
      kills: 'الإقصاءات',
      rank: 'الترتيب',
      leaderboard: 'قائمة المتصدرين',
      boost: 'تسريع',
      hostTitle: 'غرفة نقطة الاتصال (سيرفر محلي)',
      hostDesc: 'فعّل نقطة الاتصال على هاتفك، ثم اضغط تشغيل السيرفر ليظهر لأصدقائك تلقائياً.',
      startServer: 'تشغيل السيرفر',
      stopServer: 'إيقاف السيرفر',
      serverRunning: 'السيرفر يعمل على المنفذ 8765',
      serverStopped: 'السيرفر متوقف',
      copyIp: 'نسخ العنوان',
      copied: 'تم النسخ!',
      startMatch: 'بدء المباراة للجميع',
      connectedPlayers: 'اللاعبون المتصلون',
      joinTitle: 'الانضمام لسيرفر نقطة الاتصال',
      joinDesc: 'اتصل بشبكة نقطة الاتصال الخاصة بالمضيف، ثم ابحث تلقائياً أو أدخل العنوان.',
      scanLan: 'بحث تلقائي عن السيرفر',
      scanning: 'جاري الفحص...',
      noServerFound: 'لم يتم العثور على سيرفر. تأكد من تشغيله أو أدخل IP يدوياً.',
      serverFound: 'تم العثور على سيرفر!',
      manualIpPlaceholder: 'مثال: 192.168.43.1',
      connectBtn: 'اتصال',
      connecting: 'جاري الاتصال...',
      connectedWait: 'متصل! بانتظار بدء المضيف...',
      back: 'رجوع',
      gameOver: 'انتهت الجولة!',
      finalScore: 'النتيجة النهائية',
      bestScore: 'أفضل نتيجة',
      killedBy: 'تم إقصاؤك بواسطة',
      hitWall: 'اصطدمت بحدود الساحة',
      playAgain: 'العب مجدداً',
      mainMenu: 'القائمة الرئيسية',
      customizerTitle: 'تخصيص أماكن وأحجام الأزرار',
      customizerHint: 'اسحب أي زر لتغيير مكانه، أو استخدم شريط الحجم لتكبيره/تصغيره.',
      selectedControl: 'العنصر المحدد',
      scaleLabel: 'الحجم',
      resetLayout: 'إعادة ضبط',
      saveLayout: 'حفظ وإغلاق',
      ctrlJoystick: 'عصا التحكم',
      ctrlBoost: 'زر التسريع',
      ctrlHud: 'شريط النقاط',
      skinNeon: 'سايبر نيون',
      skinDragon: 'تنين اللهب',
      skinTiger: 'نمر الساحة',
      skinRainbow: 'طيف قوس قزح',
      skinMech: 'درع آلي',
      skinRoyal: 'ذهب ملكي',
      skinFrost: 'صقيع قطبي',
      skinViper: 'أفعى الظل',
      killEvent: 'أقصى',
      pause: 'إيقاف مؤقت',
      resume: 'استمرار',
      you: 'أنت',
      botTag: 'بوت',
      hostTag: 'مضيف'
    },
    en: {
      gameTitle: 'SerpentArena 3D',
      gameSubtitle: 'Tactical 3D Slither Combat — AI Bots & Offline LAN',
      playerNameLabel: 'Player Name',
      playerNamePlaceholder: 'Enter your name...',
      selectSkin: 'Select Skin',
      modeSolo: 'Solo vs AI Bots',
      modeHost: 'Host Hotspot Server',
      modeJoin: 'Join Hotspot Server',
      botCountLabel: 'AI Bots Count',
      difficultyLabel: 'Bot Intelligence',
      diffEasy: 'Casual',
      diffNormal: 'Balanced',
      diffHard: 'Tactical',
      playNow: 'Deploy to Arena',
      customizeControls: 'Customize Controls',
      settings: 'Settings',
      soundOn: 'Audio: ON',
      soundOff: 'Audio: MUTED',
      themeDark: 'Dark Mode',
      themeLight: 'Light Mode',
      langSwitch: 'العربية',
      score: 'Score',
      length: 'Length',
      kills: 'Elims',
      rank: 'Rank',
      leaderboard: 'Leaderboard',
      boost: 'BOOST',
      hostTitle: 'Hotspot LAN Server',
      hostDesc: 'Enable your phone hotspot, start the server, and friends can auto-discover it.',
      startServer: 'Start Server',
      stopServer: 'Stop Server',
      serverRunning: 'Server Active on Port 8765',
      serverStopped: 'Server Stopped',
      copyIp: 'Copy IP',
      copied: 'Copied!',
      startMatch: 'Launch Match',
      connectedPlayers: 'Connected Players',
      joinTitle: 'Join Hotspot Server',
      joinDesc: 'Connect to the host hotspot Wi-Fi, then auto-scan or enter the host IP.',
      scanLan: 'Auto-Discover Server',
      scanning: 'Scanning...',
      noServerFound: 'No server found. Make sure host started the server or enter IP.',
      serverFound: 'Server Found!',
      manualIpPlaceholder: 'e.g. 192.168.43.1',
      connectBtn: 'Connect',
      connecting: 'Connecting...',
      connectedWait: 'Connected! Waiting for host to launch...',
      back: 'Back',
      gameOver: 'Eliminated!',
      finalScore: 'Final Score',
      bestScore: 'Best Score',
      killedBy: 'Eliminated by',
      hitWall: 'Collided with Arena Perimeter',
      playAgain: 'Redeploy',
      mainMenu: 'Main Menu',
      customizerTitle: 'Touch Controls Customizer',
      customizerHint: 'Drag any control to reposition it, and use the slider to resize (0.6x–1.8x).',
      selectedControl: 'Selected Control',
      scaleLabel: 'Scale',
      resetLayout: 'Reset Default',
      saveLayout: 'Save & Close',
      ctrlJoystick: 'Joystick',
      ctrlBoost: 'Boost Button',
      ctrlHud: 'Score HUD',
      skinNeon: 'Cyber Neon',
      skinDragon: 'Dragon Fire',
      skinTiger: 'Arena Tiger',
      skinRainbow: 'Prism Spectrum',
      skinMech: 'Mech Chrome',
      skinRoyal: 'Royal Gold',
      skinFrost: 'Frost Wyrm',
      skinViper: 'Shadow Viper',
      killEvent: 'eliminated',
      pause: 'Pause',
      resume: 'Resume',
      you: 'You',
      botTag: 'BOT',
      hostTag: 'HOST'
    }
  };

  let currentLang = 'ar';

  function loadLanguage() {
    try {
      const saved = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('lang')
        : localStorage.getItem('sa_lang');
      if (saved === 'en' || saved === 'ar') {
        currentLang = saved;
      }
    } catch (e) {}
    applyLanguage();
  }

  function setLanguage(lang) {
    if (lang !== 'ar' && lang !== 'en') return;
    currentLang = lang;
    try {
      localStorage.setItem('sa_lang', lang);
      if (global.AndroidBridge && global.AndroidBridge.savePref) {
        global.AndroidBridge.savePref('lang', lang);
      }
    } catch (e) {}
    applyLanguage();
  }

  function toggleLanguage() {
    setLanguage(currentLang === 'ar' ? 'en' : 'ar');
  }

  function applyLanguage() {
    const html = document.documentElement;
    html.lang = currentLang;
    html.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    const dict = STRINGS[currentLang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) {
        el.textContent = dict[key];
      }
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key] !== undefined) {
        el.setAttribute('placeholder', dict[key]);
      }
    });
  }

  function t(key) {
    return (STRINGS[currentLang] && STRINGS[currentLang][key]) || key;
  }

  function getLang() {
    return currentLang;
  }

  global.I18N = {
    loadLanguage,
    setLanguage,
    toggleLanguage,
    applyLanguage,
    t,
    getLang
  };
})(window);
