const state = {
  token: localStorage.getItem('cinema_token') || null,
  user: null,
  movies: [],
  catalog: [],
  featuredIndex: 0,
  halls: [],
  screenings: [],
  selectedScreening: null,
  selectedSeat: null,
};

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  const span = document.createElement('span');
  span.textContent = value;
  return span.innerHTML;
}

function showToast(message, type = 'success') {
  const toast = $('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3500);
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const res = await fetch(`/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const details = Array.isArray(data.details)
      ? data.details.map((d) => d.message || d).join('; ')
      : '';
    throw new Error(details ? `${data.error}: ${details}` : data.error || `Ошибка ${res.status}`);
  }
  return data;
}

function formatDate(iso) {
  return new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDay(iso) {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'long',
  });
}

let modalTrigger;

function openModal(id) {
  modalTrigger = document.activeElement;
  $(id).classList.remove('hidden');
  document.querySelector('main').inert = true;
  document.querySelector('header').inert = true;
  $(id).querySelector('.btn-close').focus();
}

function closeModal(id) {
  $(id).classList.add('hidden');
  document.querySelector('main').inert = false;
  document.querySelector('header').inert = false;
  modalTrigger?.focus();
}

document.addEventListener('keydown', (event) => {
  const modal = document.querySelector('.modal:not(.hidden)');
  if (modal && event.key === 'Escape') closeModal(modal.id);
});

function switchTab(tabName) {
  document.querySelectorAll('.nav-tabs .tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });

  if (tabName === 'bookings') {
    loadBookings();
  }
  if (tabName === 'admin') {
    populateAdminSelects();
  }
}

function artworkFor(title) {
  const artwork = {
    'Дюна: Часть вторая': 'desert',
    'Интерстеллар': 'nebula',
    'Головоломка 2': 'colour',
  };
  return Object.hasOwn(artwork, title) ? artwork[title] : 'default';
}

function renderSpotlight() {
  const movie = state.catalog[state.featuredIndex];
  $('heroBanner').className = 'hero art-' + artworkFor(movie?.title);
  $('heroTitle').textContent = movie?.title || 'Сейчас в кино';
  $('heroMeta').textContent = movie
    ? [movie.genre, movie.releaseYear, movie.durationMin + ' мин', movie.ageRating].join('  ·  ')
    : 'Афиша кинотеатра';
  $('heroDesc').textContent = movie?.description || '';
  $('heroBookBtn').hidden = !movie;
  $('heroPager').hidden = state.catalog.length < 2;
  $('filmPosition').textContent = movie ? (state.featuredIndex + 1) + ' / ' + state.catalog.length : '';
}

function renderAuthStatus() {
  const container = $('authStatus');
  const adminBtn = $('adminTabBtn');

  if (!state.user) {
    adminBtn.classList.add('hidden');
    container.innerHTML = `
      <span class="role-pill guest">Гость</span>
      <button class="btn btn-primary btn-sm" id="openAuthBtn">Войти</button>
    `;
    $('openAuthBtn').addEventListener('click', () => openModal('authModal'));
    return;
  }

  const isAdmin = state.user.role === 'admin';
  adminBtn.classList.toggle('hidden', !isAdmin);

  container.innerHTML = `
    <span class="muted">${escapeHtml(state.user.name)}</span>
    <span class="role-pill ${state.user.role}">${state.user.role}</span>
    <button class="btn btn-secondary btn-sm" id="logoutBtn">Выйти</button>
  `;
  $('logoutBtn').addEventListener('click', logout);
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('cinema_token');
  renderAuthStatus();
  renderMovies();
  renderScreenings();
  loadBookings();
  switchTab('afisha');
  showToast('Вы вышли из аккаунта');
}

async function restoreSession() {
  if (!state.token) {
    renderAuthStatus();
    return;
  }
  try {
    const res = await api('/auth/me');
    state.user = res.user;
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem('cinema_token');
  }
  renderAuthStatus();
}

async function loadMovies(refreshCatalog = false) {
  const search = $('searchInput').value.trim();
  const genre = $('genreInput').value.trim();
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (genre) params.set('genre', genre);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await api(`/movies${query}`);
  state.movies = res.data || [];
  if (!query || refreshCatalog) {
    state.catalog = query ? (await api('/movies')).data : state.movies;
    state.featuredIndex = Math.min(state.featuredIndex, Math.max(0, state.catalog.length - 1));
    renderSpotlight();
  }
  renderMovies();
}

function renderMovies() {
  const grid = $('moviesGrid');
  if (state.movies.length === 0) {
    grid.innerHTML = '<div class="card muted">Фильмы не найдены</div>';
    return;
  }

  const isAdmin = state.user?.role === 'admin';
  grid.innerHTML = '';

  state.movies.forEach((movie) => {
    const card = document.createElement('div');
    card.className = 'card movie-card';

    card.innerHTML = `
      <div class="movie-poster art-${artworkFor(movie.title)}">
        <div class="poster-top">
          <span class="genre-badge">${escapeHtml(movie.genre)}</span>
          <span class="age-badge">${movie.ageRating}</span>
        </div>
        <div class="poster-title">${escapeHtml(movie.title)}</div>
      </div>
      <div class="movie-body">
        <div>
          <div class="movie-meta">
            <span class="tag">${movie.durationMin} мин</span>
            <span class="tag">${movie.releaseYear} г.</span>
            <span class="tag">Сеансы · ${movie._count?.screenings ?? 0}</span>
          </div>
          <p class="muted" style="margin-top:10px">${escapeHtml(movie.description || 'Описание отсутствует')}</p>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <button class="btn btn-primary btn-sm filter-movie-btn">Выбрать сеанс</button>
          ${isAdmin ? '<button class="btn btn-danger btn-sm delete-movie-btn">Удалить</button>' : ''}
        </div>
      </div>
    `;

    card.querySelector('.filter-movie-btn').addEventListener('click', () => {
      loadScreenings(movie.id, movie.title);
      $('scheduleSection').scrollIntoView({ behavior: 'smooth' });
    });

    if (isAdmin) {
      card.querySelector('.delete-movie-btn').addEventListener('click', async () => {
        try {
          await api(`/movies/${movie.id}`, { method: 'DELETE' });
          showToast('Фильм удалён');
          await Promise.all([loadMovies(true), loadScreenings()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    grid.appendChild(card);
  });
}

async function loadHalls() {
  const res = await api('/halls');
  state.halls = res.data || [];
}

async function loadScreenings(movieId = null, movieTitle = null) {
  const query = movieId ? `?movieId=${movieId}` : '';
  const res = await api(`/screenings${query}`);
  state.screenings = res.data || [];

  if (movieId && movieTitle) {
    $('scheduleFilterNote').textContent = `Показаны сеансы для фильма «${movieTitle}»`;
    $('showAllScreeningsBtn').classList.remove('hidden');
  } else {
    $('scheduleFilterNote').textContent = 'Все ближайшие сеансы во всех залах';
    $('showAllScreeningsBtn').classList.add('hidden');
  }

  renderScreenings();
}

function renderScreenings() {
  const list = $('screeningsList');
  if (state.screenings.length === 0) {
    list.innerHTML = '<div class="card muted">Сеансов пока нет</div>';
    return;
  }

  const isAdmin = state.user?.role === 'admin';
  list.innerHTML = '';

  state.screenings.forEach((sc) => {
    const item = document.createElement('div');
    item.className = 'card screening-item';

    item.innerHTML = `
      <div class="screening-left">
        <div class="screening-time">${formatTime(sc.startsAt)}</div>
        <div>
          <h3>${escapeHtml(sc.movie.title)}</h3>
          <div class="movie-meta">
            <span class="tag">${formatDay(sc.startsAt)}</span>
            <span class="tag">${escapeHtml(sc.hall.name)} (${sc.hall.hallType})</span>
            <span class="tag">${sc.movie.ageRating}</span>
          </div>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:12px;">
        <span class="price-badge">${sc.price} ₸</span>
        <button class="btn btn-primary btn-sm choose-seat-btn">Выбрать место</button>
        ${isAdmin ? '<button class="btn btn-danger btn-sm delete-sc-btn">Удалить</button>' : ''}
      </div>
    `;

    item.querySelector('.choose-seat-btn').addEventListener('click', () => openSeatModal(sc.id));

    if (isAdmin) {
      item.querySelector('.delete-sc-btn').addEventListener('click', async () => {
        try {
          await api(`/screenings/${sc.id}`, { method: 'DELETE' });
          showToast('Сеанс удалён');
          await loadScreenings();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    list.appendChild(item);
  });
}

async function openSeatModal(screeningId) {
  try {
    const res = await api(`/screenings/${screeningId}`);
    const sc = res.data;
    state.selectedScreening = sc;
    state.selectedSeat = null;

    $('seatModalTitle').textContent = sc.movie.title;
    $('seatModalMeta').textContent = `${formatDate(sc.startsAt)} • ${sc.hall.name} • Свободно ${sc.availableSeats} из ${sc.totalSeats} мест • ${sc.price} ₸`;
    $('selectedSeatInfo').textContent = 'Выберите свободное место на схеме';
    $('confirmBookingBtn').disabled = true;

    const occupiedSet = new Set(
      (sc.bookings || []).map((b) => `${b.rowNumber}-${b.seatNumber}`)
    );

    const map = $('seatMap');
    map.innerHTML = '';

    for (let r = 1; r <= sc.hall.rowsCount; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'seat-row';

      const label = document.createElement('span');
      label.className = 'row-label';
      label.textContent = r;
      rowEl.appendChild(label);

      for (let s = 1; s <= sc.hall.seatsPerRow; s++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'seat-btn';
        btn.textContent = s;

        if (occupiedSet.has(`${r}-${s}`)) {
          btn.classList.add('occupied');
          btn.disabled = true;
        } else {
          btn.addEventListener('click', () => {
            map.querySelectorAll('.seat-btn.selected').forEach((b) => b.classList.remove('selected'));
            btn.classList.add('selected');
            state.selectedSeat = { rowNumber: r, seatNumber: s };
            $('selectedSeatInfo').textContent = `Ряд ${r}, Место ${s} — ${sc.price} ₸`;
            $('confirmBookingBtn').disabled = false;
          });
        }
        rowEl.appendChild(btn);
      }

      map.appendChild(rowEl);
    }

    openModal('seatModal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function confirmBooking() {
  if (!state.user) {
    closeModal('seatModal');
    openModal('authModal');
    showToast('Войдите в аккаунт для бронирования билета', 'error');
    return;
  }

  if (!state.selectedScreening || !state.selectedSeat) return;

  try {
    await api('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        screeningId: state.selectedScreening.id,
        rowNumber: state.selectedSeat.rowNumber,
        seatNumber: state.selectedSeat.seatNumber,
      }),
    });
    closeModal('seatModal');
    showToast('Билет успешно забронирован!');
    await loadScreenings();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadBookings() {
  const container = $('bookingsContainer');
  const title = $('bookingsTitle');
  const subtitle = $('bookingsSubtitle');

  if (!state.user) {
    title.textContent = 'Мои билеты';
    subtitle.textContent = 'Для просмотра и оформления билетов войдите в систему';
    container.innerHTML = '<div class="card muted">Вы вошли как гость. Авторизуйтесь, чтобы увидеть свои билеты.</div>';
    return;
  }

  const isAdmin = state.user.role === 'admin';
  title.textContent = isAdmin ? 'Все бронирования (режим admin)' : 'Мои билеты';
  subtitle.textContent = isAdmin
    ? 'Администратор видит бронирования всех пользователей'
    : 'Отображаются только ваши бронирования';

  try {
    const res = await api('/bookings');
    const items = res.data || [];

    if (items.length === 0) {
      container.innerHTML = '<div class="card muted">У вас пока нет бронирований</div>';
      return;
    }

    container.innerHTML = '';
    items.forEach((b) => {
      const card = document.createElement('div');
      const isCancelled = b.status === 'CANCELLED';
      card.className = `card booking-item ${isCancelled ? 'cancelled' : ''}`;

      card.innerHTML = `
        <div>
          <h3>${escapeHtml(b.screening.movie.title)}</h3>
          <div class="movie-meta">
            <span class="tag">${formatDate(b.screening.startsAt)}</span>
            <span class="tag">${escapeHtml(b.screening.hall.name)}</span>
            <span class="tag">Ряд ${b.rowNumber}, Место ${b.seatNumber}</span>
            <span class="tag">${b.totalPrice} ₸</span>
            <span class="status-badge ${b.status}">${b.status}</span>
            ${isAdmin ? `<span class="tag">Клиент: ${escapeHtml(b.user.email)}</span>` : ''}
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          ${!isCancelled ? '<button class="btn btn-secondary btn-sm cancel-bk-btn">Отменить</button>' : ''}
          <button class="btn btn-danger btn-sm delete-bk-btn">Удалить</button>
        </div>
      `;

      if (!isCancelled) {
        card.querySelector('.cancel-bk-btn').addEventListener('click', async () => {
          try {
            await api(`/bookings/${b.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: 'CANCELLED' }),
            });
            showToast('Бронирование отменено');
            loadBookings();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }

      card.querySelector('.delete-bk-btn').addEventListener('click', async () => {
        try {
          await api(`/bookings/${b.id}`, { method: 'DELETE' });
          showToast('Бронирование удалено');
          loadBookings();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      container.appendChild(card);
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function populateAdminSelects() {
  const movieSel = $('adminMovieSelect');
  const hallSel = $('adminHallSelect');

  movieSel.innerHTML = state.catalog
    .map((m) => `<option value="${m.id}">${escapeHtml(m.title)} (${m.releaseYear})</option>`)
    .join('');

  hallSel.innerHTML = state.halls
    .map((h) => `<option value="${h.id}">${escapeHtml(h.name)} (${h.rowsCount}x${h.seatsPerRow})</option>`)
    .join('');

  if (!$('adminStartsAt').value) {
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
    $('adminStartsAt').value = tomorrow.toISOString().slice(0, 16);
  }
}

async function performLogin(email, password) {
  const res = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  state.token = res.token;
  state.user = res.user;
  localStorage.setItem('cinema_token', res.token);
  closeModal('authModal');
  renderAuthStatus();
  renderMovies();
  renderScreenings();
  showToast(`Добро пожаловать, ${res.user.name} (${res.user.role})`);
}

function initEvents() {
  document.querySelectorAll('.nav-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.close));
  });

  for (const [id, step] of [['prevFilm', -1], ['nextFilm', 1]]) {
    $(id).addEventListener('click', () => {
      const count = state.catalog.length;
      state.featuredIndex = (state.featuredIndex + step + count) % count;
      renderSpotlight();
    });
  }

  $('heroBookBtn').addEventListener('click', async () => {
    const movie = state.catalog[state.featuredIndex];
    try {
      await loadScreenings(movie.id, movie.title);
      $('scheduleSection').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  $('showAllScreeningsBtn').addEventListener('click', () => loadScreenings());

  $('filmFilters').addEventListener('submit', (event) => {
    event.preventDefault();
    loadMovies().catch((error) => showToast(error.message, 'error'));
  });
  $('resetFilterBtn').addEventListener('click', () => {
    $('searchInput').value = '';
    $('genreInput').value = '';
    loadMovies();
    loadScreenings();
  });

  $('confirmBookingBtn').addEventListener('click', confirmBooking);
  $('refreshBookingsBtn').addEventListener('click', loadBookings);

  $('showLoginBtn').addEventListener('click', () => {
    $('showLoginBtn').classList.add('active');
    $('showRegisterBtn').classList.remove('active');
    $('loginForm').classList.remove('hidden');
    $('registerForm').classList.add('hidden');
  });

  $('showRegisterBtn').addEventListener('click', () => {
    $('showRegisterBtn').classList.add('active');
    $('showLoginBtn').classList.remove('active');
    $('registerForm').classList.remove('hidden');
    $('loginForm').classList.add('hidden');
  });

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await performLogin(fd.get('email'), fd.get('password'));
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  for (const [buttonId, email] of [['demoUserBtn', 'user@cinema.kz'], ['demoAdminBtn', 'admin@cinema.kz']]) {
    $(buttonId).addEventListener('click', () => {
      const { email: emailInput, password } = $('loginForm').elements;
      emailInput.value = email;
      password.value = '';
      password.focus();
    });
  }

  $('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'),
          email: fd.get('email'),
          password: fd.get('password'),
        }),
      });
      state.token = res.token;
      state.user = res.user;
      localStorage.setItem('cinema_token', res.token);
      closeModal('authModal');
      renderAuthStatus();
      renderMovies();
      renderScreenings();
      showToast(`Аккаунт создан! Роль: ${res.user.role}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('createMovieForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/movies', {
        method: 'POST',
        body: JSON.stringify({
          title: fd.get('title'),
          genre: fd.get('genre'),
          durationMin: Number(fd.get('durationMin')),
          releaseYear: Number(fd.get('releaseYear')),
          ageRating: fd.get('ageRating'),
          description: fd.get('description') || null,
        }),
      });
      e.target.reset();
      showToast('Фильм добавлен');
      await loadMovies(true);
      populateAdminSelects();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('createHallForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/halls', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'),
          rowsCount: Number(fd.get('rowsCount')),
          seatsPerRow: Number(fd.get('seatsPerRow')),
          hallType: fd.get('hallType'),
        }),
      });
      e.target.reset();
      showToast('Кинозал создан');
      await loadHalls();
      populateAdminSelects();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('createScreeningForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/screenings', {
        method: 'POST',
        body: JSON.stringify({
          movieId: Number(fd.get('movieId')),
          hallId: Number(fd.get('hallId')),
          startsAt: new Date(fd.get('startsAt')).toISOString(),
          price: Number(fd.get('price')),
        }),
      });
      showToast('Сеанс создан');
      await loadScreenings();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function bootstrap() {
  initEvents();
  await restoreSession();
  await Promise.all([loadMovies(), loadHalls(), loadScreenings()]);
}

bootstrap().catch((error) => showToast(error.message, 'error'));
