window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  // Weighted skin tone distribution: 76% common warm/ivory, 10% very fair, 8% reddish-brown, 6% deep dark
  const SKIN_COMMON = ['#f2e4d2', '#e9d5be', '#dfc5a8', '#eddcc6', '#e4ccb0'];
  const SKIN_FAIR = ['#f8efe6', '#fbf5ee'];
  const SKIN_REDDISH = ['#c68662', '#b36b4c'];
  const SKIN_DARK = ['#7c5038', '#593726'];
  const HAIR_TONES = ['#2a241e', '#453d35', '#7c756c'];
  const TEMPERAMENTS = ['溫雅端方', '老成持重', '辯才無礙', '機敏多智', '剛正不阿', '儒雅從容', '沉毅寡言', '風度翩翩'];

  function hash(seed, salt) {
    let x = ((seed | 0) ^ ((salt + 1) * 0x9e3779b9)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  }

  function pick(seed, salt, arr) {
    return arr[hash(seed, salt) % arr.length];
  }

  function pickSkinTone(seed) {
    const r = hash(seed, 1) % 100;
    if (r < 76) return pick(seed, 11, SKIN_COMMON);
    if (r < 86) return pick(seed, 12, SKIN_FAIR);
    if (r < 94) return pick(seed, 13, SKIN_REDDISH);
    return pick(seed, 14, SKIN_DARK);
  }

  // Ultra-rare (~3%) uncanny/eerie Easter-egg visage type (-1 = normal, 0..4 = eerie)
  function getEerieType(seed) {
    if ((hash(seed, 77) % 100) < 3) return hash(seed, 78) % 5;
    return -1;
  }

  function getTemperament(seed) {
    const eerie = getEerieType(seed);
    if (eerie >= 0) return pick(seed, 79, ['陰鷙莫測', '神色詭譎', '面有幽氣', '笑意森然']);
    return pick(seed, 99, TEMPERAMENTS);
  }

  function renderHobbyBackdrop(hobby) {
    if (!hobby || !hobby.visual) return '';
    const v = hobby.visual;
    const hs = hobby.petSeed || 137;
    if (v === 'sport_surf') {
      return `<path d="M0,47 Q10,39 19,45 Q28,51 39,43 Q51,36 64,45 L64,64 L0,64 Z" fill="#3a8fa3" opacity="0.24"/><path d="M3,44 Q11,36 18,42 M44,41 Q53,34 61,41" stroke="#2c7a8c" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.55"/><path d="M6,53 Q13,49 20,53" stroke="#fffaf2" stroke-width="1.1" fill="none" opacity="0.7"/>`;
    }
    if (v === 'quirk_stargaze') {
      return `<rect x="0" y="0" width="64" height="28" rx="11" fill="#23324a" opacity="0.16"/><path d="M12,10 A4.5,4.5 0 1,0 16.5,14.5 A3.5,3.5 0 1,1 12,10 Z" fill="#d4a738" opacity="0.82"/><circle cx="24" cy="8" r="1" fill="#b58024" opacity="0.7"/><circle cx="42" cy="9" r="1.1" fill="#b58024" opacity="0.7"/><circle cx="51" cy="18" r="0.9" fill="#b58024" opacity="0.65"/><path d="M24,8 L33,12 L42,9" stroke="#b58024" stroke-width="0.55" fill="none" opacity="0.45" stroke-dasharray="1.5 1.5"/>`;
    }
    if (v === 'quirk_rock') {
      return `<path d="M3,58 L6,35 C8,28 15,27 17,33 C19,38 14,42 18,47 L20,58 Z" fill="#7d7870" opacity="0.48" stroke="#4f4a43" stroke-width="0.8"/><ellipse cx="11" cy="39" rx="2.3" ry="3.2" fill="#f6f1e6" opacity="0.8"/>`;
    }
    if (v === 'life_flower') {
      const flCol = (hs % 2) ? '#c95b6c' : '#d6824b';
      return `<path d="M2,24 Q14,22 22,12 M10,21 Q14,26 17,29" stroke="#5e4635" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.7"/><circle cx="14" cy="18" r="2.3" fill="${flCol}" opacity="0.85"/><circle cx="21" cy="12" r="2" fill="${flCol}" opacity="0.8"/><circle cx="17" cy="28" r="1.9" fill="${flCol}" opacity="0.75"/>`;
    }
    if (v === 'art_read') {
      return `<g opacity="0.55"><rect x="5" y="13" width="3.5" height="19" rx="0.8" fill="#d8c08a" stroke="#7a6234" stroke-width="0.6"/><rect x="9.5" y="15" width="3.5" height="17" rx="0.8" fill="#e2cda0" stroke="#7a6234" stroke-width="0.6"/><rect x="14" y="14" width="3.5" height="18" rx="0.8" fill="#d8c08a" stroke="#7a6234" stroke-width="0.6"/><line x1="5" y1="18" x2="17.5" y2="18" stroke="#7a6234" stroke-width="0.7"/><line x1="5" y1="27" x2="17.5" y2="27" stroke="#7a6234" stroke-width="0.7"/></g>`;
    }
    if (v === 'art_sing') {
      return `<g opacity="0.72" stroke="#8a4f2d" fill="#8a4f2d"><path d="M9,22 Q13,18 17,21" stroke-width="1.1" fill="none"/><ellipse cx="9" cy="25" rx="2" ry="1.4"/><line x1="10.8" y1="25" x2="10.8" y2="17" stroke-width="1.1"/><ellipse cx="16" cy="23" rx="1.8" ry="1.3"/><line x1="17.6" y1="23" x2="17.6" y2="15" stroke-width="1.1"/><line x1="10.8" y1="17" x2="17.6" y2="15" stroke-width="1.4"/><path d="M47,26 Q51,22 55,25" stroke-width="1" fill="none" opacity="0.6"/></g>`;
    }
    if (v === 'art_chess') {
      return `<g opacity="0.42"><rect x="4" y="15" width="16" height="16" rx="1.5" fill="#dfca99" stroke="#6e5732" stroke-width="0.8"/><path d="M8,15 L8,31 M12,15 L12,31 M16,15 L16,31 M4,19 L20,19 M4,23 L20,23 M4,27 L20,27" stroke="#6e5732" stroke-width="0.5"/><circle cx="8" cy="19" r="1.4" fill="#1e1a16"/><circle cx="12" cy="23" r="1.4" fill="#fffaf0" stroke="#444" stroke-width="0.4"/><circle cx="16" cy="19" r="1.4" fill="#1e1a16"/></g>`;
    }
    if (v === 'sport_chariot') {
      return `<g opacity="0.45" stroke="#6b4e2e" fill="none"><circle cx="13" cy="26" r="8.5" stroke-width="1.6"/><circle cx="13" cy="26" r="2.2" fill="#6b4e2e"/><line x1="13" y1="17.5" x2="13" y2="34.5" stroke-width="0.9"/><line x1="4.5" y1="26" x2="21.5" y2="26" stroke-width="0.9"/><line x1="7" y1="20" x2="19" y2="32" stroke-width="0.8"/><line x1="19" y1="20" x2="7" y2="32" stroke-width="0.8"/></g>`;
    }
    if (v === 'sport_hunt') {
      return `<g opacity="0.62"><path d="M8,12 Q16,24 8,36" stroke="#6b4628" stroke-width="1.6" fill="none" stroke-linecap="round"/><line x1="8" y1="12" x2="8" y2="36" stroke="#b5a48b" stroke-width="0.7"/><line x1="5" y1="24" x2="18" y2="24" stroke="#4d3b2c" stroke-width="1.1"/><polygon points="19,24 16,22.5 16,25.5" fill="#4d3b2c"/></g>`;
    }
    return '';
  }

  function renderHobbyForeground(hobby) {
    if (!hobby || !hobby.visual) return '';
    const v = hobby.visual;
    const hs = hobby.petSeed || 137;
    const onRight = (hs % 3 === 0);
    const tx = onRight ? 43 : 4;
    const flip = onRight ? `transform="translate(${tx + 17},42) scale(-1,1)"` : `transform="translate(${tx},42)"`;
    if (v === 'pet_dog') {
      const coat = ['#c99658', '#3c342e', '#e8dcc8', '#9e623c', '#7a6f64'][hs % 5];
      const spot = (hs % 2 === 0);
      const floppy = (hs % 3 !== 0);
      return `<g ${flip}><ellipse cx="9" cy="15" rx="6.5" ry="6" fill="${coat}" stroke="#2b231c" stroke-width="0.9"/>${floppy ? `<path d="M3,12 Q1,17 3.5,19 M15,12 Q17,17 14.5,19" stroke="#2b231c" stroke-width="2.1" fill="none" stroke-linecap="round"/>` : `<polygon points="3.5,12 2.5,6.5 7,10" fill="${coat}" stroke="#2b231c" stroke-width="0.8"/><polygon points="14.5,12 15.5,6.5 11,10" fill="${coat}" stroke="#2b231c" stroke-width="0.8"/>`}${spot ? `<circle cx="11.5" cy="13.5" r="2.2" fill="#f7f1e6" opacity="0.65"/>` : ''}<circle cx="6.5" cy="13.5" r="1" fill="#1a1512"/><circle cx="11.5" cy="13.5" r="1" fill="#1a1512"/><ellipse cx="9" cy="16" rx="1.6" ry="1.1" fill="#231c17"/><path d="M8,17.8 Q9,19.4 10,17.8" stroke="#c96b6b" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>`;
    }
    if (v === 'pet_cat') {
      const coat = ['#e59b4e', '#f5f0e6', '#33302e', '#9c968e', '#d9b589'][hs % 5];
      const calico = (hs % 4 === 1);
      return `<g ${flip}><polygon points="3.5,12 3,6 7.5,10" fill="${coat}" stroke="#2b231c" stroke-width="0.85"/><polygon points="14.5,12 15,6 10.5,10" fill="${calico ? '#c96b38' : coat}" stroke="#2b231c" stroke-width="0.85"/><ellipse cx="9" cy="15" rx="6.2" ry="5.4" fill="${coat}" stroke="#2b231c" stroke-width="0.9"/>${calico ? `<path d="M10,10.5 Q14,12 14,16 L10,15 Z" fill="#3a332d" opacity="0.72"/>` : ''}<circle cx="6.7" cy="14.2" r="1" fill="#2a5934"/><circle cx="11.3" cy="14.2" r="1" fill="#2a5934"/><polygon points="8.2,16 9.8,16 9,17" fill="#d97a7a"/><path d="M2,15 L5,15.5 M2,17 L5,16.8 M16,15 L13,15.5 M16,17 L13,16.8" stroke="#4a4036" stroke-width="0.6"/></g>`;
    }
    if (v === 'pet_hawk') {
      const plumage = ['#5c4938', '#ece6da', '#3c3e42', '#7a5c3c'][hs % 4];
      return `<g ${flip}><ellipse cx="9" cy="17" rx="5.5" ry="5.5" fill="${plumage}" stroke="#241e18" stroke-width="0.9"/><circle cx="9" cy="10.5" r="4.2" fill="${plumage}" stroke="#241e18" stroke-width="0.85"/><path d="M12.5,10 L16,11.8 L12.2,12.8 Z" fill="#d49b2a" stroke="#241e18" stroke-width="0.6"/><circle cx="10.4" cy="10" r="0.95" fill="#f5d142"/><circle cx="10.6" cy="10" r="0.45" fill="#1a1512"/></g>`;
    }
    if (v === 'pet_crane') {
      return `<g ${flip}><path d="M6,21 Q6,14 9,10 Q10.5,8 12,9.5" stroke="#f7f4ec" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="11.5" cy="9.2" r="2.7" fill="#f7f4ec" stroke="#2c2620" stroke-width="0.7"/><circle cx="11.3" cy="7.5" r="1.2" fill="#c43a2f"/><line x1="13.8" y1="9.4" x2="18.2" y2="10.6" stroke="#b58024" stroke-width="1.3" stroke-linecap="round"/><circle cx="12.2" cy="9.2" r="0.6" fill="#1a1512"/></g>`;
    }
    if (v === 'pet_fox') {
      const coat = (hs % 3 === 0) ? '#f3efe6' : '#cf6934';
      return `<g ${flip}><polygon points="3,12 2.5,5.5 7.5,10" fill="${coat}" stroke="#2b2019" stroke-width="0.85"/><polygon points="15,12 15.5,5.5 10.5,10" fill="${coat}" stroke="#2b2019" stroke-width="0.85"/><path d="M3,13 Q9,9 15,13 L9,20.5 Z" fill="${coat}" stroke="#2b2019" stroke-width="0.85"/><path d="M5,15.5 L9,20 L13,15.5 Q9,17 5,15.5 Z" fill="#fffaf0" opacity="0.85"/><circle cx="6.8" cy="14" r="0.9" fill="#1e1713"/><circle cx="11.2" cy="14" r="0.9" fill="#1e1713"/><circle cx="9" cy="19.5" r="1.1" fill="#1e1713"/></g>`;
    }
    if (v === 'pet_deer') {
      return `<g ${flip}><path d="M6,9 L4,4 M5,6.5 L7,5 M12,9 L14,4 M13,6.5 L11,5" stroke="#5e4630" stroke-width="1.1" stroke-linecap="round"/><ellipse cx="9" cy="14.5" rx="5.2" ry="5.5" fill="#c49462" stroke="#3b2b1d" stroke-width="0.85"/><circle cx="7" cy="13.5" r="0.95" fill="#1c1510"/><circle cx="11" cy="13.5" r="0.95" fill="#1c1510"/><circle cx="9" cy="16.8" r="1.2" fill="#2b2017"/><circle cx="6" cy="17.5" r="0.7" fill="#fff8eb" opacity="0.75"/><circle cx="12" cy="17.5" r="0.7" fill="#fff8eb" opacity="0.75"/></g>`;
    }
    if (v === 'pet_goose') {
      return `<g ${flip}><path d="M5,21 Q5,14 8.5,10" stroke="#faf7f0" stroke-width="4.4" fill="none" stroke-linecap="round"/><circle cx="9.2" cy="9.2" r="3.4" fill="#faf7f0" stroke="#3a332b" stroke-width="0.8"/><polygon points="12,8.5 17,7.5 12.2,10.2" fill="#e08024" stroke="#3a332b" stroke-width="0.5"/><polygon points="12,10 16.5,11.6 11.8,11.2" fill="#d46c1a" stroke="#3a332b" stroke-width="0.5"/><path d="M8.2,7.8 L10.8,8.5" stroke="#1e1915" stroke-width="0.9"/><circle cx="9.8" cy="9.1" r="0.75" fill="#1a1512"/><path d="M17.5,6 L19.5,4.8 M18,9.5 L20.2,9.5 M17.5,12.5 L19.4,13.6" stroke="#c43a2f" stroke-width="0.95" stroke-linecap="round"/></g>`;
    }
    if (v === 'pet_pig') {
      const coat = (hs % 2 === 0) ? '#f0b8b2' : '#d9a49c';
      return `<g ${flip}><polygon points="3.5,12 2.5,7.5 7,10.5" fill="${coat}" stroke="#5c3d39" stroke-width="0.8"/><polygon points="14.5,12 15.5,7.5 11,10.5" fill="${coat}" stroke="#5c3d39" stroke-width="0.8"/><ellipse cx="9" cy="15" rx="6.8" ry="5.6" fill="${coat}" stroke="#5c3d39" stroke-width="0.9"/><ellipse cx="9" cy="16" rx="2.7" ry="1.9" fill="#e3948d" stroke="#5c3d39" stroke-width="0.7"/><circle cx="8" cy="16" r="0.6" fill="#5c3d39"/><circle cx="10" cy="16" r="0.6" fill="#5c3d39"/><circle cx="6.2" cy="13.5" r="0.9" fill="#2a1c1a"/><circle cx="11.8" cy="13.5" r="0.9" fill="#2a1c1a"/></g>`;
    }
    if (v === 'pet_horse') {
      const coat = ['#7d4e2d', '#332c28', '#ede6d8', '#a66b3a'][hs % 4];
      return `<g ${flip}><polygon points="5,9 6,4.5 9,8" fill="${coat}" stroke="#261c14" stroke-width="0.75"/><path d="M4,21 L6,10 L11,8.5 L16,13 L14.5,16.5 L10.5,16 L10,21 Z" fill="${coat}" stroke="#261c14" stroke-width="0.85"/><circle cx="10.2" cy="11.5" r="0.9" fill="#1a1512"/><path d="M5,11 Q3,14 4.5,18" stroke="#241c16" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`;
    }
    if (v === 'quirk_cricket') {
      return `<g transform="translate(4,44)"><ellipse cx="8" cy="13" rx="6.2" ry="5" fill="#b88456" stroke="#4d321c" stroke-width="0.9"/><ellipse cx="8" cy="8.5" rx="5.5" ry="2.2" fill="#d9b48a" stroke="#4d321c" stroke-width="0.8"/><ellipse cx="8" cy="8.5" rx="1.6" ry="0.9" fill="#3a2a1e"/><path d="M8,7.8 L6,5 M8,7.8 L10.5,5.2" stroke="#3a2a1e" stroke-width="0.6" fill="none"/></g>`;
    }
    if (v === 'quirk_divine') {
      return `<g transform="translate(4,43)"><ellipse cx="9" cy="12" rx="6.5" ry="5.5" fill="#7c6848" stroke="#362c1c" stroke-width="0.9"/><path d="M5,10 L13,10 M5,14 L13,14 M9,6.5 L9,17.5" stroke="#d9c394" stroke-width="0.7" opacity="0.8"/><path d="M4,3 L14,3 M4,5 L8,5 M10,5 L14,5" stroke="#8c231a" stroke-width="1" opacity="0.85"/></g>`;
    }
    if (v === 'quirk_foodie') {
      return `<g transform="translate(4,44)"><path d="M5,7 Q4,4 6,2 M9,6 Q10,3 8.5,1 M12.5,7 Q13.5,4 12,2" stroke="#8a7e70" stroke-width="0.9" fill="none" opacity="0.65" stroke-linecap="round"/><path d="M3,11 Q3,18 9,18 Q15,18 15,11 Z" fill="#8f4c35" stroke="#3d1e14" stroke-width="0.9"/><ellipse cx="9" cy="11" rx="6" ry="2" fill="#d99a4e" stroke="#3d1e14" stroke-width="0.8"/><circle cx="7" cy="10.8" r="1.2" fill="#5e8c4a"/><circle cx="11" cy="11.2" r="1.1" fill="#c43a2f"/></g>`;
    }
    if (v === 'quirk_story') {
      return `<g transform="translate(4,44)"><path d="M9,17 L2,8 Q9,3 16,8 Z" fill="#f5ecd6" stroke="#7d6238" stroke-width="0.9"/><path d="M9,17 L6,6.5 M9,17 L9,5.5 M9,17 L12,6.5" stroke="#b5945b" stroke-width="0.6"/></g>`;
    }
    if (v === 'life_wine') {
      return `<g transform="translate(5,43)"><circle cx="7" cy="9" r="3.4" fill="#c98e3e" stroke="#5c3c14" stroke-width="0.85"/><circle cx="7" cy="15" r="4.8" fill="#c98e3e" stroke="#5c3c14" stroke-width="0.85"/><line x1="4" y1="11.5" x2="10" y2="11.5" stroke="#a8382e" stroke-width="1.3"/></g>`;
    }
    if (v === 'life_tea') {
      return `<g transform="translate(4,45)"><path d="M7,6 Q6,3 8,1 M11,6 Q12,3 10.5,1" stroke="#7c8f86" stroke-width="0.9" fill="none" opacity="0.65" stroke-linecap="round"/><path d="M4,9 L14,9 L12.5,16 L5.5,16 Z" fill="#5f7d6e" stroke="#283830" stroke-width="0.85"/></g>`;
    }
    if (v === 'art_qin') {
      return `<g transform="translate(2,44)"><path d="M2,16 L16,5 L18,7.5 L4,18.5 Z" fill="#6b4428" stroke="#2b190d" stroke-width="0.85"/><line x1="4" y1="16" x2="16" y2="6.5" stroke="#e8d6a8" stroke-width="0.6"/></g>`;
    }
    if (v === 'sport_sword') {
      return `<g transform="translate(4,42)"><line x1="4" y1="19" x2="14" y2="4" stroke="#626970" stroke-width="1.8" stroke-linecap="round"/><line x1="4" y1="15" x2="10" y2="18" stroke="#b58024" stroke-width="1.8" stroke-linecap="round"/><path d="M4,19 Q2,21 5,22" stroke="#a8382e" stroke-width="1.2" fill="none"/></g>`;
    }
    return '';
  }

  function buildInnerSvg(seed, role, factionColor, culture, hobby, rankIdx, isElder) {
    const s = seed || 101;
    const col = factionColor || '#a8382e';
    const isNomad = culture === 'nomad';
    const eerie = getEerieType(s);
    const nomadSkins = ['#d6a47c', '#c68662', '#b36b4c', '#c99770', '#8d5d3f'];
    const skin = eerie === 2 ? '#d7ddd8' : (isNomad ? pick(s, 15, nomadSkins) : pickSkinTone(s));
    const hair = isElder ? '#dcd6ca' : pick(s, 2, HAIR_TONES);
    const faceType = hash(s, 3) % 4;
    const browType = isNomad ? (hash(s, 4) % 2 ? 1 : 3) : (hash(s, 4) % 5);
    const eyeType = hash(s, 5) % 5;
    let beardType = eerie >= 0 ? 0 : (isNomad ? (3 + (hash(s, 6) % 3)) : (hash(s, 6) % 6));
    if (isElder && eerie < 0 && beardType === 0) beardType = 2;
    const hatType = hash(s, 7) % 6;
    const propType = hash(s, 8) % 3;
    const isMonarch = role === 'monarch' || role === 'suzerain';
    const isSuzerain = role === 'suzerain';
    const isGeneral = role === 'general';
    const isGovernor = role === 'governor';
    const isRetainer = role === 'retainer';
    const isIdle = role === 'idle';
    const rIdx = (rankIdx !== undefined && rankIdx !== null) ? rankIdx : 2;
    const sealChar = isNomad
      ? (isMonarch ? '酋' : (isGeneral ? '將' : (isGovernor ? '長' : (isRetainer ? '客' : '使'))))
      : (isSuzerain ? '王' : (isMonarch ? '君' : (isGeneral ? '將' : (isGovernor ? '守' : (isRetainer ? '客' : (isIdle ? '野' : '使'))))));

    const isDarkSkin = skin === '#7c5038' || skin === '#593726';
    const inkFeature = isDarkSkin ? '#16110d' : '#2a241e';
    const noseStroke = isDarkSkin ? '#3d2418' : '#8a725a';
    const mouthStroke = isDarkSkin ? '#3a1f16' : '#6b4b3e';

    const facePaths = [
      'M22,26 C22,19 42,19 42,26 L41,38 C40,44 36,47 32,47 C28,47 24,44 23,38 Z',
      'M21,26 C21,20 43,20 43,26 L43,39 C43,44 38,46 32,46 C26,46 21,44 21,39 Z',
      'M21,27 C21,19 43,19 43,27 C43,39 39,46 32,46 C25,46 21,39 21,27 Z',
      'M22,26 C22,20 42,20 42,26 L40,39 C38,44 35,47 32,47 C29,47 26,44 24,39 Z'
    ];

    const brows = [
      `<path d="M25,29 Q27.5,27.6 30,28.8 M34,28.8 Q36.5,27.6 39,29" stroke="${inkFeature}" stroke-width="1.35" fill="none" stroke-linecap="round"/>`,
      `<path d="M25,28.2 L30,29.3 M39,28.2 L34,29.3" stroke="${inkFeature}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,
      `<path d="M25,29.4 Q27.5,28 30,28.5 M34,28.5 Q36.5,28 39,29.4" stroke="${inkFeature}" stroke-width="1.15" fill="none" stroke-linecap="round"/>`,
      `<path d="M24.8,28.8 L30.2,28.6 M33.8,28.6 L39.2,28.8" stroke="${inkFeature}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
      `<path d="M25,29.6 L29.8,27.8 M39,29.6 L34.2,27.8" stroke="${inkFeature}" stroke-width="1.35" fill="none" stroke-linecap="round"/>`
    ];

    const eyes = [
      `<circle cx="27.5" cy="32.2" r="1.25" fill="${inkFeature}"/><circle cx="36.5" cy="32.2" r="1.25" fill="${inkFeature}"/>`,
      `<path d="M25.5,32.5 Q27.5,30.8 29.5,32.5 M34.5,32.5 Q36.5,30.8 38.5,32.5" stroke="${inkFeature}" stroke-width="1.25" fill="none" stroke-linecap="round"/>`,
      `<path d="M25.5,32.4 L29.5,31.9 M34.5,31.9 L38.5,32.4" stroke="${inkFeature}" stroke-width="1.35" fill="none" stroke-linecap="round"/>`,
      `<path d="M25.6,32.2 Q27.5,31.4 29.4,32.2 M34.6,32.2 Q36.5,31.4 38.4,32.2" stroke="${inkFeature}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
      `<ellipse cx="27.5" cy="32.2" rx="1.6" ry="1.05" fill="${inkFeature}"/><ellipse cx="36.5" cy="32.2" rx="1.6" ry="1.05" fill="${inkFeature}"/>`
    ];

    const beards = [
      '',
      `<path d="M28,39.5 Q32,37.8 36,39.5" stroke="${hair}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
      `<path d="M29,39.5 Q32,38.2 35,39.5 M30,45 L32,49.5 L34,45" stroke="${hair}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
      `<path d="M27.5,39.5 Q32,38 36.5,39.5 M29,44 Q28,51 29.5,55 M32,45 L32,56 M35,44 Q36,51 34.5,55" stroke="${hair}" stroke-width="1.45" fill="none" stroke-linecap="round"/>`,
      `<path d="M25,39 Q26,45 32,47.5 Q38,45 39,39" stroke="${hair}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.85"/>`,
      `<path d="M27,39.5 Q32,37.8 37,39.5 M28,45 Q32,53 36,45" fill="${hair}" opacity="0.82"/>`
    ];

    // Eerie Easter-egg facial overrides (subtle, creepy ink-woodblock style)
    let eyeSvg = eyes[eyeType];
    let mouthSvg = `<path d="M29.5,41 Q32,42.2 34.5,41" stroke="${mouthStroke}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
    let eerieHalo = '';

    if (eerie === 0) {
      // 蜥蜴長舌 (Forked serpent tongue + cold slit eyes)
      eyeSvg = `<ellipse cx="27.5" cy="32.2" rx="1.8" ry="1.2" fill="#e8e2d0" stroke="#221e1a" stroke-width="0.6"/><line x1="27.5" y1="31.1" x2="27.5" y2="33.3" stroke="#1a1612" stroke-width="0.9"/><ellipse cx="36.5" cy="32.2" rx="1.8" ry="1.2" fill="#e8e2d0" stroke="#221e1a" stroke-width="0.6"/><line x1="36.5" y1="31.1" x2="36.5" y2="33.3" stroke="#1a1612" stroke-width="0.9"/>`;
      mouthSvg = `<path d="M28.5,40.4 Q32,42 35.5,40.4" stroke="#3a1c18" stroke-width="1.15" fill="none"/><path d="M32,41.3 Q33.2,45 31.8,48.5 L30.3,50.5 M31.8,48.5 L33.5,50.3" stroke="#9e2a2b" stroke-width="1.25" fill="none" stroke-linecap="round"/>`;
    } else if (eerie === 1) {
      // 裂口詭笑 (Uncannily wide grin with fine pale teeth)
      eyeSvg = `<path d="M25.2,32.6 L29.8,31.2 M38.8,32.6 L34.2,31.2" stroke="#1e1a16" stroke-width="1.35" fill="none" stroke-linecap="round"/><circle cx="27.6" cy="32.4" r="0.9" fill="#1e1a16"/><circle cx="36.4" cy="32.4" r="0.9" fill="#1e1a16"/>`;
      mouthSvg = `<path d="M24.2,38.8 Q32,45.8 39.8,38.8 Q32,42.2 24.2,38.8 Z" fill="#2c1717" stroke="#1a1210" stroke-width="0.8"/><path d="M26.5,40.2 L37.5,40.2" stroke="#efe9dc" stroke-width="1.2" stroke-dasharray="1.3 0.9"/>`;
    } else if (eerie === 2) {
      // 幽冥鬼相 (Ghostly sunken dark sockets & pale hollow gaze)
      eerieHalo = `<circle cx="32" cy="35" r="24" fill="#23302c" opacity="0.13"/>`;
      eyeSvg = `<ellipse cx="27.5" cy="32.4" rx="2.7" ry="2.2" fill="#242926" opacity="0.82"/><ellipse cx="36.5" cy="32.4" rx="2.7" ry="2.2" fill="#242926" opacity="0.82"/><circle cx="27.5" cy="32.4" r="0.65" fill="#dfe8e2"/><circle cx="36.5" cy="32.4" r="0.65" fill="#dfe8e2"/>`;
      mouthSvg = `<path d="M28.5,41.6 Q32,39.4 35.5,41.6" stroke="#2c3330" stroke-width="1.2" fill="none"/>`;
    } else if (eerie === 3) {
      // 三白陰笑 (Wide sclera, tiny off-center pupils, asymmetric sinister smirk)
      eyeSvg = `<ellipse cx="27.5" cy="32.2" rx="2.2" ry="1.5" fill="#f7f4ec" stroke="#221e1a" stroke-width="0.7"/><circle cx="27.9" cy="31.7" r="0.7" fill="#161310"/><ellipse cx="36.5" cy="32.2" rx="2.2" ry="1.5" fill="#f7f4ec" stroke="#221e1a" stroke-width="0.7"/><circle cx="36.9" cy="31.7" r="0.7" fill="#161310"/>`;
      mouthSvg = `<path d="M28,41.5 Q32.5,42.5 37.8,38.8" stroke="#3a1c18" stroke-width="1.25" fill="none" stroke-linecap="round"/>`;
    } else if (eerie === 4) {
      // 重瞳墨氣 (Double pupils + dark ink aura)
      eerieHalo = `<circle cx="32" cy="34" r="23" fill="#1c1917" opacity="0.14"/>`;
      eyeSvg = `<circle cx="27.2" cy="32.2" r="1.45" fill="#1a1612"/><circle cx="28.3" cy="32.2" r="0.9" fill="#5e1d1d"/><circle cx="36.2" cy="32.2" r="1.45" fill="#1a1612"/><circle cx="37.3" cy="32.2" r="0.9" fill="#5e1d1d"/>`;
      mouthSvg = `<path d="M27.5,40.8 Q32,43.2 36.5,40.2" stroke="#2a1d19" stroke-width="1.15" fill="none" stroke-linecap="round"/>`;
    }

    let hatSvg = '';
    if (isNomad) {
      if (isMonarch) {
        hatSvg = `
          <path d="M18,24 C19,14 45,14 46,24 Z" fill="#5a4230" stroke="#2b1e14" stroke-width="1"/>
          <path d="M17,24 Q32,20 47,24" stroke="#d9ccb8" stroke-width="3.4" fill="none" stroke-linecap="round"/>
          <path d="M30,14 L32,7 L35,14" fill="${col}" stroke="#2b1e14" stroke-width="0.7"/>
          <path d="M20,17 Q14,12 16,8 M44,17 Q50,12 48,8" stroke="#d9ccb8" stroke-width="1.7" fill="none" stroke-linecap="round"/>
        `;
      } else if (isGeneral) {
        hatSvg = `
          <path d="M19,24 C19,13 45,13 45,24 Z" fill="#4a433d" stroke="#221c18" stroke-width="1"/>
          <path d="M21,18 Q15,14 17,9 M43,18 Q49,14 47,9" stroke="#c9beaa" stroke-width="1.6" fill="none" stroke-linecap="round"/>
          <path d="M19,23 Q32,20 45,23" stroke="${col}" stroke-width="2.2" fill="none"/>
        `;
      } else {
        hatSvg = `
          <path d="M19,24 C20,15 44,15 44,24 Z" fill="#66503c" stroke="#2c2117" stroke-width="0.9"/>
          <path d="M18,24 Q32,21 46,24" stroke="#d4c7b0" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M38,16 L43,9" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>
        `;
      }
    } else if (isMonarch) {
      const crownCol = isSuzerain ? '#b8861e' : col;
      const beadCol = isSuzerain ? '#f5dc93' : '#fff5dc';
      hatSvg = `
        <rect x="17" y="13" width="30" height="3.2" rx="1" fill="#26201a" stroke="${crownCol}" stroke-width="0.9"/>
        <path d="M23,16 L24,23 L40,23 L41,16 Z" fill="${crownCol}" stroke="#26201a" stroke-width="0.9"/>
        <path d="M20,16.2 L20,21 M24,16.2 L24,21.5 M40,16.2 L40,21.5 M44,16.2 L44,21" stroke="${beadCol}" stroke-width="1.1" stroke-linecap="round"/>
      `;
    } else if (isGeneral) {
      hatSvg = `
        <path d="M20,24 C20,14 44,14 44,24 Z" fill="#44484d" stroke="#222" stroke-width="1"/>
        <path d="M30,10 L32,16 L34,10 Z" fill="${col}"/>
        <path d="M19,23 L45,23" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>
      `;
    } else if (rIdx === 0) {
      hatSvg = `<path d="M21,24 C22,19 42,19 43,24" fill="#5d5246"/><path d="M21,23 Q32,20.5 43,23" stroke="#9c8d7a" stroke-width="2" fill="none"/>`;
    } else if (rIdx === 1) {
      hatSvg = `<path d="M22,24 C22,17 42,17 42,24 Z" fill="#4b443c"/><circle cx="32" cy="17.5" r="3.2" fill="#352f29"/><line x1="24" y1="22" x2="40" y2="22" stroke="#b8ab98" stroke-width="1.2"/>`;
    } else if (rIdx === 4) {
      hatSvg = `<path d="M22,23 L24,11.5 L40,11.5 L42,23 Z" fill="#261f1a" stroke="#d4a644" stroke-width="1.2"/><line x1="23" y1="16.5" x2="41" y2="16.5" stroke="#d4a644" stroke-width="1.5"/><circle cx="32" cy="14" r="1.7" fill="#e8f0e4" stroke="#4b6b54" stroke-width="0.6"/><path d="M19,23 L45,23" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`;
    } else if (rIdx === 3) {
      hatSvg = `<path d="M22,23 L24,13 L40,13 L42,23 Z" fill="#2d2721" stroke="#c89d3c" stroke-width="1.1"/><line x1="24" y1="18.5" x2="40" y2="18.5" stroke="#d4a644" stroke-width="1.5"/><line x1="20" y1="22.5" x2="44" y2="22.5" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>`;
    } else {
      const envoyHats = [
        `<path d="M23,23 L25,13 L39,13 L41,23 Z" fill="#2d2721" stroke="${col}" stroke-width="1"/><line x1="25" y1="18" x2="39" y2="18" stroke="${col}" stroke-width="1.4"/>`,
        `<path d="M22,23 C22,16 42,16 42,23 Z" fill="#352e27"/><rect x="26" y="14" width="12" height="5" rx="2" fill="${col}"/>`,
        `<path d="M21,23 L23,17 L41,17 L43,23 Z" fill="#2d2721"/><line x1="19" y1="20" x2="45" y2="20" stroke="#d8c394" stroke-width="1.3" stroke-linecap="round"/>`,
        `<path d="M22,23 L24,14 L40,14 L42,23 Z" fill="#3b342c" stroke="#241e18" stroke-width="0.9"/><path d="M20,23 L44,23" stroke="${col}" stroke-width="2"/>`,
        `<path d="M21,24 C21,17 43,17 43,24" fill="#443c34"/><path d="M23,21 Q32,18 41,21" stroke="${col}" stroke-width="1.6" fill="none"/>`,
        `<rect x="22" y="14" width="20" height="9" rx="2" fill="#2e2822" stroke="${col}" stroke-width="1"/>`
      ];
      hatSvg = envoyHats[hatType];
    }

    let propSvg = '';
    if (isNomad) {
      propSvg = (isGeneral || isMonarch)
        ? `<path d="M51,37 Q55,47 48,59" stroke="#5a6066" stroke-width="2.2" fill="none" stroke-linecap="round"/><line x1="45.5" y1="53" x2="52.5" y2="54" stroke="#b58024" stroke-width="2"/>`
        : `<path d="M49,38 Q55,48 49,59" stroke="#6e4d2e" stroke-width="1.7" fill="none"/><line x1="49" y1="39" x2="49" y2="58" stroke="#c9beaa" stroke-width="0.8"/>`;
    } else if (isMonarch || rIdx === 4) {
      propSvg = `<path d="M47,50 L50,41 L53,50 L52,58 L48,58 Z" fill="#e6efe4" stroke="#4a6b54" stroke-width="0.9"/>`;
    } else if (isGeneral) {
      propSvg = `<line x1="50" y1="36" x2="48" y2="59" stroke="#5a6066" stroke-width="2.1"/><line x1="44.5" y1="49" x2="53.5" y2="49.5" stroke="#b58024" stroke-width="2.2" stroke-linecap="round"/>`;
    } else if (rIdx === 0) {
      propSvg = `<rect x="47" y="47" width="5.5" height="10" rx="1" fill="#c8b596" stroke="#75644a" stroke-width="0.8"/>`;
    } else if (propType === 0) {
      propSvg = `<line x1="50" y1="36" x2="48" y2="60" stroke="#5c462e" stroke-width="1.5"/><circle cx="49.5" cy="41" r="2.2" fill="${col}"/><circle cx="49" cy="46" r="2.0" fill="#d9c084"/>`;
    } else if (propType === 1) {
      propSvg = `<path d="M46,57 L49,43 L52.5,43.5 L50.5,58 Z" fill="#f3ebd8" stroke="#8c7a5c" stroke-width="0.9"/>`;
    } else {
      propSvg = `<rect x="46" y="45" width="7" height="11" rx="1.2" fill="#dfc996" stroke="#7d6438" stroke-width="0.9"/><line x1="46" y1="48.5" x2="53" y2="48.5" stroke="#7d6438" stroke-width="0.7"/><line x1="46" y1="52.5" x2="53" y2="52.5" stroke="#7d6438" stroke-width="0.7"/>`;
    }

    const robeBase = isGeneral ? '#393f45' : (!isMonarch && rIdx === 0 ? '#695d4f' : (!isMonarch && rIdx === 1 ? '#504a43' : (!isMonarch && rIdx === 4 ? '#2e2420' : '#3a332b')));
    const outerCollar = (!isMonarch && rIdx <= 1) ? '#9c8f7d' : col;
    const innerCollar = (!isMonarch && rIdx >= 3) ? '#e0bd68' : '#f7f1e3';
    const robeSvg = isNomad
      ? `<path d="M9,64 C11,50 20,46 32,46 C44,46 53,50 55,64 Z" fill="#4d3b2c"/><path d="M16,49 Q24,54 32,53 Q40,54 48,49" fill="none" stroke="#d8cab4" stroke-width="4.2" stroke-linecap="round"/><path d="M23,51 L38,63" stroke="${col}" stroke-width="2.4"/>`
      : `<path d="M9,64 C11,50 20,46 32,46 C44,46 53,50 55,64 Z" fill="${robeBase}"/><path d="M22,47 L32,59 L42,47" fill="none" stroke="${outerCollar}" stroke-width="${rIdx >= 4 ? '3.8' : '3.2'}" stroke-linejoin="round"/><path d="M24,47 L32,56 L40,47" fill="none" stroke="${innerCollar}" stroke-width="${rIdx >= 3 ? '1.6' : '1.2'}" stroke-linejoin="round"/>`;

    const sideHairSvg = isNomad
      ? `<path d="M21,24 C18,32 18,41 20,48 M43,24 C46,32 46,41 44,48" stroke="${hair}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="3 1.2"/>`
      : `<path d="M22,23 C20,28 21,35 22,38 M42,23 C44,28 43,35 42,38" stroke="${hair}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;

    return `
      <rect x="0" y="0" width="64" height="64" rx="11" fill="${eerie === 2 ? '#eaede8' : '#f6f1e6'}"/>
      <circle cx="32" cy="36" r="26" fill="${col}" opacity="0.11"/>
      ${renderHobbyBackdrop(hobby)}
      ${eerieHalo}
      ${robeSvg}
      <path d="M28,43 L28,48 L36,48 L36,43 Z" fill="${skin}"/>
      <path d="${facePaths[faceType]}" fill="${skin}" stroke="#3a3128" stroke-width="1.15"/>
      ${sideHairSvg}
      ${brows[browType]}
      ${eyeSvg}
      <path d="M32,33 L31.5,36.8 L33,37.2" stroke="${noseStroke}" stroke-width="0.95" fill="none" stroke-linecap="round"/>
      ${mouthSvg}
      ${beards[beardType]}
      ${hatSvg}
      ${propSvg}
      ${renderHobbyForeground(hobby)}
      <rect x="49" y="5" width="10" height="10" rx="2.5" fill="${col}" opacity="0.86"/>
      <text x="54" y="12.5" text-anchor="middle" font-size="7" font-weight="700" fill="#fffaf2" font-family="Noto Serif TC, serif">${sealChar}</text>
      <rect x="0.7" y="0.7" width="62.6" height="62.6" rx="10.5" fill="none" stroke="rgba(120,106,86,0.28)" stroke-width="1.2"/>
    `;
  }

  function renderSvg(seed, role, factionColor, size, culture, hobby, rankIdx, isElder) {
    const sz = size || 64;
    return `<svg viewBox="0 0 64 64" width="${sz}" height="${sz}" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:11px;flex-shrink:0;">${buildInnerSvg(seed, role, factionColor, culture, hobby, rankIdx, isElder)}</svg>`;
  }

  // Ink-wash woodblock event banner compositing the character's portrait with cause-of-death motifs
  function renderDeathSceneSvg(seed, role, factionColor, cause, culture) {
    const col = factionColor || '#a8382e';
    let bg = '#efeae0';
    let motif = '';
    let stamp = '歿';

    if (cause === 'battle') {
      stamp = '陣亡';
      bg = '#f0e7df';
      motif = `
        <path d="M105,88 Q155,74 225,86" stroke="#b5a590" stroke-width="1.5" fill="none"/>
        <line x1="126" y1="86" x2="152" y2="20" stroke="#4a3f35" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M150,24 L182,30 L170,39 L180,47 L146,45 Z" fill="${col}" opacity="0.78"/>
        <line x1="176" y1="86" x2="196" y2="48" stroke="#5a544d" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M194,52 L205,45 L199,59" fill="none" stroke="#5a544d" stroke-width="1.8"/>
        <circle cx="206" cy="24" r="11" fill="#a8382e" opacity="0.16"/>
      `;
    } else if (cause === 'siege') {
      stamp = '殉城';
      bg = '#ece7de';
      motif = `
        <path d="M108,86 L108,52 L120,52 L120,60 L134,60 L134,48 L150,48 L150,62 L166,62 L166,54 L184,54 L184,86 Z" fill="#6b6257" opacity="0.72"/>
        <path d="M150,48 L160,64 L154,86" stroke="#f0e7df" stroke-width="2.2" fill="none"/>
        <path d="M136,42 Q145,28 138,16 M168,46 Q178,32 172,18" stroke="#7d7468" stroke-width="3" opacity="0.35" fill="none" stroke-linecap="round"/>
        <circle cx="204" cy="28" r="10" fill="${col}" opacity="0.22"/>
      `;
    } else if (cause === 'raze') {
      stamp = '劫難';
      bg = '#e8dfd6';
      motif = `
        <path d="M104,88 Q165,78 228,88 L228,96 L104,96 Z" fill="#4f463d" opacity="0.35"/>
        <path d="M118,86 L124,62 L134,74 L144,56 L152,86 M174,86 L186,60 L198,86" fill="#3d352e" opacity="0.68"/>
        <path d="M130,52 Q150,24 176,34 Q196,18 214,32" stroke="#a8382e" stroke-width="6" opacity="0.16" fill="none" stroke-linecap="round"/>
        <circle cx="145" cy="36" r="2" fill="#a8382e" opacity="0.5"/><circle cx="182" cy="44" r="1.8" fill="#a8382e" opacity="0.45"/>
      `;
    } else if (cause === 'assassinate') {
      stamp = '折節';
      bg = '#ede6df';
      motif = `
        <circle cx="194" cy="68" r="18" fill="none" stroke="#5c4d3e" stroke-width="2.2" opacity="0.75"/>
        <line x1="176" y1="68" x2="212" y2="68" stroke="#5c4d3e" stroke-width="1.2" opacity="0.6"/>
        <line x1="194" y1="50" x2="194" y2="86" stroke="#5c4d3e" stroke-width="1.2" opacity="0.6"/>
        <line x1="112" y1="74" x2="146" y2="54" stroke="#5c462e" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="152" y1="51" x2="174" y2="28" stroke="#5c462e" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="166" cy="36" r="3.4" fill="${col}"/>
        <circle cx="150" cy="54" r="5" fill="#a8382e" opacity="0.24"/>
      `;
    } else {
      stamp = '崩逝';
      bg = '#efece4';
      motif = `
        <path d="M110,62 Q140,48 174,56 Q204,44 226,56" stroke="#8a8275" stroke-width="5" opacity="0.22" fill="none" stroke-linecap="round"/>
        <path d="M158,82 L166,30 L174,82 Z" fill="#e6efe4" stroke="#4a6b54" stroke-width="1.5"/>
        <circle cx="166" cy="24" r="10" fill="#b58024" opacity="0.16"/>
        <path d="M114,84 Q166,76 218,84" stroke="#9e9484" stroke-width="1.3" fill="none"/>
      `;
    }

    return `<svg viewBox="0 0 240 104" width="100%" height="104" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:12px;border:1px solid rgba(120,106,86,0.24);background:${bg};">
      <rect x="0" y="0" width="240" height="104" rx="12" fill="${bg}"/>
      ${motif}
      <g opacity="0.88">
        <svg x="14" y="16" width="72" height="72" viewBox="0 0 64 64">${buildInnerSvg(seed, role, col, culture)}</svg>
      </g>
      <rect x="14" y="16" width="72" height="72" rx="12" fill="#2c2620" opacity="0.12"/>
      <rect x="200" y="10" width="30" height="16" rx="4" fill="#8c231a" opacity="0.82"/>
      <text x="215" y="21" text-anchor="middle" font-size="9" font-weight="700" fill="#fffaf2" font-family="Noto Serif TC, serif">${stamp}</text>
    </svg>`;
  }

  LGZ.Portraits = { renderSvg, renderDeathSceneSvg, getTemperament, getEerieType };
})();
