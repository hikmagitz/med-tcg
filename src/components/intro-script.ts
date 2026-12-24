/** Set for the rest of the visit once the opening has played. */
export const SEEN = "grand-rounds-intro";

/** Runs before the first paint, so the home page never flashes up ahead of the opening.
 *  Once per visit, and never on the account page, where people arrive from sign-in links.
 *  If the page's code does not load, the opening is lifted after 10 seconds. */
export const INTRO_SCRIPT = `(function(d){try{if(/\\/account\\/?$/.test(location.pathname)||sessionStorage.getItem("${SEEN}"))return}catch(e){}
d.dataset.intro="boot";setTimeout(function(){if(d.dataset.intro==="boot")delete d.dataset.intro},10000)})(document.documentElement)`;
