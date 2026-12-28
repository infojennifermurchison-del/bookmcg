/* Shared by monday-training.html (sign up) and monday-class.html (the page people use in class). */
window.MCG_CLASS = (function () {
  // First and last Monday of the class. Change these two dates and both pages follow.
  const FIRST_CLASS = '2027-01-11';
  const LAST_CLASS = '2027-06-28';
  const START_HOUR = 18; // 6 PM Central

  // Where each app keeps its numbers. The sign up form sends these lines to the reminder emails too.
  const PLACES = {
    tiktok: { name: 'TikTok', steps: [
      'Open TikTok, go to your profile and tap the three lines at the top. Tap TikTok Studio, then Analytics.',
      'Set the dates to the last 28 days.',
      'Write down your post views. Then add up your likes, comments and shares. For link clicks, look on your website or link page.'
    ] },
    instagram: { name: 'Instagram', steps: [
      'Open your profile and tap Professional dashboard, then Insights. If you do not see it, switch to a professional account in your settings first.',
      'Look at the last 30 days.',
      'Write down your views and your interactions. Tap Views and look under Profile activity for link taps.'
    ] },
    facebook: { name: 'Facebook', steps: [
      'Open your page and tap Professional dashboard, then Insights.',
      'Look at the last 28 days.',
      'Write down your views, your interactions and your link clicks if Facebook shows them.'
    ] },
    linkedin: { name: 'LinkedIn', steps: [
      'Open your profile and look for Analytics. You can also tap View analytics under any post.',
      'Look at the last 28 days, or add up your posts from the last month.',
      'Write down your impressions. Then add up your reactions, comments and reposts.'
    ] },
    youtube: { name: 'YouTube', steps: [
      'Sign in at studio.youtube.com and open Insights. Some versions still call it Analytics.',
      'Look at the last 28 days.',
      'Write down your views. Then add up your likes and comments.'
    ] },
    other: { name: 'somewhere else', steps: [
      'Open the place people find you, such as your website, your email list or your Google listing.',
      'Look for a page called Analytics, Insights, Stats or Performance.',
      'Write down how many people saw you in the last 30 days, and how many clicked or called.'
    ] },
    unknown: { name: 'I don\u2019t know yet', steps: [
      'Think of your last five customers. Write down how each one found you.',
      'No customers yet? Open each app you post on and find your views for the last 28 days.',
      'Circle the place that shows up most, or the one with the most views. Bring that one to class.'
    ] }
  };

  // The five systems. Jennifer assigns one for each break. The slide deck and the emails use the same names and steps.
  const SYSTEMS = {
    views: { step: 'Views', name: 'One Problem Posting System',
      what: ['Pick one person and one problem.', 'Post 5 times a week on the same days.', 'Open every post in their words.'],
      line: '\u201CIf you are so tired of ______, stay right here.\u201D' },
    clicks: { step: 'Clicks', name: 'One Ask System',
      what: ['End every post with the same one ask.', 'Keep one link in your bio.', 'Send that link to the exact page you promised.'],
      line: '\u201CIf you are ______ and you want ______, tap the link and ______.\u201D' },
    pages: { step: 'Calls or carts', name: 'One Page System',
      what: ['Use one page for one offer.', 'Put the problem first, then your offer, then your proof.', 'Give it one button.'],
      line: '\u201CI help ______ get ______.\u201D' },
    sales: { step: 'Sales', name: 'Follow Up System',
      what: ['Message every person who did not buy on days 1, 2, 5 and 9.', 'Write your answer to \u201Clet me think about it\u201D before you need it.', 'Keep one list of who you messaged and when.'],
      line: '\u201CHi ______, I was thinking about what you told me. One thing that may help is ______.\u201D' },
    back: { step: 'Coming back', name: 'Come Back System',
      what: ['Check in one week after every sale.', 'Ask for a review.', 'Then ask for one name.'],
      line: '\u201CHi ______, it has been a week. How is ______ going?\u201D' }
  };
  // Which system fixes each number in the audit. Low watch time is a hook problem, so it goes with views.
  // Sign ups are the second click, from the page to the freebie, so they go with the page.
  const SYSTEM_FOR = { views: 'views', engagement: 'views', watch: 'views', ctr: 'clicks', downloads: 'pages', bookingRate: 'pages', atcRate: 'pages',
    closeRate: 'sales', checkoutRate: 'sales', revenue: 'sales', repeatRate: 'back', reviews: 'back', referrals: 'back' };

  const pad = n => String(n).padStart(2, '0');
  const label = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

  // The next Monday class in Central time, or null after the last one.
  function nextClass(now) {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' })
      .formatToParts(now || new Date()).forEach(x => { p[x.type] = x.value; });
    const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
    let ahead = (8 - d.getUTCDay()) % 7;
    if (ahead === 0 && +p.hour >= START_HOUR) ahead = 7;
    d.setUTCDate(d.getUTCDate() + ahead);
    let iso = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    if (iso < FIRST_CLASS) iso = FIRST_CLASS;
    return iso > LAST_CLASS ? null : { iso, label: label(iso) };
  }

  // Kept only in this person's browser. Nothing here is sent anywhere.
  const KEY = 'mcgMondayClass';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = part => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(load(), part))); } catch (e) { /* private mode: the page still works */ } };

  return { PLACES, SYSTEMS, SYSTEM_FOR, nextClass, load, save };
})();
