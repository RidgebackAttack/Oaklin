// Oaklin: turns the start of a Markdown note into a short plain-text preview
const plainTextExcerpt = (markdown: string, maxLength = 140) => {
	const text = markdown
		.replace(/```[\s\S]*?(```|$)/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^\s*([-*_]\s*){3,}$/gm, ' ')
		.replace(/^\s*(#{1,6}|>|[-*+]\s+\[[ xX]\]|[-*+]|\d+[.)])\s*/gm, '')
		.replace(/[*_~`|]+/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text;
};

export default plainTextExcerpt;
