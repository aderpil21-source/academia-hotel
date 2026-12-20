// One cache key for the emitted review script and the post-deploy check.
export function publicReviewsAsset(html) {
 return html.replace(/(src="assets\/reviews\.js)\?v=[\w.-]+"/g, '$1?v=world-1"')
}
