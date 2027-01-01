const trisiWalkthrough = document.querySelector('#trisikol-walkthrough');
const trisiToggle = document.querySelector('#trisikol-walkthrough-toggle');
const trisiContent = trisiWalkthrough.querySelector('.trisi-content');
const trisiRoles = trisiWalkthrough.querySelectorAll('[data-trisikol-role]');
const trisiPages = trisiContent.querySelectorAll('[data-trisi-page]');
const trisiNavs = trisiWalkthrough.querySelectorAll('[data-trisi-nav]');
const trisiFields = trisiWalkthrough.querySelectorAll('[data-trisi-value]');
const trisiDestination = trisiWalkthrough.querySelector('#trisi-destination');
const trisiReportTerminal = trisiWalkthrough.querySelector('#trisi-report-terminal');
const trisiReport = trisiWalkthrough.querySelector('[data-trisi-report]');
const trisiBookingControls = trisiWalkthrough.querySelector('[data-trisi-booking-controls]');
const trisiActiveTrip = trisiWalkthrough.querySelector('[data-trisi-active-trip]');
const trisiReceiptAction = trisiWalkthrough.querySelector('[data-trisi-last-receipt]');
const trisiMap = trisiWalkthrough.querySelector('.trisi-map');

const trisiHomes = { passenger: 'book', driver: 'terminal', admin: 'roster' };
const trisiRoleNames = { passenger: 'Passenger', driver: 'Driver', admin: 'Admin' };
const trisiRoutes = {
  market: { destination: 'Public Market', base: 55, fee: 2 },
  plaza: { destination: 'Town Plaza', base: 60, fee: 2 },
};
const trisiTripStages = {
  requested: { title: 'Ride requested', message: 'Switch to Driver to join the queue and accept the request.' },
  accepted: { title: 'Driver accepted', message: 'Your driver is assigned and will meet you at Demo Terminal.' },
  started: { title: 'Ride in progress', message: 'Your trip is underway. Pay the quoted fare in cash at the destination.' },
  completed: { title: 'Trip completed', message: 'Cash was recorded and the trip receipt is ready.' },
};
const trisiDriverStages = {
  idle: { queue: 'Outside queue', title: 'Ready when you are', action: 'Join terminal queue' },
  requested: { queue: 'Queue position #1', title: 'New ride offer', action: 'Accept trip' },
  accepted: { queue: 'Assigned trip', title: 'Waiting for pickup', action: 'Start trip' },
  started: { queue: 'On trip', title: 'Ride in progress', action: 'Confirm cash & complete' },
  completed: { queue: 'Outside queue', title: 'Trip completed', action: 'Join terminal queue' },
};
const trisiMoney = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

let trisiRole = 'passenger';
let trisiTrip = null;
let trisiDriverQueued = false;
let trisiReceipts = [{ ...trisiRoutes.plaza, stage: 'completed' }];
let trisiReportData = null;

function trisiRouteLabel(ride) {
  return `Demo Terminal → ${ride.destination}`;
}

function trisiTotals(receipts) {
  return receipts.reduce((totals, ride) => ({
    net: totals.net + ride.base,
    fees: totals.fees + ride.fee,
  }), { net: 0, fees: 0 });
}

function renderTrisiPreview() {
  const route = trisiRoutes[trisiDestination.value];
  const latest = trisiReceipts.at(-1);
  const active = trisiTrip && trisiTrip.stage !== 'completed';
  const tripStatus = trisiTrip ? trisiTripStages[trisiTrip.stage] : null;
  const driverStatus = trisiDriverQueued || trisiTrip?.stage === 'completed'
    ? trisiDriverStages[trisiTrip.stage]
    : trisiDriverStages.idle;
  const totals = trisiTotals(trisiReceipts);
  const report = trisiReportData ?? { trips: 0, cash: 0, net: 0 };

  const values = {
    destination: route.destination,
    base: trisiMoney.format(route.base),
    fare: trisiMoney.format(route.base + route.fee),
    tripStatus: tripStatus?.title ?? 'No active trip',
    route: trisiTrip ? trisiRouteLabel(trisiTrip) : 'No ride has been requested in this session.',
    passengerMessage: tripStatus?.message ?? 'Choose a destination on the booking screen to get started.',
    lastRoute: trisiRouteLabel(latest),
    lastBase: trisiMoney.format(latest.base),
    lastFare: trisiMoney.format(latest.base + latest.fee),
    queueStatus: driverStatus.queue,
    driverTitle: driverStatus.title,
    driverMessage: trisiDriverQueued ? trisiRouteLabel(trisiTrip) : 'Join the queue when you are available at the terminal.',
    driverAction: driverStatus.action,
    cash: trisiMoney.format(totals.net + totals.fees),
    net: trisiMoney.format(totals.net),
    fees: trisiMoney.format(totals.fees),
    adminQueue: trisiDriverQueued ? `Demo Driver · ${driverStatus.queue}` : 'No drivers are currently queued.',
    adminLog: tripStatus ? `${tripStatus.title} · Demo TODA Terminal` : 'New rides and their latest status appear here.',
    reportTrips: report.trips,
    reportCash: trisiMoney.format(report.cash),
    reportNet: trisiMoney.format(report.net),
  };

  for (const field of trisiFields) field.textContent = values[field.dataset.trisiValue];
  trisiMap.dataset.route = trisiDestination.value;
  trisiBookingControls.hidden = Boolean(active);
  trisiActiveTrip.hidden = !active;
  trisiReceiptAction.hidden = trisiTrip?.stage !== 'completed';
  trisiReport.hidden = !trisiReportData;
}

function openTrisiPage(name, focus = true) {
  for (const panel of trisiPages) panel.hidden = panel.dataset.trisiPage !== name;
  for (const tab of trisiWalkthrough.querySelectorAll('.trisi-tabs button')) {
    if (tab.dataset.trisiOpen === name) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  trisiContent.scrollTop = 0;
  if (focus) trisiContent.querySelector('section:not([hidden]) h5').focus({ preventScroll: true });
}

function chooseTrisiRole(role, focus = true) {
  trisiRole = role;
  trisiWalkthrough.querySelector('[data-trisi-role-name]').textContent = trisiRoleNames[role];
  for (const button of trisiRoles) button.setAttribute('aria-pressed', String(button.dataset.trisikolRole === role));
  for (const nav of trisiNavs) nav.hidden = nav.dataset.trisiNav !== role;
  renderTrisiPreview();
  openTrisiPage(trisiHomes[role], focus);
}

const trisiActions = {
  book() {
    trisiTrip = { ...trisiRoutes[trisiDestination.value], stage: 'requested' };
    openTrisiPage('current');
  },
  driver() {
    if (!trisiDriverQueued) {
      if (!trisiTrip || trisiTrip.stage === 'completed') trisiTrip = { ...trisiRoutes.market, stage: 'requested' };
      trisiDriverQueued = true;
    } else if (trisiTrip.stage === 'started') {
      trisiTrip.stage = 'completed';
      trisiReceipts.push({ ...trisiTrip });
      trisiDriverQueued = false;
      openTrisiPage('receipt');
    } else {
      trisiTrip.stage = trisiTrip.stage === 'requested' ? 'accepted' : 'started';
    }
  },
  back() {
    openTrisiPage(trisiRole === 'driver' ? 'driver-history' : 'history');
  },
  report() {
    const receipts = trisiReportTerminal.value === 'empty' ? [] : trisiReceipts;
    const totals = trisiTotals(receipts);
    trisiReportData = { trips: receipts.length, cash: totals.net + totals.fees, net: totals.net };
  },
  reset() {
    trisiTrip = null;
    trisiDriverQueued = false;
    trisiReceipts = [{ ...trisiRoutes.plaza, stage: 'completed' }];
    trisiReportData = null;
    trisiDestination.value = 'market';
    trisiReportTerminal.value = 'demo';
    chooseTrisiRole(trisiRole);
  },
};

trisiWalkthrough.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { trisikolRole, trisiOpen, trisiAction } = button.dataset;
  if (trisikolRole) chooseTrisiRole(trisikolRole, false);
  if (trisiOpen) openTrisiPage(trisiOpen);
  if (trisiAction) {
    trisiActions[trisiAction]();
    renderTrisiPreview();
  }
});

trisiDestination.addEventListener('change', renderTrisiPreview);
trisiReportTerminal.addEventListener('change', () => {
  trisiReportData = null;
  renderTrisiPreview();
});

trisiToggle.addEventListener('click', () => {
  trisiWalkthrough.hidden = !trisiWalkthrough.hidden;
  trisiToggle.setAttribute('aria-expanded', String(!trisiWalkthrough.hidden));
});

chooseTrisiRole('passenger', false);
trisiToggle.hidden = false;
