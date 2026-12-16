/**
 * TripWise Authentication State & Auth Pages Controller
 */

(function attachAuthModule(global) {
  const Auth = {
    currentUser: null,
    readyPromise: null,

    async loadCurrentUser() {
      try {
        const res = await global.TripWiseAPI.get('/auth/me');
        Auth.currentUser = res.user;
      } catch (_err) {
        Auth.currentUser = null;
      }
      if (global.TripWiseUI) {
        global.TripWiseUI.renderNavbar(Auth.currentUser);
      }
      return Auth.currentUser;
    }
  };

  global.TripWiseAuth = Auth;

  document.addEventListener('DOMContentLoaded', () => {
    Auth.readyPromise = Auth.loadCurrentUser();

    // Login Page Handler
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      const fillDemoBtn = document.getElementById('fill-demo-btn');
      if (fillDemoBtn) {
        fillDemoBtn.addEventListener('click', () => {
          document.getElementById('login-email').value = 'demo@tripwise.app';
          document.getElementById('login-password').value = 'TripWise@2026';
          global.TripWiseUI.showToast('Demo credentials filled. Click Sign In!', 'info');
        });
      }

      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('login-error');
        const submitBtn = document.getElementById('login-submit-btn');
        errBox.style.display = 'none';

        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;

        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing in...';

        try {
          const res = await global.TripWiseAPI.post('/auth/login', { email, password });
          if (res.token) global.TripWiseAPI.setToken(res.token);
          Auth.currentUser = res.user;
          global.TripWiseUI.showToast(`Welcome back, ${res.user.full_name}!`, 'success');
          const redirect = new URLSearchParams(window.location.search).get('redirect') || 'my-trips.html';
          setTimeout(() => {
            window.location.href = redirect;
          }, 500);
        } catch (err) {
          errBox.textContent = err.message || 'Login failed.';
          errBox.style.display = 'block';
          submitBtn.disabled = false;
          submitBtn.textContent = 'Sign In';
        }
      });
    }

    // Register Page Handler
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('register-error');
        const submitBtn = document.getElementById('register-submit-btn');
        errBox.style.display = 'none';

        const full_name = document.getElementById('reg-name').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-password').value;

        if (full_name.length < 2) {
          errBox.textContent = 'Please enter your full name (at least 2 characters).';
          errBox.style.display = 'block';
          return;
        }
        if (password.length < 6) {
          errBox.textContent = 'Password must be at least 6 characters long.';
          errBox.style.display = 'block';
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Creating account...';

        try {
          const res = await global.TripWiseAPI.post('/auth/register', { full_name, email, password });
          if (res.token) global.TripWiseAPI.setToken(res.token);
          Auth.currentUser = res.user;
          global.TripWiseUI.showToast('Account created! Redirecting to My Trips...', 'success');
          setTimeout(() => {
            window.location.href = 'my-trips.html';
          }, 600);
        } catch (err) {
          errBox.textContent = err.message || 'Registration failed.';
          errBox.style.display = 'block';
          submitBtn.disabled = false;
          submitBtn.textContent = 'Create Account';
        }
      });
    }
  });
})(window);
