// A single-page opt-in. No persistent consent or studio tracking.
const consent = document.querySelector('#allow-analytics');
if (consent && location.origin === 'https://www.mimi.you' &&
    !location.search && !location.hash && !document.referrer &&
    !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
  consent.hidden = false;
  consent.addEventListener('click', () => {
    consent.hidden = true;
    const queue = window.dataLayer = window.dataLayer || [];
    queue.push({'gtm.start': Date.now(), event: 'gtm.js'});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-WFBPFTJR';
    document.head.appendChild(script);
    const source = document.querySelector('link[rel=canonical]').href.split('/').pop();
    if (source === 'explore') queue.push({event: 'explore_opened'});
    document.querySelector('.cta').addEventListener('click', () => {
      queue.push({event: 'feature_cta_clicked', source});
    });
  }, {once:true});
}
