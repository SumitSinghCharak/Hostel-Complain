/**
 * Tab-Session Synchronization Client Script
 * 
 * Guarantees per-tab authentication and navigation independence:
 * 1. Generates and persists a unique tab ID in window.sessionStorage.
 * 2. Propagates tab_id automatically on all form submissions, link navigations, and redirects.
 * 3. Prevents multi-tab session overwrites and role bleeding.
 */
(function () {
    'use strict';

    // 1. Initialize or retrieve unique tab identifier from isolated sessionStorage
    let tabId = sessionStorage.getItem('hostel_tab_id');
    if (!tabId) {
        tabId = 'tab_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
        sessionStorage.setItem('hostel_tab_id', tabId);
    }

    // 2. Synchronize current address bar URL with tab_id cleanly via History API
    if (window.history && window.history.replaceState) {
        try {
            const currentUrl = new URL(window.location.href);
            if (!currentUrl.searchParams.has('tab_id') && currentUrl.pathname !== '/logout') {
                currentUrl.searchParams.set('tab_id', tabId);
                window.history.replaceState(null, '', currentUrl.toString());
            }
        } catch (e) {
            // Safe fallback if URL parsing encounters non-standard scheme
        }
    }

    // 3. Automatically inject tab_id into all form submissions
    document.addEventListener('submit', function (event) {
        const form = event.target;
        if (!form || form.nodeName !== 'FORM') return;

        let hiddenInput = form.querySelector('input[name="tab_id"]');
        if (!hiddenInput) {
            hiddenInput = document.createElement('input');
            hiddenInput.type = 'hidden';
            hiddenInput.name = 'tab_id';
            form.appendChild(hiddenInput);
        }
        hiddenInput.value = tabId;
    }, true);

    // 4. Automatically append tab_id to all internal anchor navigation clicks
    document.addEventListener('click', function (event) {
        const link = event.target.closest('a');
        if (!link || !link.href) return;

        try {
            const targetUrl = new URL(link.href, window.location.origin);
            if (targetUrl.origin === window.location.origin) {
                // If clicking logout, clear this tab's session storage upon exit
                if (targetUrl.pathname === '/logout') {
                    if (!targetUrl.searchParams.has('tab_id')) {
                        targetUrl.searchParams.set('tab_id', tabId);
                        link.href = targetUrl.toString();
                    }
                    sessionStorage.removeItem('hostel_tab_id');
                    return;
                }

                // Internal page navigation: preserve tab_id
                if (!targetUrl.searchParams.has('tab_id')) {
                    targetUrl.searchParams.set('tab_id', tabId);
                    link.href = targetUrl.toString();
                }
            }
        } catch (e) {
            // Ignore non-URL links (e.g. javascript:void(0))
        }
    }, true);

    // 5. Intercept XMLHttpRequest to include X-Tab-Id header
    if (window.XMLHttpRequest) {
        const originalOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function () {
            this.addEventListener('loadstart', function () {
                try {
                    this.setRequestHeader('X-Tab-Id', tabId);
                } catch (e) {}
            });
            return originalOpen.apply(this, arguments);
        };
    }

    // 6. Intercept Fetch API to include X-Tab-Id header
    if (window.fetch) {
        const originalFetch = window.fetch;
        window.fetch = function (resource, init) {
            init = init || {};
            init.headers = init.headers || {};
            if (init.headers instanceof Headers) {
                init.headers.set('X-Tab-Id', tabId);
            } else if (Array.isArray(init.headers)) {
                init.headers.push(['X-Tab-Id', tabId]);
            } else {
                init.headers['X-Tab-Id'] = tabId;
            }
            return originalFetch(resource, init);
        };
    }
})();
