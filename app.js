// ==========================================
// CONEXIÓN OPCIONAL A SUPABASE (CREMERÍA)
// ==========================================
const SUPABASE_CREMERIA_URL = 'https://woxwtlppdxujmwqznszp.supabase.co';
const SUPABASE_CREMERIA_KEY = 'sb_publishable_qCchbX_fNNBiN18xTNMhfA_ZPvJR4mB';
const supabaseCremeria = (
  window.supabase &&
  SUPABASE_CREMERIA_URL &&
  SUPABASE_CREMERIA_KEY
) ? window.supabase.createClient(SUPABASE_CREMERIA_URL, SUPABASE_CREMERIA_KEY) : null;

let catalogData = null;
let selectedCategory = 'Todas';
let searchTerm = '';

// ==========================================
// UTILIDAD PARA ETIQUETA DE FUENTE DE RECETA
// ==========================================
function getSourceBadgeClass(fuente = '') {
  const f = fuente.toLowerCase();
  if (f.includes('youtube')) return 'youtube';
  if (f.includes('tiktok')) return 'tiktok';
  if (f.includes('revista')) return 'revista';
  return 'casa';
}

// ==========================================
// CARGAR DATOS DESDE productos.json
// ==========================================
async function loadLocalJsonCatalog() {
  const response = await fetch('productos.json');
  if (!response.ok) throw new Error('No se pudo leer productos.json');
  return await response.json();
}

async function initStore() {
  document.getElementById('footer-year').textContent = new Date().getFullYear();

  try {
    const localFallback = await loadLocalJsonCatalog().catch(() => null);

    if (supabaseCremeria) {
      const { data: rows, error } = await supabaseCremeria
        .from('productos_cremeria')
        .select('id, nombre, categoria, precio, descripcion, imagen, mas_vendido, receta')
        .order('nombre', { ascending: true });

      if (!error && Array.isArray(rows) && rows.length > 0) {
        const categoriasSet = new Set(localFallback?.categorias || []);
        rows.forEach(r => {
          if (r.categoria) categoriasSet.add(r.categoria);
        });

        catalogData = {
          negocio: localFallback?.negocio || {
            nombre: "Cremerías El Nene",
            horario: "Lunes a Domingo · 8:00 AM – 8:00 PM",
            telefono_mostrar: "+52 1 55 2205 3854",
            telefono_link: "+525522053854",
            whatsapp: "5215522053854",
            direccion: "Cremerías El Nene · Gustavo A. Madero, Ciudad de México",
            maps_embed: "https://www.google.com/maps?q=19.5722454,-99.1314373&hl=es&z=17&output=embed",
            maps_url: "https://www.google.com/maps/place/Cremeria+El+Nene/@19.5719058,-99.1317804,20.25z/data=!4m6!3m5!1s0x85d1f71dab9dbb3f:0x1c8e650359807427!8m2!3d19.5722454!4d-99.1314373!16s%2Fg%2F11h8l182_v?entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D"
          },
          categorias: Array.from(categoriasSet),
          productos: rows
        };
      } else {
        if (!localFallback) throw new Error(error?.message || 'Sin datos en Supabase ni productos.json');
        catalogData = localFallback;
      }
    } else {
      if (!localFallback) throw new Error('No se pudo leer productos.json');
      catalogData = localFallback;
    }

    renderStoreInfo(catalogData.negocio);
    renderBestsellers(catalogData.productos);
    renderCategoryPills(catalogData.categorias);
    renderCatalog();
    renderRecipesSection(catalogData.productos);
  } catch (error) {
    console.error(error);
    document.getElementById('categories-container').innerHTML = `
      <p style="color:#d91616; font-weight:600;">
        No se pudo cargar el catálogo. Revisa la conexión a Supabase o abre con Live Server / Vercel / GitHub Pages.
      </p>
    `;
  }
}

// ==========================================
// DATOS DEL NEGOCIO (UBICACIÓN Y CONTACTO)
// ==========================================
function renderStoreInfo(info) {
  if (!info) return;
  document.title = `${info.nombre} — Catálogo y Recetas`;
  document.getElementById('store-name').textContent = info.nombre;
  document.getElementById('footer-name').textContent = info.nombre;
  document.getElementById('store-address').textContent = info.direccion;
  document.getElementById('store-hours').textContent = info.horario;

  const phoneEl = document.getElementById('store-phone');
  phoneEl.textContent = info.telefono_mostrar;
  phoneEl.href = `tel:${info.telefono_link}`;

  const waEl = document.getElementById('store-whatsapp');
  const msg = encodeURIComponent(`Hola, vi el catálogo de ${info.nombre} y me gustaría hacer un pedido.`);
  waEl.href = `https://wa.me/${info.whatsapp}?text=${msg}`;

  document.getElementById('store-maps-link').href = info.maps_url;
  document.getElementById('store-map-iframe').src = info.maps_embed;
}

// ==========================================
// CARRUSEL: MÁS VENDIDO (DESPLAZAMIENTO SUAVE EN BUCLE)
// ==========================================
function renderBestsellers(productos) {
  const track = document.getElementById('bestsellers-track');
  const prevBtn = document.getElementById('carousel-prev');
  const nextBtn = document.getElementById('carousel-next');
  const bestsellers = productos.filter(p => p.mas_vendido);
  if (bestsellers.length === 0) return;

  const buildCard = (prod) => `
    <article class="bestseller-card">
      <div class="bestseller-media">
        <span class="badge-top">Más vendido</span>
        <img src="${prod.imagen}" alt="${prod.nombre}" loading="lazy">
      </div>
      <div class="bestseller-body">
        <span class="bestseller-cat">${prod.categoria}</span>
        <h3 class="bestseller-title">${prod.nombre}</h3>
        <p class="product-desc">${prod.descripcion}</p>
        <div class="product-footer">
          <span class="bestseller-price">${prod.precio}</span>
          ${prod.receta ? `<button type="button" class="recipe-chip" onclick="openRecipeModal('${prod.id}')">Ver receta</button>` : ''}
        </div>
      </div>
    </article>
  `;

  // Duplicamos los elementos para que el bucle dé la vuelta sin cortes
  track.innerHTML = bestsellers.map(buildCard).join('') + bestsellers.map(buildCard).join('');

  // Desactivar scroll-snap y scroll-behavior CSS para que el desplazamiento continuo y por flecha sea inmediato
  track.style.scrollSnapType = 'none';
  track.style.scrollBehavior = 'auto';

  let pos = 0;
  let isPaused = false;
  let isStepping = false;
  let resumeTimer = null;
  let animFrameId = null;
  let lastFrameTime = performance.now();
  const speedPxPerSec = 32;

  const getStep = () => {
    const card = track.querySelector('.bestseller-card');
    if (!card) return 340;
    const style = window.getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap || 20);
    return card.offsetWidth + gap;
  };

  const getHalfWidth = () => track.scrollWidth / 2;

  const wrapPos = (value) => {
    const half = getHalfWidth();
    if (half <= 0) return value;
    return ((value % half) + half) % half;
  };

  requestAnimationFrame(() => {
    pos = 0;
    track.scrollLeft = 0;
  });

  const smoothStepBy = (deltaX, duration = 500) => {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    clearTimeout(resumeTimer);

    isStepping = true;
    const startPos = pos;
    const startTime = performance.now();

    const easeInOutCubic = (t) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const frame = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      pos = wrapPos(startPos + deltaX * easeInOutCubic(progress));
      track.scrollLeft = pos;

      if (progress < 1) {
        animFrameId = requestAnimationFrame(frame);
      } else {
        isStepping = false;
        lastFrameTime = performance.now();
        resumeTimer = setTimeout(() => {
          isPaused = false;
          lastFrameTime = performance.now();
        }, 1200);
      }
    };

    animFrameId = requestAnimationFrame(frame);
  };

  prevBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isPaused = true;
    smoothStepBy(-getStep(), 500);
  });

  nextBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isPaused = true;
    smoothStepBy(getStep(), 500);
  });

  // Bucle continuo independiente de hover (avanza solo desde que carga la página)
  const continuousTick = (now) => {
    const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
    lastFrameTime = now;

    const half = getHalfWidth();
    if (!isPaused && !isStepping && half > 0) {
      pos = wrapPos(pos + speedPxPerSec * dt);
      track.scrollLeft = pos;
    }
    requestAnimationFrame(continuousTick);
  };

  // Pausa breve solo al tocar o arrastrar en pantalla táctil
  track.addEventListener('touchstart', () => {
    isPaused = true;
    clearTimeout(resumeTimer);
  }, { passive: true });

  track.addEventListener('touchend', () => {
    pos = wrapPos(track.scrollLeft);
    resumeTimer = setTimeout(() => {
      isPaused = false;
      lastFrameTime = performance.now();
    }, 1000);
  });

  requestAnimationFrame(continuousTick);
}

// ==========================================
// FILTROS Y GALERÍA POR CATEGORÍAS
// ==========================================
function renderCategoryPills(categorias) {
  const pillsContainer = document.getElementById('category-pills');
  const allCats = ['Todas', ...categorias];

  pillsContainer.innerHTML = allCats.map(cat => `
    <button type="button" class="pill-btn ${cat === selectedCategory ? 'active' : ''}" data-cat="${cat}">
      ${cat}
    </button>
  `).join('');

  pillsContainer.querySelectorAll('.pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedCategory = btn.dataset.cat;
      pillsContainer.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderCatalog();
    });
  });

  document.getElementById('search-input').addEventListener('input', (e) => {
    searchTerm = e.target.value.trim().toLowerCase();
    renderCatalog();
  });
}

function renderCatalog() {
  const container = document.getElementById('categories-container');
  const categoriasAmostrar = selectedCategory === 'Todas'
    ? catalogData.categorias
    : [selectedCategory];

  const html = categoriasAmostrar.map(cat => {
    const items = catalogData.productos.filter(p => {
      const matchCat = p.categoria === cat;
      const matchSearch = !searchTerm ||
        p.nombre.toLowerCase().includes(searchTerm) ||
        p.descripcion.toLowerCase().includes(searchTerm) ||
        p.categoria.toLowerCase().includes(searchTerm);
      return matchCat && matchSearch;
    });

    if (items.length === 0) return '';

    return `
      <div class="category-block">
        <div class="category-block-header">
          <h3>${cat}</h3>
          <span class="category-count">${items.length} producto${items.length > 1 ? 's' : ''}</span>
        </div>
        <div class="category-strip">
          ${items.map(prod => `
            <article class="product-card">
              <div class="product-thumb">
                <img src="${prod.imagen}" alt="${prod.nombre}" loading="lazy">
              </div>
              <div class="product-info">
                <h4 class="product-name">${prod.nombre}</h4>
                <p class="product-desc">${prod.descripcion}</p>
                <div class="product-footer">
                  <span class="product-price">${prod.precio}</span>
                  ${prod.receta ? `<button type="button" class="recipe-chip" onclick="openRecipeModal('${prod.id}')">Receta</button>` : ''}
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = html || '<p class="section-sub">No se encontraron productos con esa búsqueda.</p>';
}

// ==========================================
// SECCIÓN Y MODAL DE RECETAS
// ==========================================
function renderRecipesSection(productos) {
  const grid = document.getElementById('recipes-grid');
  const conReceta = productos.filter(p => p.receta);

  if (conReceta.length === 0) {
    grid.innerHTML = '<p class="section-sub">Pronto agregaremos recetas con nuestros productos.</p>';
    return;
  }

  grid.innerHTML = conReceta.map(prod => {
    const fuente = prod.receta.fuente || 'Receta';
    const badgeClass = getSourceBadgeClass(fuente);
    return `
      <article class="recipe-card">
        <div class="recipe-card-top">
          <span class="eyebrow">Con ${prod.nombre}</span>
          <span class="source-pill ${badgeClass}">${fuente}</span>
        </div>
        <h3>${prod.receta.titulo}</h3>
        <p class="recipe-card-meta">${prod.receta.tiempo || 'Receta casera'}</p>
        <div class="recipe-card-actions">
          <button type="button" class="btn btn-primary" onclick="openRecipeModal('${prod.id}')">Leer receta</button>
          ${prod.receta.link ? `<a href="${prod.receta.link}" target="_blank" rel="noopener" class="btn btn-outline">Ver en ${fuente}</a>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

window.openRecipeModal = function (productId) {
  const prod = catalogData.productos.find(p => p.id === productId);
  if (!prod || !prod.receta) return;

  const { receta } = prod;
  const fuente = receta.fuente || '';
  document.getElementById('modal-product-tag').textContent = `Receta con ${prod.nombre}`;
  document.getElementById('modal-recipe-title').textContent = receta.titulo;
  document.getElementById('modal-recipe-meta').textContent = receta.tiempo || '';

  const sourceTag = document.getElementById('modal-source-tag');
  if (fuente) {
    sourceTag.textContent = fuente;
    sourceTag.className = `source-pill ${getSourceBadgeClass(fuente)}`;
  } else {
    sourceTag.className = 'source-pill hidden';
  }

  const ingList = document.getElementById('modal-ingredients');
  const stepsList = document.getElementById('modal-steps');
  const writtenBox = document.getElementById('modal-written-content');

  const hasWritten = (receta.ingredientes && receta.ingredientes.length) || (receta.pasos && receta.pasos.length);
  writtenBox.classList.toggle('hidden', !hasWritten);

  if (hasWritten) {
    ingList.innerHTML = (receta.ingredientes || []).map(i => `<li>${i}</li>`).join('');
    stepsList.innerHTML = (receta.pasos || []).map(s => `<li>${s}</li>`).join('');
  }

  const extLink = document.getElementById('modal-external-link');
  if (receta.link) {
    extLink.href = receta.link;
    extLink.textContent = fuente ? `Ver en ${fuente}` : 'Ver receta externa';
    extLink.classList.remove('hidden');
  } else {
    extLink.classList.add('hidden');
  }

  document.getElementById('recipe-modal').classList.remove('hidden');
};

function closeRecipeModal() {
  document.getElementById('recipe-modal').classList.add('hidden');
}

document.getElementById('modal-close').addEventListener('click', closeRecipeModal);
document.getElementById('modal-ok-btn').addEventListener('click', closeRecipeModal);
document.getElementById('recipe-modal').addEventListener('click', (e) => {
  if (e.target.id === 'recipe-modal') closeRecipeModal();
});

initStore();
