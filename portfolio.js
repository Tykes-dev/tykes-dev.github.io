const page = document.documentElement;
const themeKey = 'portfolio-theme';

try {
  const savedTheme = localStorage.getItem(themeKey);
  if (savedTheme === 'light' || savedTheme === 'dark') {
    page.dataset.theme = savedTheme;
  }
} catch {
  // The theme can still be switched when storage is unavailable.
}

document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.theme-toggle');
  const label = toggle.querySelector('.theme-label');
  const avatar = document.querySelector('.hero-photo img');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.site-header');
  const intro = document.querySelector('.page-intro');
  const introName = intro.querySelector('.intro-name');
  const introBackground = document.querySelectorAll('.skip-link, .site-header, main, .contact');
  const home = header.querySelector('.wordmark');
  const stylesheet = document.querySelector('link[rel="stylesheet"]');
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.site-nav');
  const contact = document.querySelector('#contact');
  const sections = Array.from(nav.querySelectorAll('a'), link => ({
    link,
    target: document.querySelector(link.hash),
  }));
  const narrowScreen = matchMedia('(max-width: 38rem)');
  let switching = false;
  let activeLink;
  let scrollFrame;
  let themeFadeTimer;
  let introTimer;

  function hideUnavailableAvatar() {
    avatar.hidden = true;
  }

  avatar.addEventListener('error', hideUnavailableAvatar, { once: true });
  if (avatar.complete && !avatar.naturalWidth) hideUnavailableAvatar();

  function alignIntroToHome() {
    const destination = home.getBoundingClientRect();
    const originX = introName.offsetLeft + introName.offsetWidth / 2;
    const originY = introName.offsetTop + introName.offsetHeight / 2;
    introName.style.setProperty('--intro-x', `${destination.left + destination.width / 2 - originX}px`);
    introName.style.setProperty('--intro-y', `${destination.top + destination.height / 2 - originY}px`);
    introName.style.setProperty('--intro-scale', destination.width / introName.offsetWidth);
  }

  function prepareIntro() {
    if (page.classList.contains('intro-dismissed')) return;
    page.classList.add('intro-playing');
    for (const region of introBackground) region.inert = true;
    introTimer = setTimeout(finishIntro, 3000);
    alignIntroToHome();
    page.classList.add('intro-ready');
    window.addEventListener('resize', alignIntroToHome);
  }

  function finishIntro() {
    clearTimeout(introTimer);
    page.classList.add('intro-dismissed');
    page.classList.remove('intro-playing');
    for (const region of introBackground) region.inert = false;
    window.removeEventListener('resize', alignIntroToHome);
  }

  intro.addEventListener('animationend', event => {
    if (event.animationName === 'intro-dismiss') finishIntro();
  });

  if (stylesheet.sheet) requestAnimationFrame(prepareIntro);
  else stylesheet.addEventListener('load', () => requestAnimationFrame(prepareIntro), { once: true });

  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }

  function updateCurrentSection() {
    const readingLine = header.getBoundingClientRect().bottom + 32;
    const atBottom = innerHeight + scrollY >= page.scrollHeight - 2;
    const linkedSection = sections.find(({ link }) => link.hash === location.hash);
    const linkedBounds = linkedSection?.target.getBoundingClientRect();
    const linkedSectionVisible = linkedBounds && linkedBounds.top < innerHeight && linkedBounds.bottom > readingLine;
    const linkedSectionReached = linkedSectionVisible && Math.abs(scrollY - getScrollDestination(linkedSection.target)) < 2;
    let current = sections.findLast(({ target }) => target.getBoundingClientRect().top <= readingLine) || sections[0];

    if (atBottom) current = linkedSectionVisible ? linkedSection : sections[sections.length - 1];
    if (linkedSectionReached) current = linkedSection;

    if (current.link === activeLink) return;
    activeLink?.removeAttribute('aria-current');
    current.link.setAttribute('aria-current', 'location');
    activeLink = current.link;
  }

  function cancelAnchorScroll() {
    if (scrollFrame === undefined) return;
    cancelAnimationFrame(scrollFrame);
    scrollFrame = undefined;
  }

  function getScrollDestination(target) {
    function sectionTop(section) {
      const offset = parseFloat(getComputedStyle(section).scrollMarginTop);
      return scrollY + section.getBoundingClientRect().top - offset;
    }

    let limit = page.scrollHeight - innerHeight;
    if (target.id === 'work') {
      // Leave distinct scroll stops for Projects and the compact contact footer.
      limit = Math.min(limit, sectionTop(contact)) - Math.min(140, innerHeight * .16);
    }
    return Math.max(0, Math.min(sectionTop(target), limit));
  }

  function scrollToSection(target, onArrival) {
    const start = scrollY;
    const end = getScrollDestination(target);
    const distance = end - start;
    const duration = reducedMotion.matches ? 340 : Math.min(1050, Math.max(580, Math.abs(distance) * .65));
    let startedAt;

    target.classList.remove('section-arrival');
    target.focus({ preventScroll: true });
    function finish() {
      if (!reducedMotion.matches) target.classList.add('section-arrival');
      onArrival();
    }

    if (Math.abs(distance) < 2) {
      requestAnimationFrame(finish);
      return;
    }

    function step(timestamp) {
      startedAt ??= timestamp;
      const progress = Math.min((timestamp - startedAt) / duration, 1);
      const ease = progress * progress * (3 - 2 * progress);
      window.scrollTo({ top: start + distance * ease, behavior: 'instant' });

      if (progress < 1) {
        scrollFrame = requestAnimationFrame(step);
      } else {
        scrollFrame = undefined;
        finish();
      }
    }

    scrollFrame = requestAnimationFrame(step);
  }

  function updateTechnology(event) {
    const button = event.target.closest('.tech-button');
    if (!button) return;

    const list = button.closest('.tech-list');
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    const previous = list.querySelector('[aria-expanded="true"]');
    previous?.setAttribute('aria-expanded', 'false');

    if (previous === button) {
      panel.textContent = '';
      return;
    }

    button.setAttribute('aria-expanded', 'true');
    const name = document.createElement('strong');
    name.textContent = button.textContent.trim();
    panel.replaceChildren(name, ` ${button.dataset.description}`);
  }

  function enableScrollReveals() {
    if (reducedMotion.matches || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        target.classList.replace('reveal-pending', 'reveal-in');
      }
    }, { rootMargin: '0px 0px -12px 0px', threshold: .02 });

    for (const item of document.querySelectorAll('.toolkit dl > div, .work-item')) {
      if (item.getBoundingClientRect().top < innerHeight) continue;
      item.classList.add('reveal-pending');
      observer.observe(item);
    }

    document.querySelector('main').addEventListener('focusin', event => {
      const item = event.target.closest('.reveal-pending, .reveal-in');
      if (!item) return;
      observer.unobserve(item);
      item.classList.remove('reveal-pending', 'reveal-in');
    });

    reducedMotion.addEventListener('change', () => {
      if (!reducedMotion.matches) return;
      observer.disconnect();
      for (const item of document.querySelectorAll('.reveal-pending')) {
        item.classList.remove('reveal-pending');
      }
    });
  }

  menu.hidden = false;
  nav.classList.add('has-menu');
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));

  document.addEventListener('click', event => {
    const link = event.target.closest('.site-nav a, a[data-section-link]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    setMenu(false);
    cancelAnchorScroll();

    const destination = document.querySelector(link.hash);
    if (!destination) return;

    event.preventDefault();
    let syncHashOnArrival = false;
    if (location.hash !== link.hash) {
      try {
        history.pushState(null, '', link.hash);
      } catch {
        // Restricted previews can deny history updates. Scroll first in those previews.
        syncHashOnArrival = true;
      }
    }

    scrollToSection(destination, () => {
      if (syncHashOnArrival) location.hash = link.hash;
      updateCurrentSection();
    });
  });
  header.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  narrowScreen.addEventListener('change', () => setMenu(false));
  reducedMotion.addEventListener('change', cancelAnchorScroll);
  window.addEventListener('wheel', cancelAnchorScroll, { passive: true });
  window.addEventListener('touchstart', cancelAnchorScroll, { passive: true });
  window.addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) cancelAnchorScroll();
  });
  window.addEventListener('popstate', cancelAnchorScroll);
  window.addEventListener('scroll', updateCurrentSection, { passive: true });
  window.addEventListener('resize', updateCurrentSection);
  window.addEventListener('hashchange', updateCurrentSection);
  document.querySelector('.toolkit').addEventListener('click', updateTechnology);
  setupTrisikolWalkthrough();
  document.addEventListener('animationend', event => {
    if (event.animationName === 'anchor-arrival') event.target.classList.remove('section-arrival');
    if (event.animationName === 'scroll-reveal') event.target.classList.remove('reveal-in');
  });
  updateCurrentSection();
  enableScrollReveals();

  function updateLabel() {
    label.textContent = page.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode';
  }

  function applyTheme(nextTheme) {
    page.dataset.theme = nextTheme;
    updateLabel();

    try {
      localStorage.setItem(themeKey, nextTheme);
    } catch {
      // Keep the selected theme for this visit.
    }
  }

  updateLabel();
  toggle.hidden = false;
  toggle.addEventListener('click', async () => {
    if (switching) return;

    const nextTheme = page.dataset.theme === 'dark' ? 'light' : 'dark';
    if (reducedMotion.matches || !document.startViewTransition) {
      clearTimeout(themeFadeTimer);
      page.classList.add('theme-fade');
      applyTheme(nextTheme);
      themeFadeTimer = setTimeout(() => page.classList.remove('theme-fade'), 1150);
      return;
    }

    const bounds = toggle.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));

    switching = true;
    const transition = document.startViewTransition(() => applyTheme(nextTheme));

    try {
      await transition.ready;
      page.animate({
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      }, {
        duration: 1100,
        easing: 'cubic-bezier(.42, 0, .35, 1)',
        pseudoElement: '::view-transition-new(root)',
      });
    } catch {
      // The new theme still takes effect if the visual transition is skipped.
    } finally {
      await transition.finished;
      switching = false;
    }
  });
});

function setupTrisikolWalkthrough() {
  const toggle = document.querySelector('#trisikol-walkthrough-toggle');
  const walkthrough = document.querySelector('#trisikol-walkthrough');
  const roleButtons = walkthrough.querySelectorAll('[data-trisikol-role]');
  const screenButtons = walkthrough.querySelectorAll('[data-trisikol-screen]');
  const roleDescription = walkthrough.querySelector('#trisikol-role-description');
  const imageLink = walkthrough.querySelector('.walkthrough-image');
  const image = imageLink.querySelector('img');
  const caption = walkthrough.querySelector('#trisikol-screen-caption');
  const roles = {
    passenger: {
      description: 'Choose a terminal for a tricycle ride, then review the route and cash fare before booking.',
      screens: [
        ['Nearby terminals', 'trisikol-passenger-terminal.jpg', 'Passenger map and a list of nearby tricycle terminals.', 'The passenger can compare nearby terminals and choose where to book.'],
        ['Review fare', 'trisikol-passenger-review.jpg', 'Passenger trip review with pickup, destination, terminal, and an itemized cash fare.', 'Before confirming, the passenger can review the trip distance, discount, and total cash fare.'],
      ],
    },
    driver: {
      description: 'Join the queue at your assigned terminal and review the cash record after a completed trip.',
      screens: [
        ['Terminal queue', 'trisikol-driver-queue.jpg', 'Driver terminal dashboard with the Join terminal queue button and a terminal map.', 'A driver joins the queue when available to receive ride offers.'],
        ['Trip receipt', 'trisikol-driver-receipt.jpg', 'Completed trip receipt showing cash collected, the trip route, and the fare breakdown.', 'The receipt records cash collected, trip details, and the driver’s fare breakdown.'],
      ],
    },
    admin: {
      description: 'Manage the driver roster and review cash activity across tricycle terminals.',
      screens: [
        ['Driver roster', 'trisikol-admin-roster.jpg', 'Admin roster with driver eligibility, vehicle details, and terminal assignment.', 'The roster lets admins review who is enabled and where each driver is assigned.'],
        ['Cash reports', 'trisikol-admin-reports.jpg', 'Admin cash reports with date filters, a terminal filter, and report results.', 'Filter completed cash trips by date and terminal to review totals and export reports.'],
      ],
    },
  };
  let role = roles.passenger;

  function selectScreen(index) {
    const [title, source, alt, details] = role.screens[index];
    for (const button of screenButtons) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.trisikolScreen) === index));
    }
    image.alt = alt;
    image.src = source;
    imageLink.href = source;
    imageLink.setAttribute('aria-label', `Open ${title} screenshot full size in a new tab`);
    caption.textContent = details;
  }

  for (const button of roleButtons) {
    button.addEventListener('click', () => {
      role = roles[button.dataset.trisikolRole];
      roleDescription.textContent = role.description;
      for (const choice of roleButtons) choice.setAttribute('aria-pressed', String(choice === button));
      screenButtons.forEach((screen, index) => { screen.textContent = role.screens[index][0]; });
      selectScreen(0);
    });
  }
  for (const button of screenButtons) {
    button.addEventListener('click', () => selectScreen(Number(button.dataset.trisikolScreen)));
  }

  roleDescription.textContent = role.description;
  selectScreen(0);
  toggle.addEventListener('click', () => {
    walkthrough.hidden = !walkthrough.hidden;
    toggle.setAttribute('aria-expanded', String(!walkthrough.hidden));
  });
  toggle.hidden = false;
}
