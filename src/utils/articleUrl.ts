/** In a file of its own: the practice page links to a text as well, and must not load the list of all articles for it. */
export const getArticleUrl = (id: string) => `/articles?id=${encodeURIComponent(id)}`
