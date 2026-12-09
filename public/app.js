const state = {
  token: localStorage.getItem('cinema_token') || null,
  user: null,
  movies: [],
  halls: [],
  screenings: [],
  selectedScreening: null,
  selectedSeat: null,
};

const $ = (id) => document.getElementById(id);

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

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
}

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

function renderAuthStatus() {
  const container = $('authStatus');
  const adminBtn = $('adminTabBtn');

  if (!state.user) {
    adminBtn.classList.add('hidden');
    container.innerHTML = `
      <span class="role-pill guest">Гость</span>
      <button class="btn btn-primary btn-sm" id="openAuthBtn">Войти / Регистрация</button>
    `;
    $('openAuthBtn').addEventListener('click', () => openModal('authModal'));
    return;
  }

  const isAdmin = state.user.role === 'admin';
  adminBtn.classList.toggle('hidden', !isAdmin);

  container.innerHTML = `
    <span class="muted">${state.user.name}</span>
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

async function loadMovies() {
  const search = $('searchInput').value.trim();
  const genre = $('genreInput').value.trim();
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (genre) params.set('genre', genre);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await api(`/movies${query}`);
  state.movies = res.data || [];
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
      <div>
        <h3>${movie.title}</h3>
        <div class="movie-meta">
          <span class="tag">${movie.genre}</span>
          <span class="tag">${movie.durationMin} мин</span>
          <span class="tag">${movie.ageRating}</span>
          <span class="tag">${movie.releaseYear}</span>
        </div>
        <p class="muted" style="margin-top:10px">${movie.description || 'Описание отсутствует'}</p>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:8px;">
        <span class="muted">Сеансов: ${movie._count?.screenings ?? 0}</span>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-secondary btn-sm filter-movie-btn">Сеансы</button>
          ${isAdmin ? '<button class="btn btn-danger btn-sm delete-movie-btn">Удалить</button>' : ''}
        </div>
      </div>
    `;

    card.querySelector('.filter-movie-btn').addEventListener('click', () => {
      loadScreenings(movie.id);
      $('screeningsList').scrollIntoView({ behavior: 'smooth' });
    });

    if (isAdmin) {
      card.querySelector('.delete-movie-btn').addEventListener('click', async () => {
        try {
          await api(`/movies/${movie.id}`, { method: 'DELETE' });
          showToast('Фильм удалён');
          await Promise.all([loadMovies(), loadScreenings()]);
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

async function loadScreenings(movieId = null) {
  const query = movieId ? `?movieId=${movieId}` : '';
  const res = await api(`/screenings${query}`);
  state.screenings = res.data || [];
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
      <div>
        <h3>${sc.movie.title}</h3>
        <div class="movie-meta">
          <span class="tag">${formatDate(sc.startsAt)}</span>
          <span class="tag">${sc.hall.name} (${sc.hall.hallType})</span>
          <span class="tag">${sc.movie.ageRating}</span>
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
    $('seatModalMeta').textContent = `${formatDate(sc.startsAt)} • ${sc.hall.name} • Свободно мест: ${sc.availableSeats} из ${sc.totalSeats} • ${sc.price} ₸`;
    $('selectedSeatInfo').textContent = 'Место не выбрано';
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
            $('selectedSeatInfo').textContent = `Выбрано: ряд ${r}, место ${s} (${sc.price} ₸)`;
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
    title.textContent = 'Мои бронирования';
    subtitle.textContent = 'Для просмотра и оформления билетов войдите в систему (401 без JWT)';
    container.innerHTML = '<div class="card muted">Вы вошли как гость. Авторизуйтесь, чтобы увидеть бронирования.</div>';
    return;
  }

  const isAdmin = state.user.role === 'admin';
  title.textContent = isAdmin ? 'Все бронирования (режим admin)' : 'Мои бронирования';
  subtitle.textContent = isAdmin
    ? 'Администратор видит бронирования всех пользователей'
    : 'Отображаются только ваши бронирования';

  try {
    const res = await api('/bookings');
    const items = res.data || [];

    if (items.length === 0) {
      container.innerHTML = '<div class="card muted">Бронирований пока нет</div>';
      return;
    }

    container.innerHTML = '';
    items.forEach((b) => {
      const card = document.createElement('div');
      card.className = 'card booking-item';
      const isCancelled = b.status === 'CANCELLED';

      card.innerHTML = `
        <div>
          <h3>${b.screening.movie.title}</h3>
          <div class="movie-meta">
            <span class="tag">${formatDate(b.screening.startsAt)}</span>
            <span class="tag">${b.screening.hall.name}</span>
            <span class="tag">Ряд ${b.rowNumber}, Место ${b.seatNumber}</span>
            <span class="tag">${b.totalPrice} ₸</span>
            <span class="tag">${b.status}</span>
            ${isAdmin ? `<span class="tag">Пользователь: ${b.user.email}</span>` : ''}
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

  movieSel.innerHTML = state.movies
    .map((m) => `<option value="${m.id}">${m.title} (${m.releaseYear})</option>`)
    .join('');

  hallSel.innerHTML = state.halls
    .map((h) => `<option value="${h.id}">${h.name} (${h.rowsCount}x${h.seatsPerRow})</option>`)
    .join('');

  if (!$('adminStartsAt').value) {
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    tomorrow.setMinutes(0, 0, 0);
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

  $('filterBtn').addEventListener('click', loadMovies);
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

  $('demoUserBtn').addEventListener('click', async () => {
    try {
      await performLogin('user@cinema.kz', 'User123!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('demoAdminBtn').addEventListener('click', async () => {
    try {
      await performLogin('admin@cinema.kz', 'Admin123!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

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
      await loadMovies();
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

bootstrap();

