(function (global) {
  'use strict';

  const STRINGS = {
    ar: {
      gameTitle: 'ساحة الأفاعي 3D',
      gameSubtitle: 'معركة الانزلاق التكتيكية',
      playerNameLabel: 'اسم اللاعب',
      playerNamePlaceholder: 'أدخل اسمك...',
      selectSkin: 'اختر المظهر',
      skinPreviewTitle: 'معاينة ثلاثية الأبعاد مباشرة',
      modeHost: 'استضافة غرفة',
      modeJoin: 'انضمام لغرفة',
      botCountLabel: 'البوتات',
      difficultyLabel: 'الذكاء',
      diffEasy: 'سهل',
      diffNormal: 'متوسط',
      diffHard: 'تكتيكي',
      playNow: 'ابدأ المعركة',
      customizeControls: 'الأزرار',
      soundOn: 'صوت',
      soundOff: 'صامت',
      themeDark: 'ليلي',
      themeLight: 'نهاري',
      langSwitch: 'EN',
      score: 'النقاط',
      length: 'الطول',
      kills: 'الإقصاءات',
      rank: 'الترتيب',
      leaderboard: 'المتصدرون',
      boost: 'تسريع',
      hostTitle: 'غرفة اللعب الجماعي',
      hostDesc: 'فعّل نقطة الاتصال أو اتصل بنفس شبكة الواي فاي، ثم شغّل الغرفة لتظهر لأصدقائك تلقائياً.',
      startServer: 'تفعيل الغرفة',
      serverRunning: 'الغرفة نشطة — مرئية للأصدقاء تلقائياً',
      serverStopped: 'الغرفة متوقفة',
      startMatch: 'بدء المباراة للجميع',
      connectedPlayers: 'اللاعبون في الغرفة',
      joinTitle: 'الغرف المتاحة على الشبكة',
      joinDesc: 'اتصل بنفس شبكة المضيف أو نقطة الاتصال، وستظهر الغرف النشطة هنا تلقائياً.',
      scanLan: 'تحديث البحث',
      scanning: 'جاري البحث التلقائي عن الغرف...',
      noServerFound: 'لا توجد غرف نشطة حالياً — تأكد أن المضيف فعّل الغرفة على نفس الشبكة.',
      serverFound: 'تم العثور على غرف نشطة!',
      connectBtn: 'انضمام الآن',
      connecting: 'جاري الدخول للغرفة...',
      connectedWait: 'تم الانضمام! بانتظار المضيف لبدء المباراة...',
      back: 'رجوع',
      gameOver: 'انتهت الجولة!',
      finalScore: 'النتيجة النهائية',
      bestScore: 'أفضل نتيجة',
      killedBy: 'تم إقصاؤك بواسطة',
      hitWall: 'اصطدمت بحدود الساحة',
      playAgain: 'العب مجدداً',
      mainMenu: 'القائمة',
      customizerTitle: 'تخصيص الأزرار',
      customizerHint: 'اسحب أي زر لتغيير مكانه، واستخدم الشريط لتكبيره/تصغيره.',
      selectedControl: 'المحدد',
      scaleLabel: 'الحجم',
      resetLayout: 'إعادة ضبط',
      saveLayout: 'حفظ',
      ctrlJoystick: 'عصا التحكم',
      ctrlBoost: 'زر التسريع',
      ctrlHud: 'شريط النقاط',
      ctrlLeaderboard: 'قائمة المتصدرين',
      ctrlMinimap: 'الخريطة والقائمة',
      skinNeon: 'سايبر نيون',
      skinDragon: 'تنين اللهب',
      skinTiger: 'نمر الساحة',
      skinRainbow: 'طيف قوس قزح',
      skinMech: 'درع آلي',
      skinRoyal: 'ذهب ملكي',
      skinFrost: 'صقيع قطبي',
      skinViper: 'أفعى الظل',
      killEvent: 'أقصى',
      powerSpeed: 'سرعة فائقة',
      powerDouble: 'نقاط 2x',
      powerMagnet: 'مغناطيس',
      powerShield: 'درع البداية',
      gfxLow: 'أجهزة ضعيفة',
      gfxSmart: 'متوازن ذكي',
      gfxSmooth: 'فائق السلاسة',
      gfxHigh: 'عالي الدقة',
      gfxLowDesc: 'أقصى توفير للأجهزة الضعيفة جداً',
      gfxSmartDesc: 'دقة واضحة وأداء خفيف بدون فقدان الجمال',
      gfxSmoothDesc: 'توازن ممتاز وسلاسة عالية',
      gfxHighDesc: 'أعلى دقة وتفاصيل وإضاءة كاملة',
      joinedRoomBadge: 'تم الدخول إلى الغرفة — بانتظار المضيف',
      leaveRoom: 'مغادرة الغرفة',
      kickedByHost: 'تمت إزالتك من الغرفة بواسطة المضيف',
      hostBadge: 'المضيف',
      igSettingsTitle: 'إعدادات المباراة',
      igGfxLabel: 'جودة الرسومات والأداء',
      igCustomizeBtn: 'تخصيص أماكن وأحجام الأزرار',
      igResumeBtn: 'متابعة اللعب',
      playBotsBtn: 'اللعب ضد البوتات',
      playBotsSub: 'ساحة فردية سريعة',
      multiplayerSection: 'اللعب الجماعي (سيرفر)',
      btnSkins: 'المظاهر والأشكال',
      btnBotConfig: 'إعدادات البوتات',
      btnHudLayout: 'الأزرار وواجهة HUD',
      btnGraphics: 'الرسومات والأداء',
      skinsModalTitle: 'اختر مظهر الأفعى',
      botsModalTitle: 'إعدادات البوتات والذكاء',
      gfxModalTitle: 'جودة الرسومات والأداء',
      closeBtn: 'تم',
      exitConfirmTitle: 'تأكيد الخروج',
      exitConfirmDesc: 'هل تريد الخروج من المباراة والعودة إلى القائمة الرئيسية؟',
      exitConfirmYes: 'نعم، خروج',
      exitConfirmNo: 'متابعة اللعب',
      pingLabel: 'البينج',
      igResetMatchBtn: 'إعادة الجولة للجميع',
      disconnectTitle: 'انقطع الاتصال بالسيرفر',
      disconnectDesc: 'أغلق المضيف الغرفة أو انقطع الاتصال بالشبكة المحلية.',
      disconnectBackBtn: 'العودة للقائمة'
    },
    en: {
      gameTitle: 'SerpentArena 3D',
      gameSubtitle: 'Tactical 3D Slither Combat',
      playerNameLabel: 'Player Name',
      playerNamePlaceholder: 'Enter name...',
      selectSkin: 'Select Skin',
      skinPreviewTitle: 'Live 3D Preview',
      modeHost: 'Host Room',
      modeJoin: 'Join Room',
      botCountLabel: 'Bots',
      difficultyLabel: 'AI Level',
      diffEasy: 'Casual',
      diffNormal: 'Balanced',
      diffHard: 'Tactical',
      playNow: 'Deploy to Arena',
      customizeControls: 'Controls',
      soundOn: 'Audio',
      soundOff: 'Muted',
      themeDark: 'Dark',
      themeLight: 'Light',
      langSwitch: 'AR',
      score: 'Score',
      length: 'Length',
      kills: 'Elims',
      rank: 'Rank',
      leaderboard: 'Leaderboard',
      boost: 'BOOST',
      hostTitle: 'Multiplayer Room',
      hostDesc: 'Connect to the same Wi-Fi or enable Hotspot, then activate the room so friends see it automatically.',
      startServer: 'Activate Room',
      serverRunning: 'Room Active — Visible to Friends',
      serverStopped: 'Room Offline',
      startMatch: 'Launch Match',
      connectedPlayers: 'Players in Room',
      joinTitle: 'Available Network Rooms',
      joinDesc: 'Connect to the host Wi-Fi or Hotspot. Active rooms appear here automatically.',
      scanLan: 'Refresh Scan',
      scanning: 'Auto-scanning network for rooms...',
      noServerFound: 'No active rooms found yet. Make sure host activated the room.',
      serverFound: 'Active rooms found!',
      connectBtn: 'Join Room',
      connecting: 'Joining room...',
      connectedWait: 'Joined! Waiting for host to launch...',
      back: 'Back',
      gameOver: 'Eliminated!',
      finalScore: 'Final Score',
      bestScore: 'Best Score',
      killedBy: 'Eliminated by',
      hitWall: 'Collided with Arena Perimeter',
      playAgain: 'Redeploy',
      mainMenu: 'Menu',
      customizerTitle: 'Controls Customizer',
      customizerHint: 'Drag any control to move it, use slider to resize (0.6x–1.8x).',
      selectedControl: 'Selected',
      scaleLabel: 'Scale',
      resetLayout: 'Reset',
      saveLayout: 'Save',
      ctrlJoystick: 'Joystick',
      ctrlBoost: 'Boost Button',
      ctrlHud: 'Score HUD',
      ctrlLeaderboard: 'Leaderboard',
      ctrlMinimap: 'Minimap & Menu',
      skinNeon: 'Cyber Neon',
      skinDragon: 'Dragon Fire',
      skinTiger: 'Arena Tiger',
      skinRainbow: 'Prism Spectrum',
      skinMech: 'Mech Chrome',
      skinRoyal: 'Royal Gold',
      skinFrost: 'Frost Wyrm',
      skinViper: 'Shadow Viper',
      killEvent: 'eliminated',
      powerSpeed: 'Hyper Speed',
      powerDouble: '2x Score',
      powerMagnet: 'Magnet',
      powerShield: 'Spawn Shield',
      gfxLow: 'Low-End Fast',
      gfxSmart: 'Smart Lite',
      gfxSmooth: 'Ultra Smooth',
      gfxHigh: 'High Quality',
      gfxLowDesc: 'Maximum FPS for very weak devices',
      gfxSmartDesc: 'Crisp 1.0x look with lightweight shading',
      gfxSmoothDesc: 'Great balance & smooth 60fps',
      gfxHighDesc: 'Full resolution, reflections & detail',
      joinedRoomBadge: 'Joined Room — Waiting for Host',
      leaveRoom: 'Leave Room',
      kickedByHost: 'You were removed from the room by the host',
      hostBadge: 'Host',
      igSettingsTitle: 'Match Settings',
      igGfxLabel: 'Graphics & Performance',
      igCustomizeBtn: 'Customize Controls & HUD',
      igResumeBtn: 'Resume Match',
      playBotsBtn: 'Play vs Bots',
      playBotsSub: 'Instant Solo Arena',
      multiplayerSection: 'Multiplayer (LAN)',
      btnSkins: 'Skins & Shapes',
      btnBotConfig: 'Bot Settings',
      btnHudLayout: 'Controls & HUD',
      btnGraphics: 'Graphics & FPS',
      skinsModalTitle: 'Select Serpent Skin',
      botsModalTitle: 'Bots & AI Settings',
      gfxModalTitle: 'Graphics & Performance',
      closeBtn: 'Done',
      exitConfirmTitle: 'Leave Match?',
      exitConfirmDesc: 'Are you sure you want to exit the match and return to the main menu?',
      exitConfirmYes: 'Yes, Exit',
      exitConfirmNo: 'Stay in Match',
      pingLabel: 'Ping',
      igResetMatchBtn: 'Reset Match for All',
      disconnectTitle: 'Disconnected from Server',
      disconnectDesc: 'The host closed the room or the LAN connection was lost.',
      disconnectBackBtn: 'Main Menu'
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
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key] !== undefined) el.setAttribute('placeholder', dict[key]);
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
