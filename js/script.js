const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#nav");
const header = document.querySelector(".topbar");

let pageTransition = null;
let pageTransitionTimer;
function navigateWithIce(event, link) {
	const destination = new URL(link.href, location.href);
	// Preserve native new-tab, download, external and same-page link behavior.
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
		link.hasAttribute("download") || (link.target && link.target !== "_self") ||
		destination.origin !== location.origin || destination.pathname === location.pathname ||
		window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	if (pageTransition) { event.preventDefault(); return; }
	try {
		sessionStorage.setItem("hendrix-ice-navigation", JSON.stringify({ href: destination.href, time: Date.now() }));
	} catch {
		return; // Native navigation remains available when session storage is blocked.
	}
	event.preventDefault();
	closeMenu();
	pageTransition = createIceLayer("out");
	document.body.append(pageTransition);
	pageTransitionTimer = setTimeout(() => location.assign(destination.href), 360);
}
function createIceLayer(phase) {
	const layer = document.createElement("div");
	layer.className = `ice-transition ice-transition--${phase}`;
	layer.setAttribute("aria-hidden", "true");
	const logo = document.createElement("img");
	logo.className = "transition-logo";
	logo.src = "img/polar-bear-reference.png";
	logo.alt = "";
	layer.append(logo);
	return layer;
}

if (document.documentElement.classList.contains("ice-arriving")) {
	pageTransition = createIceLayer("in");
	pageTransition.classList.add("ice-waiting");
	document.body.append(pageTransition);
	document.documentElement.classList.remove("ice-arriving");
	let started = false;
	const revealDestination = () => {
		if (started) return;
		started = true;
		// Paint the covered destination before revealing it.
		requestAnimationFrame(() => requestAnimationFrame(() => {
			pageTransition?.classList.remove("ice-waiting");
			pageTransitionTimer = setTimeout(() => {
				pageTransition?.remove();
				pageTransition = null;
			}, 700);
		}));
	};
	if (document.readyState === "complete") revealDestination();
	else window.addEventListener("load", revealDestination, { once: true });
	setTimeout(revealDestination, 1200);
}
window.addEventListener("pageshow", (event) => {
	if (!event.persisted) return;
	clearTimeout(pageTransitionTimer);
	pageTransition?.remove();
	pageTransition = null;
	document.documentElement.classList.remove("ice-arriving");
	try { sessionStorage.removeItem("hendrix-ice-navigation"); } catch {}
});

function closeMenu() {
	if (!toggle || !nav) return;
	nav.classList.remove("open");
	toggle.setAttribute("aria-expanded", "false");
	toggle.setAttribute("aria-label", "Apri menu");
}

if (toggle && nav) {
	toggle.addEventListener("click", () => {
		const opened = nav.classList.toggle("open");
		toggle.setAttribute("aria-expanded", String(opened));
		toggle.setAttribute("aria-label", opened ? "Chiudi menu" : "Apri menu");
	});
	nav.querySelectorAll("a").forEach((link) => {
		if (new URL(link.href).pathname === location.pathname) {
			link.setAttribute("aria-current", "page");
		}
		link.addEventListener("click", (event) => {
			navigateWithIce(event, link);
			closeMenu();
		});
	});
	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && nav.classList.contains("open")) {
			closeMenu();
			toggle.focus();
		}
	});
	document.addEventListener("click", (event) => {
		if (!header.contains(event.target)) closeMenu();
	});
	window.matchMedia("(min-width: 901px)").addEventListener("change", closeMenu);
}

if (header) {
	let previousY = Math.max(0, window.scrollY);
	let idleTimer;
	let keyboardNavigation = false;
	document.addEventListener("keydown", (event) => {
		if (event.key === "Tab") keyboardNavigation = true;
	});
	document.addEventListener("pointerdown", () => { keyboardNavigation = false; });
	const showHeader = () => header.classList.remove("scroll-hidden");
	const updateHeader = () => {
		// Clamp elastic overscroll so bouncing at the page edges cannot hide the bar.
		const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
		const currentY = Math.min(maxY, Math.max(0, window.scrollY));
		const distance = currentY - previousY;
		header.classList.toggle("scrolled", currentY > 32);
		clearTimeout(idleTimer);
		if (currentY <= 100 || nav?.classList.contains("open") || (keyboardNavigation && header.contains(document.activeElement))) {
			showHeader();
			previousY = currentY;
		} else if (Math.abs(distance) >= 5) {
			header.classList.toggle("scroll-hidden", distance > 0);
			previousY = currentY;
		}
		idleTimer = setTimeout(showHeader, 450);
	};
	window.addEventListener("scroll", updateHeader, { passive: true });
	header.addEventListener("focusin", showHeader);
	toggle?.addEventListener("click", showHeader);
	window.addEventListener("pageshow", showHeader);
	updateHeader();
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

if ("IntersectionObserver" in window) {
	const observer = new IntersectionObserver(
		(entries) => entries.forEach((entry) => {
			if (entry.isIntersecting) {
				entry.target.classList.add("visible");
				observer.unobserve(entry.target);
			}
		}),
		{ threshold: 0.08 },
	);
	document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
} else {
	document.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
}

const categoryBar = document.querySelector(".category-nav");
const categoryLinks = [...document.querySelectorAll(".category-nav a")];
const categories = categoryLinks.map((link) => document.querySelector(link.hash)).filter(Boolean);
if (categoryBar && categories.length) {
	let activeSection = null;
	let hideTimer;
	let shownAtY = window.scrollY;
	const hideCategories = () => categoryBar.classList.add("scroll-hidden");
	const showCategories = () => {
		clearTimeout(hideTimer);
		categoryBar.classList.remove("scroll-hidden");
		shownAtY = window.scrollY;
		hideTimer = setTimeout(hideCategories, 2500);
	};
	const updateCategory = () => {
		const barTop = parseFloat(getComputedStyle(categoryBar).top) || 0;
		const sectionLine = barTop + categoryBar.offsetHeight + 24;
		const current = categories.filter((section) => section.getBoundingClientRect().top <= sectionLine).pop();
		const lastBottom = categories[categories.length - 1].getBoundingClientRect().bottom;
		if (!current) {
			// Keep the category picker available in its original position above the drinks.
			clearTimeout(hideTimer);
			categoryBar.classList.remove("scroll-hidden");
			activeSection = null;
		} else if (lastBottom <= sectionLine) {
			clearTimeout(hideTimer);
			hideCategories();
			activeSection = null;
		} else if (current !== activeSection) {
			activeSection = current;
			showCategories();
			const activeLink = categoryLinks.find((link) => link.hash === `#${current.id}`);
			if (activeLink) {
				// Scroll only the pill strip, never the page, to expose the active category.
				categoryBar.scrollLeft = activeLink.offsetLeft - (categoryBar.clientWidth - activeLink.offsetWidth) / 2;
			}
		} else if (Math.abs(window.scrollY - shownAtY) >= 220) {
			clearTimeout(hideTimer);
			hideCategories();
		}
		categoryLinks.forEach((link) => {
			if (activeSection && link.hash === `#${activeSection.id}`) link.setAttribute("aria-current", "true");
			else link.removeAttribute("aria-current");
		});
	};
	categoryBar.addEventListener("focusin", showCategories);
	window.addEventListener("scroll", updateCategory, { passive: true });
	window.addEventListener("resize", updateCategory);
	window.addEventListener("pageshow", updateCategory);
	updateCategory();
}
