/**
 * Runs inline, before first paint (§3.1). Decides whether the intro plays:
 * not for returning visitors (cookie), not under reduced motion, and never without JS
 * (the overlay is display:none unless <html data-intro="play">).
 * Until the lazy controller takes over (data-intro-ready), "Skip" works from here.
 * Keep it tiny and dependency-free; Phase 7's CSP must allow it (hash).
 */
export const INTRO_COOKIE = "hq_intro";

export const INTRO_SCRIPT = `(function(){var d=document.documentElement;try{if(document.cookie.split("; ").indexOf("${INTRO_COOKIE}=1")<0&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.setAttribute("data-intro","play")}}catch(e){}document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest||!t.closest("[data-intro-skip]")||d.hasAttribute("data-intro-ready"))return;document.cookie="${INTRO_COOKIE}=1; path=/; max-age=31536000; samesite=lax";d.setAttribute("data-intro","done")})})();`;
