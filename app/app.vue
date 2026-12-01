<template>
  <div class="shell">
    <header class="topbar">
      <NuxtLink to="/" class="brand">
        <span class="logo" aria-hidden="true" />
        Snake<span>AI</span>
      </NuxtLink>
      <nav>
        <NuxtLink to="/">Dashboard</NuxtLink>
        <NuxtLink to="/course">Course</NuxtLink>
        <NuxtLink to="/learn">Learn</NuxtLink>
        <NuxtLink to="/play">Play yourself</NuxtLink>
      </nav>
    </header>
    <main>
      <NuxtPage />
    </main>
  </div>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 24px;
  border-bottom: 1px solid var(--border);
  background: rgba(3, 5, 12, 0.6);
  backdrop-filter: blur(10px);
  position: sticky;
  top: 0;
  z-index: 10;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 18px;
  text-decoration: none;
}
.brand span:not(.logo) {
  color: var(--accent);
}
.logo {
  width: 22px;
  height: 22px;
  border-radius: 7px;
  background: conic-gradient(from 200deg, var(--accent), var(--accent-2), var(--hot), var(--accent));
  box-shadow: 0 0 18px rgba(61, 255, 197, 0.5);
  animation: spin 6s linear infinite;
}
nav {
  display: flex;
  gap: 4px;
}
nav a {
  padding: 6px 12px;
  border-radius: 8px;
  text-decoration: none;
  color: var(--text-dim);
  font-size: 14px;
}
nav a.router-link-active:not([href='/']),
nav a.router-link-exact-active {
  color: var(--text);
  background: rgba(120, 160, 255, 0.1);
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (max-width: 560px) {
  .topbar {
    padding: 10px 12px;
    gap: 8px;
  }
  nav {
    gap: 0;
  }
  nav a {
    padding: 6px 6px;
    font-size: 12.5px;
  }
}
@media (max-width: 430px) {
  /* keep only the logo, so the four links fit */
  .brand {
    font-size: 0;
    gap: 0;
  }
}
</style>
