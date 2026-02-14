document.addEventListener('DOMContentLoaded', ()=>{
  const headerMenu = document.querySelector('.header_menu');
  function syncHeaderHeight() {
    if (!headerMenu) return;
    document.documentElement.style.setProperty('--header-height', `${headerMenu.offsetHeight}px`);
  }
  syncHeaderHeight();
  window.addEventListener('resize', syncHeaderHeight);
  window.addEventListener('load', syncHeaderHeight);
  document.addEventListener('languageChanged', syncHeaderHeight);
  if (window.ResizeObserver && headerMenu) {
    const headerResizeObserver = new ResizeObserver(syncHeaderHeight);
    headerResizeObserver.observe(headerMenu);
  }

  // Video Intro Transition
  const introQuote = document.getElementById('introQuote');
  const introQuoteText = document.querySelector('.intro-quote-text');
  const videoIntro = document.getElementById('videoIntro');
  const introVideo = document.getElementById('introVideo');
  
  if (videoIntro && introVideo && introQuote) {
    // Check if video was already played in this session
    const videoPlayed = sessionStorage.getItem('introVideoPlayed');
    
    if (videoPlayed === 'true') {
      // Hide quote and video immediately if already played
      introQuote.style.display = 'none';
      videoIntro.style.display = 'none';
    } else {
      // Mark as played for this session
      sessionStorage.setItem('introVideoPlayed', 'true');

      // Keep video overlay active under the quote so the map is never visible
      videoIntro.style.display = 'flex';
      videoIntro.classList.remove('fade-out');
      videoIntro.classList.remove('video-playing');
      introVideo.pause();
      introVideo.currentTime = 0;

      // Typewriter effect for 3 seconds
      if (introQuoteText) {
        const fullQuote = (introQuoteText.textContent || '').trim();
        introQuoteText.textContent = '';
        const totalDuration = 3000;
        const steps = Math.max(fullQuote.length, 1);
        const intervalMs = Math.max(Math.floor(totalDuration / steps), 16);
        let currentIndex = 0;

        const typewriterTimer = setInterval(function() {
          currentIndex += 1;
          introQuoteText.textContent = fullQuote.slice(0, currentIndex);
          if (currentIndex >= fullQuote.length) {
            clearInterval(typewriterTimer);
          }
        }, intervalMs);
      }

      setTimeout(function() {
        introVideo.currentTime = 0;
        const playPromise = introVideo.play();
        videoIntro.classList.add('video-playing');
        introQuote.classList.add('fade-out');
        setTimeout(function() {
          introQuote.style.display = 'none';
        }, 1200);

        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function() {
            // If playback fails, hide intro overlay gracefully
            videoIntro.classList.add('fade-out');
            setTimeout(function() {
              videoIntro.style.display = 'none';
            }, 1000);
          });
        }
      }, 8000);
      
      // When video ends, fade out the overlay
      introVideo.addEventListener('ended', function() {
        videoIntro.classList.add('fade-out');
        setTimeout(function() {
          videoIntro.style.display = 'none';
        }, 1000); // After fade transition completes
      });
      
      // Fallback: if video fails to load, hide overlay after 3 seconds
      introVideo.addEventListener('error', function() {
        setTimeout(function() {
          videoIntro.classList.add('fade-out');
          setTimeout(function() {
            videoIntro.style.display = 'none';
          }, 1000);
        }, 3000);
      });
    }
  } else if (introQuote) {
    introQuote.style.display = 'none';
  }

  // [CHEIE 5] Sursa centrală de date: din acest array se alimentează lista, căutarea, marker-ele și panoul info.
  // Static-map mode (no Leaflet). Render list, search and map-buttons that highlight SVG markers.
  const churches = [
    { 
      id:1, slug:'barsana.html', 
      name: 'Bârsana', name_en: 'Bârsana',
      year:1711, 
      desc:'Biserica din Bârsana, cunoscută pentru turnul înălțat și decorul interior.', 
      desc_en:'The Bârsana Church, known for its tall tower and interior decoration.',
      values:['Arhitectură tradiţională','Tehnică a tâmplăriei'],
      values_en:['Traditional architecture','Carpentry technique'],
      quick:{location:'Bârsana', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Bârsana', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:2, slug:'desesti.html', 
      name: 'Desești', name_en: 'Desești',
      year:1770, 
      desc:'Biserica din Desești are o planimetrie specifică şi pictură interioară remarcabilă.', 
      desc_en:'The Desești Church has a specific layout and remarkable interior painting.',
      values:['Valoare artistică','Context cultural'],
      values_en:['Artistic value','Cultural context'],
      quick:{location:'Sat Desești (Valea Marei) — ~35 km de Baia Mare', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Desești Village (Valea Marei) — ~35 km from Baia Mare', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:3, slug:'ieud.html', 
      name: 'Ieud Deal', name_en: 'Ieud Hill',
      year:1600, 
      desc:'Biserica din Ieud are elemente vechi şi o importanţă istorică majoră.', 
      desc_en:'The Ieud Church has ancient elements and major historical importance.',
      values:['Importanţă istorică','Integritate'],
      values_en:['Historical importance','Integrity'],
      quick:{location:'Ieud', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Ieud', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:4, slug:'poienile-izei.html', 
      name: 'Poienile Izei', name_en: 'Poienile Izei',
      year:1632, 
      desc:'Poienile Izei păstrează tradiţiile locale şi pictura specifică.', 
      desc_en:'Poienile Izei preserves local traditions and specific painting.',
      values:['Tradiţie locală','Pictură murală'],
      values_en:['Local tradition','Mural painting'],
      quick:{location:'Poienile Izei', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Poienile Izei', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:5, slug:'rogoz.html', 
      name: 'Rogoz', name_en: 'Rogoz',
      year:1663, 
      desc:'Biserica din Rogoz este un exemplu reprezentativ de arhitectură de lemn.', 
      desc_en:'The Rogoz Church is a representative example of wooden architecture.',
      values:['Arhitectură','Context rural'],
      values_en:['Architecture','Rural context'],
      quick:{location:'Rogoz', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Rogoz', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:6, slug:'plopis.html', 
      name: 'Plopiș', name_en: 'Plopiș',
      year:1798, 
      desc:'Biserica Plopiș are elemente de tâmplărie locale și proporţii armonioase.', 
      desc_en:'The Plopiș Church has local carpentry elements and harmonious proportions.',
      values:['Meşteşug local','Expresie culturală'],
      values_en:['Local craftsmanship','Cultural expression'],
      quick:{location:'Plopiș', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Plopiș', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:7, slug:'budesti-josani.html', 
      name: 'Budești (Josani)', name_en: 'Budești (Josani)',
      year:1643, 
      desc:'Budești păstrează un interior bogat pictat şi artefacte istorice.', 
      desc_en:'Budești preserves a richly painted interior and historical artifacts.',
      values:['Pictură','Tradiţie'],
      values_en:['Painting','Tradition'],
      quick:{location:'Budești (Joșani)', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Budești (Joșani)', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:8, slug:'surdesti.html', 
      name: 'Șurdești', name_en: 'Șurdești',
      year:1721, 
      desc:'Șurdești este remarcabilă prin proporţiile turnului şi decorul său.', 
      desc_en:'Șurdești is remarkable for its tower proportions and decoration.',
      values:['Arhitectură','Valoare spirituală'],
      values_en:['Architecture','Spiritual value'],
      quick:{location:'Șurdești', status:'UNESCO (din 1999)', type:'Biserică de lemn'},
      quick_en:{location:'Șurdești', status:'UNESCO (since 1999)', type:'Wooden church'}
    },
    { 
      id:9, slug:'sapanta-cimitir-vesel.html', 
      name: 'Cimitirul Vesel', name_en: 'Merry Cemetery',
      year:1935, 
      desc:'Cimitirul Vesel din Săpânța este celebru pentru crucile sale colorate cu epitafuri naive și vesele.', 
      desc_en:'The Merry Cemetery in Săpânța is famous for its colorful crosses with naive and cheerful epitaphs.',
      values:['Patrimoniu cultural','Artă populară','Unicitate'],
      values_en:['Cultural heritage','Folk art','Uniqueness'],
      quick:{location:'Săpânța', status:'Monument istoric', type:'Cimitir tradițional'},
      quick_en:{location:'Săpânța', status:'Historical monument', type:'Traditional cemetery'}
    }
  ];

  function getChurchUrl(ch) {
    const isInPagesDir = window.location.pathname.toLowerCase().includes('/pages/');
    return isInPagesDir ? ch.slug : `pages/${ch.slug}`;
  }

  // Helper function to get current language
  function getCurrentLang() {
    return (window.languageSwitcher && window.languageSwitcher.getCurrentLang()) || 'ro';
  }

  // Helper function to get translated church data
  function getChurchData(ch, field) {
    const lang = getCurrentLang();
    if (lang === 'en' && ch[field + '_en']) {
      return ch[field + '_en'];
    }
    return ch[field];
  }

  function normalizeSearchText(value) {
    return (value || '')
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function renderList(items){
    const ul = document.getElementById('churchList');
    if(!ul) return;
    ul.innerHTML='';
    ul.style.display = (items && items.length)?'block':'none';
    items.forEach(ch=>{
      const li = document.createElement('li');
      li.className='church-item';
      li.id = `church-${ch.id}`;
      const churchName = getChurchData(ch, 'name');
      const churchValues = getChurchData(ch, 'values');
      const thumb = document.createElement('div'); thumb.className='church-thumb'; thumb.textContent = churchName.split(' ')[0];
      const info = document.createElement('div'); info.className='church-info';
      const title = document.createElement('div'); title.className='church-title'; title.textContent = churchName;
      const sub = document.createElement('div'); sub.className='church-sub'; sub.textContent = `${ch.year} · ${churchValues.join(', ')}`;
      info.appendChild(title); info.appendChild(sub);
      li.appendChild(thumb); li.appendChild(info);
      ul.appendChild(li);

      // clicking the item will highlight marker in map if possible
      li.addEventListener('click', ()=>{
        renderList([ch]); // show only this church in the list
        highlightListItem(ch.id);
        showInfoPanel(ch);
      });
    });
  }

  function highlightListItem(id){
    const prev = document.querySelector('.church-item.highlight');
    if(prev) prev.classList.remove('highlight');
    const el = document.getElementById(`church-${id}`);
    if(el){ el.classList.add('highlight'); el.scrollIntoView({behavior:'smooth', block:'center'}); }
  }

  // [CHEIE 6] Bara de căutare: filtrează live după RO/EN, afișează sugestii și poate naviga direct la pagină.
  function setupSearch(){
    const input = document.getElementById('searchInput');
    const suggestions = document.getElementById('searchSuggestions');
    if(!input) return;
    
    input.addEventListener('input', ()=>{
      const q = normalizeSearchText(input.value);
      
      if(q.length === 0){
        // hide suggestions when empty
        if(suggestions){
          suggestions.innerHTML = '';
          suggestions.setAttribute('aria-hidden', 'true');
        }
        renderList(churches);
        return;
      }
      
      const filtered = churches.filter(c=>{
        const roName = normalizeSearchText(c.name);
        const enName = normalizeSearchText(c.name_en || '');
        return roName.includes(q) || enName.includes(q);
      });
      
      // show suggestions dropdown
      if(suggestions && filtered.length > 0){
        suggestions.innerHTML = '';
        filtered.forEach(ch=>{
          const item = document.createElement('div');
          item.className = 'suggestion-item';
          item.textContent = ch.name;
          item.addEventListener('click', ()=>{
            input.value = ch.name;
            suggestions.innerHTML = '';
            suggestions.setAttribute('aria-hidden', 'true');
            renderList([ch]);
            highlightListItem(ch.id);
            showInfoPanel(ch);
            setTimeout(()=> window.location.href = getChurchUrl(ch), 800);
          });
          suggestions.appendChild(item);
        });
        suggestions.setAttribute('aria-hidden', 'false');
      } else if(suggestions){
        suggestions.innerHTML = '';
        suggestions.setAttribute('aria-hidden', 'true');
      }
      
      renderList(filtered.length?filtered:churches);
      if(filtered.length===1){ highlightListItem(filtered[0].id); }
    });
    
    // navigate to page on Enter key
    input.addEventListener('keydown', (e)=>{
      if(e.key === 'Enter'){
        const q = normalizeSearchText(input.value);
        const filtered = churches.filter(c=>{
          const roName = normalizeSearchText(c.name);
          const enName = normalizeSearchText(c.name_en || '');
          return roName.includes(q) || enName.includes(q);
        });
        if(filtered.length > 0){
          const ch = filtered[0];
          if(suggestions){
            suggestions.innerHTML = '';
            suggestions.setAttribute('aria-hidden', 'true');
          }
          window.location.href = getChurchUrl(ch);
        }
      }
    });
    
    // close suggestions when clicking outside
    document.addEventListener('click', (e)=>{
      if(suggestions && !input.contains(e.target) && !suggestions.contains(e.target)){
        suggestions.innerHTML = '';
        suggestions.setAttribute('aria-hidden', 'true');
      }
    });
  }

  // [CHEIE 7] Pointeri hartă (butoane): creează linkurile de pe hartă și sincronizează selecția cu lista/panoul.
  function createMapControls(){
    const wrap = document.getElementById('mapControls');
    if(!wrap) return;
    wrap.innerHTML = '';
    churches.forEach(ch=>{
      const a = document.createElement('a');
      a.className = 'unesco-btn';
      a.href = getChurchUrl(ch);
      a.title = `Detalii ${ch.name}`;
      a.innerHTML = `
        <span class="unesco-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="2" y="4" width="20" height="2" fill="currentColor" />
            <rect x="4" y="6" width="3" height="12" fill="currentColor" />
            <rect x="10.5" y="6" width="3" height="12" fill="currentColor" />
            <rect x="17" y="6" width="3" height="12" fill="currentColor" />
            <rect x="2" y="20" width="20" height="2" fill="currentColor" />
          </svg>
        </span>
        <span>${ch.name}</span>
      `;

      a.addEventListener('click', (ev)=>{
        ev.preventDefault();
        renderList([ch]); // show only this church in the list
        highlightListItem(ch.id);
        showInfoPanel(ch);
        setTimeout(()=> window.location.href = a.href, 800);
      });

      wrap.appendChild(a);
    });
  }

  // init
  renderList(churches);
  setupSearch();
  createMapControls();

  let activeMarker = null;

  function activateMarkerPulse(id){
    const marker = document.getElementById(`marker-${id}`);
    if(!marker) return;
    if(activeMarker && activeMarker !== marker){
      activeMarker.classList.remove('marker-active-pulse');
    }
    marker.classList.add('marker-active-pulse');
    activeMarker = marker;
  }

  function clearMarkerPulse(){
    if(activeMarker){
      activeMarker.classList.remove('marker-active-pulse');
      activeMarker = null;
    }
  }

  // [CHEIE 8] Pointeri hartă (markere SVG): click pe marker => focus pe obiectiv + deschidere panou info.
  // handle clicks on photo-map markers
  churches.forEach(ch=>{
    const m = document.getElementById(`marker-${ch.id}`);
    if(m){
      m.style.cursor='pointer';
      m.addEventListener('click', ()=>{
        renderList([ch]); // show only this church in the list
        highlightListItem(ch.id);
        showInfoPanel(ch);
      });
    }
  });

  // show info panel with short details
  const infoPanel = document.getElementById('infoPanel');
  const infoName = document.getElementById('infoName');
  const infoMeta = document.getElementById('infoMeta');
  const infoDesc = document.getElementById('infoDesc');
  const infoLink = document.getElementById('infoLink');
  const infoClose = document.getElementById('infoClose');
  const infoThumb = document.getElementById('infoThumb');
  const infoValues = document.getElementById('infoValues');
  const infoFacts = document.getElementById('infoFacts');
  const factYear = document.getElementById('factYear');
  const factLocation = document.getElementById('factLocation');
  const factStatus = document.getElementById('factStatus');
  const factType = document.getElementById('factType');

  // [CHEIE 9] Panou contextual: afișează rapid datele esențiale pentru obiectivul selectat.
  function showInfoPanel(ch){
    if(!infoPanel) return;
    const churchName = getChurchData(ch, 'name');
    const churchDesc = getChurchData(ch, 'desc');
    const churchValues = getChurchData(ch, 'values');
    const churchQuick = getChurchData(ch, 'quick');
    
    infoName.textContent = churchName;
    infoMeta.textContent = `${ch.year}`;
    // values as chips
    if(infoValues){
      infoValues.innerHTML = '';
      (churchValues || []).forEach(v=>{
        const span = document.createElement('span'); span.className='chip'; span.textContent = v; infoValues.appendChild(span);
      });
      infoValues.style.display = (churchValues && churchValues.length)?'flex':'none';
    }
    // optional thumbnail (if property provided)
    if(infoThumb){
      if(ch.thumb){ infoThumb.style.backgroundImage = `url(${ch.thumb})`; infoThumb.style.display = 'block'; infoThumb.setAttribute('aria-hidden','false'); }
      else { infoThumb.style.display = 'none'; infoThumb.setAttribute('aria-hidden','true'); }
    }
    infoDesc.textContent = churchDesc || '';
    infoLink.href = getChurchUrl(ch);
    // populate quick facts if available
    if(infoFacts){
      if(churchQuick){
        factYear.textContent = ch.year || '-';
        factLocation.textContent = churchQuick.location || '-';
        factStatus.textContent = churchQuick.status || '-';
        factType.textContent = churchQuick.type || '-';
        infoFacts.style.display = 'block';
        infoFacts.setAttribute('aria-hidden','false');
      } else {
        infoFacts.style.display = 'none';
        infoFacts.setAttribute('aria-hidden','true');
      }
    }
    activateMarkerPulse(ch.id);
    infoPanel.classList.add('open');
    infoPanel.setAttribute('aria-hidden','false');
  }

  if(infoClose){ infoClose.addEventListener('click', ()=>{ if(infoPanel){ infoPanel.classList.remove('open'); infoPanel.setAttribute('aria-hidden','true'); } clearMarkerPulse(); }); }

  // image fallback: if map image fails to load, show an inline SVG placeholder
  const mapImg = document.querySelector('.photo-map-img');
  if(mapImg){
    function setFallback(){
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="100%" height="100%" fill="%23efe6dd"/><text x="50%" y="50%" font-size="24" text-anchor="middle" fill="%236b3f2b" font-family="Arial">Harta nu este disponibilă</text></svg>';
      mapImg.src = 'data:image/svg+xml;utf8,' + svg;
    }
    mapImg.addEventListener('error', setFallback);
    // some browsers don't fire error for missing when loaded from filesystem; check dimensions
    if(mapImg.complete && mapImg.naturalWidth === 0){ setFallback(); }
  }

});
